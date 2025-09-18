import React, { useState } from 'react';
import { useWebSocketJob } from '../hooks/useWebSocketJob';

interface JobProps {
  jobId: string;
  title: string;
}

const Job: React.FC<JobProps> = ({ jobId, title }) => {
  const [messages, setMessages] = useState<any[]>([]);
  const [inputMessage, setInputMessage] = useState('');

  const {
    isConnected,
    error,
    sendMessage,
    clientId,
    getActiveJobs
  } = useWebSocketJob({
    jobId,
    onMessage: (data) => {
      console.log('Job received message:', data);
      // Only handle messages from other clients/jobs, ignore server responses
      if (data.type === 'job_message' && data.data && data.data.message) {
        console.log('Processing job message:', data.data.message);
        setMessages(prev => [...prev, { 
          timestamp: new Date().toLocaleTimeString(),
          message: data.data.message,
          type: 'received',
          raw: data
        }]);
      }
    }
  });

  const handleSendMessage = () => {
    if (inputMessage.trim()) {
      // Add sent message to local state immediately
      setMessages(prev => [...prev, { 
        timestamp: new Date().toLocaleTimeString(),
        message: inputMessage,
        type: 'sent',
        raw: { message: inputMessage }
      }]);
      
      sendMessage({ 
        message: inputMessage,
        timestamp: new Date().toISOString()
      });
      setInputMessage('');
    }
  };

  const activeJobs = getActiveJobs();

  return (
    <div className={`job-card ${isConnected ? 'connected' : 'disconnected'}`}>
      <h3 className="job-title">{title}</h3>
      
      <div className="job-info">
        <div><strong>Job ID:</strong> {jobId}</div>
        <div><strong>Client ID:</strong> {clientId}</div>
        <div><strong>Status:</strong> <span className={isConnected ? 'status-connected' : 'status-disconnected'}>
          {isConnected ? '🟢 Connected' : '🔴 Disconnected'}
        </span></div>
        <div><strong>Active Jobs:</strong> {activeJobs.join(', ')}</div>
      </div>

      {error && (
        <div className="error-message">
          Error: {error}
        </div>
      )}

      <div className="message-input-container">
        <input
          type="text"
          value={inputMessage}
          onChange={(e) => setInputMessage(e.target.value)}
          placeholder="Enter message..."
          onKeyPress={(e) => e.key === 'Enter' && handleSendMessage()}
          className="message-input"
        />
        <button 
          onClick={handleSendMessage}
          disabled={!isConnected}
          className="send-button"
        >
          Send
        </button>
      </div>

      <div className="messages-container">
        <h4 className="messages-title">Chat:</h4>
        {messages.length === 0 ? (
          <div className="no-messages">No messages yet...</div>
        ) : (
          messages.map((msg, index) => (
            <div key={index} className={`chat-message ${msg.type === 'sent' ? 'chat-sent' : 'chat-received'}`}>
              <div className="chat-timestamp">{msg.timestamp}</div>
              <div className="chat-content">
                {msg.type === 'sent' ? (
                  <span className="chat-you">You: {msg.message}</span>
                ) : (
                  <span className="chat-server">Server: {msg.message}</span>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default Job;