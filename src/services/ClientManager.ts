type JobHandler = (data: any) => void;

export interface Job {
  id: string;
  handler: JobHandler;
}

class ClientManager {
  private static instance: ClientManager;
  private clientId: string;
  private socket: WebSocket | null = null;
  private jobs: Map<string, Job> = new Map();
  private connectionPromise: Promise<void> | null = null;

  private constructor() {
    // Generate or retrieve client ID from localStorage to persist across page reloads and tabs
    this.clientId = localStorage.getItem('clientId') || this.generateClientId();
    localStorage.setItem('clientId', this.clientId);
  }

  public static getInstance(): ClientManager {
    if (!ClientManager.instance) {
      ClientManager.instance = new ClientManager();
    }
    return ClientManager.instance;
  }

  private generateClientId(): string {
    return 'client_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
  }

  public getClientId(): string {
    return this.clientId;
  }

  private async connect(): Promise<void> {
    if (this.connectionPromise) {
      return this.connectionPromise;
    }

    this.connectionPromise = new Promise((resolve, reject) => {
      try {
        // Replace with your WebSocket server URL
        this.socket = new WebSocket('ws://localhost:5454');

        // Set connection timeout
        const connectionTimeout = setTimeout(() => {
          if (this.socket && this.socket.readyState === WebSocket.CONNECTING) {
            this.socket.close();
            this.connectionPromise = null;
            reject(new Error('WebSocket connection timeout'));
          }
        }, 10000); // 10 second timeout

        this.socket.onopen = () => {
          clearTimeout(connectionTimeout);
          
          try {
            // Send client ID to server on connection
            this.socket?.send(JSON.stringify({
              type: 'client_connect',
              clientId: this.clientId
            }));
            resolve();
          } catch (error) {
            console.error('Error sending client connect message:', error);
            reject(error);
          }
        };

        this.socket.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            
            // Route message to appropriate job handler
            if (data.jobId && this.jobs.has(data.jobId)) {
              const job = this.jobs.get(data.jobId);
              try {
                job?.handler(data);
              } catch (handlerError) {
                console.error(`Error in job handler for ${data.jobId}:`, handlerError);
              }
            }
          } catch (error) {
            console.error('Error parsing WebSocket message:', error);
          }
        };

        this.socket.onclose = (event) => {
          clearTimeout(connectionTimeout);
          this.socket = null;
          this.connectionPromise = null;
          
          // Auto-reconnect for unexpected closures
          if (!event.wasClean && event.code !== 1000) {
            setTimeout(() => {
              this.reconnect();
            }, 3000);
          }
        };

        this.socket.onerror = (error) => {
          clearTimeout(connectionTimeout);
          console.error('WebSocket error:', error);
          this.socket = null;
          this.connectionPromise = null;
          reject(error);
        };

      } catch (error) {
        console.error('Error creating WebSocket:', error);
        this.connectionPromise = null;
        reject(error);
      }
    });

    return this.connectionPromise;
  }

  private async reconnect(): Promise<void> {
    try {
      await this.connect();
      
      // Re-subscribe all existing jobs
      for (const [jobId] of this.jobs) {
        if (this.socket && this.socket.readyState === WebSocket.OPEN) {
          this.socket.send(JSON.stringify({
            type: 'job_subscribe',
            clientId: this.clientId,
            jobId: jobId
          }));
        }
      }
    } catch (error) {
      console.error('Reconnection failed:', error);
      // Try again after delay
      setTimeout(() => {
        this.reconnect();
      }, 5000);
    }
  }

  public async addJob(jobId: string, handler: JobHandler): Promise<void> {
    try {
      // Prevent duplicate jobs - if job already exists with same handler, do nothing
      if (this.jobs.has(jobId)) {
        const existingJob = this.jobs.get(jobId);
        if (existingJob?.handler === handler) {
          return;
        }
        this.jobs.set(jobId, { id: jobId, handler });
        return;
      }

      // Ensure connection is established
      await this.connect();

      // Add job to the jobs map
      this.jobs.set(jobId, { id: jobId, handler });

      // Notify server about new job
      if (this.socket && this.socket.readyState === WebSocket.OPEN) {
        this.socket.send(JSON.stringify({
          type: 'job_subscribe',
          clientId: this.clientId,
          jobId: jobId
        }));
      } else {
        throw new Error('WebSocket is not connected');
      }

    } catch (error) {
      console.error(`Failed to add job ${jobId}:`, error);
      this.jobs.delete(jobId); // Clean up on failure
      throw error;
    }
  }

  public removeJob(jobId: string): void {
    try {
      if (this.jobs.has(jobId)) {
        this.jobs.delete(jobId);

        // Notify server about job removal
        if (this.socket && this.socket.readyState === WebSocket.OPEN) {
          this.socket.send(JSON.stringify({
            type: 'job_unsubscribe',
            clientId: this.clientId,
            jobId: jobId
          }));
        }
      }
    } catch (error) {
      console.error(`Failed to remove job ${jobId}:`, error);
      // Still remove from local jobs map even if server notification fails
      this.jobs.delete(jobId);
    }
  }

  public sendMessage(jobId: string, message: any): void {
    try {
      if (!this.jobs.has(jobId)) {
        throw new Error(`Job ${jobId} not found`);
      }

      if (this.socket && this.socket.readyState === WebSocket.OPEN) {
        const messageToSend = {
          type: 'job_message',
          clientId: this.clientId,
          jobId: jobId,
          data: message
        };
        this.socket.send(JSON.stringify(messageToSend));
      } else {
        throw new Error('WebSocket connection is not open');
      }
    } catch (error) {
      console.error(`Failed to send message for job ${jobId}:`, error);
      
      // Try to reconnect if connection is lost
      if (error instanceof Error && error.message.includes('not open')) {
        this.reconnect();
      }
      
      throw error;
    }
  }

  public disconnect(): void {
    if (this.socket) {
      this.socket.close();
    }
    this.jobs.clear();
  }

  public getActiveJobs(): string[] {
    return Array.from(this.jobs.keys());
  }
}

export default ClientManager;