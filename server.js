import { WebSocketServer } from 'ws';

const wss = new WebSocketServer({ port: 5454 });

// Store client connections and their jobs
const clients = new Map(); // clientId -> { socket, jobs: Set<jobId> }
const jobs = new Map(); // jobId -> clientId

console.log('WebSocket server running on port 5454');

wss.on('connection', (ws) => {
  console.log('New WebSocket connection established');

  ws.on('message', (message) => {
    try {
      const data = JSON.parse(message);
      console.log('Received:', data);

      switch (data.type) {
        case 'client_connect':
          handleClientConnect(ws, data);
          break;
        case 'job_subscribe':
          handleJobSubscribe(data);
          break;
        case 'job_unsubscribe':
          handleJobUnsubscribe(data);
          break;
        case 'job_message':
          handleJobMessage(data);
          break;
        default:
          console.log('Unknown message type:', data.type);
      }
    } catch (error) {
      console.error('Error parsing message:', error);
    }
  });

  ws.on('close', () => {
    // Find and remove client
    for (const [clientId, clientData] of clients.entries()) {
      if (clientData.socket === ws) {
        console.log(`Client ${clientId} disconnected`);
        
        // Remove all jobs for this client
        clientData.jobs.forEach(jobId => {
          jobs.delete(jobId);
        });
        
        clients.delete(clientId);
        break;
      }
    }
  });

  ws.on('error', (error) => {
    console.error('WebSocket error:', error);
  });
});

function handleClientConnect(ws, data) {
  const { clientId } = data;
  
  if (clients.has(clientId)) {
    // Update existing client's socket (in case of reconnection)
    clients.get(clientId).socket = ws;
    console.log(`Client ${clientId} reconnected`);
  } else {
    // New client
    clients.set(clientId, {
      socket: ws,
      jobs: new Set()
    });
    console.log(`New client connected: ${clientId}`);
  }

  // Welcome message disabled
}

function handleJobSubscribe(data) {
  const { clientId, jobId } = data;
  
  if (clients.has(clientId)) {
    const clientData = clients.get(clientId);
    clientData.jobs.add(jobId);
    jobs.set(jobId, clientId);
    
    console.log(`Job ${jobId} subscribed to client ${clientId}`);
    
    // Subscription confirmations disabled
    
  } else {
    console.log(`Client ${clientId} not found for job subscription`);
  }
}

function handleJobUnsubscribe(data) {
  const { clientId, jobId } = data;
  
  if (clients.has(clientId)) {
    const clientData = clients.get(clientId);
    clientData.jobs.delete(jobId);
    jobs.delete(jobId);
    
    console.log(`Job ${jobId} unsubscribed from client ${clientId}`);
    
    // Unsubscription confirmations disabled
  }
}

function handleJobMessage(data) {
  const { clientId, jobId, data: messageData } = data;
  
  console.log(`Handling job message from client ${clientId}, job ${jobId}:`, messageData);
  console.log(`Clients available:`, Array.from(clients.keys()));
  console.log(`Jobs available:`, Array.from(jobs.keys()));
  console.log(`Client exists: ${clients.has(clientId)}, Job exists: ${jobs.has(jobId)}`);
  
  if (clients.has(clientId) && jobs.has(jobId)) {
    console.log(`Message from client ${clientId}, job ${jobId}:`, messageData);
    
    const clientData = clients.get(clientId);
    
    // Broadcast message to all OTHER jobs from the same client (exclude sender)
    console.log(`Broadcasting to jobs: ${Array.from(clientData.jobs)}, excluding sender: ${jobId}`);
    clientData.jobs.forEach(targetJobId => {
      if (targetJobId !== jobId) { // Don't send back to the sender
        console.log(`Sending message to job ${targetJobId}:`, messageData);
        clientData.socket.send(JSON.stringify({
          type: 'job_message',
          jobId: targetJobId,
          data: messageData
        }));
      }
    });
    
    console.log(`Response sent successfully`);
  } else {
    console.log(`Invalid job message - client: ${clientId}, job: ${jobId}`);
    console.log(`Client ${clientId} exists: ${clients.has(clientId)}`);
    console.log(`Job ${jobId} exists: ${jobs.has(jobId)}`);
  }
}

// Periodic updates disabled

process.on('SIGINT', () => {
  console.log('\nShutting down server...');
  wss.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});