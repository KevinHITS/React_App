import { useEffect, useRef, useState } from 'react';
import ClientManager from '../services/ClientManager';

interface UseWebSocketJobOptions {
  jobId: string;
  onMessage?: (data: any) => void;
  autoConnect?: boolean;
}

export const useWebSocketJob = ({ 
  jobId, 
  onMessage, 
  autoConnect = true 
}: UseWebSocketJobOptions) => {
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const clientManagerRef = useRef<ClientManager | null>(null);
  const isInitializedRef = useRef(false);
  const jobIdRef = useRef(jobId);
  const onMessageRef = useRef(onMessage);

  // Update refs when props change
  onMessageRef.current = onMessage;
  jobIdRef.current = jobId;

  useEffect(() => {
    if (!autoConnect) return;
    if (isInitializedRef.current) return; // Prevent multiple initializations

    let isMounted = true;

    const messageHandler = (data: any) => {
      try {
        onMessageRef.current?.(data);
        if (isMounted) {
          setIsConnected(true);
          setError(null);
        }
      } catch (err) {
        if (isMounted) {
          setError('Message handling failed');
        }
      }
    };

    const initializeJob = async () => {
      try {
        clientManagerRef.current = ClientManager.getInstance();
        await clientManagerRef.current.addJob(jobIdRef.current, messageHandler);

        if (isMounted) {
          setIsConnected(true);
          setError(null);
          isInitializedRef.current = true;
        }
      } catch (err) {
        if (isMounted) {
          setError(err instanceof Error ? err.message : 'Failed to connect job');
          setIsConnected(false);
        }
      }
    };

    initializeJob();

    // Cleanup function
    return () => {
      isMounted = false;
      if (clientManagerRef.current && isInitializedRef.current) {
        try {
          clientManagerRef.current.removeJob(jobIdRef.current);
          isInitializedRef.current = false;
        } catch (err) {
          // Silent cleanup
        }
      }
    };
  }, []); // Empty dependency array - only run once

  const sendMessage = (message: any) => {
    if (clientManagerRef.current) {
      try {
        clientManagerRef.current.sendMessage(jobIdRef.current, message);
      } catch (err) {
        setError('Failed to send message');
      }
    } else {
      setError('Connection not ready');
    }
  };

  const getClientId = () => {
    return clientManagerRef.current?.getClientId() || null;
  };

  const getActiveJobs = () => {
    return clientManagerRef.current?.getActiveJobs() || [];
  };

  return {
    isConnected,
    error,
    sendMessage,
    getClientId,
    getActiveJobs,
    clientId: getClientId()
  };
};