import { useState } from 'react'
import Job from './components/Job'
import ClientManager from './services/ClientManager'
import './App.css'

function App() {
  const [jobs, setJobs] = useState<string[]>(['job-1'])

  const addNewJob = () => {
    const newJobId = `job-${Date.now()}`
    setJobs(prev => [...prev, newJobId])
  }

  const removeJob = (jobIdToRemove: string) => {
    setJobs(prev => prev.filter(jobId => jobId !== jobIdToRemove))
  }

  const clientId = ClientManager.getInstance().getClientId()

  return (
    <div className="app-container">
      <h1 className="app-title">WebSocket Jobs with Shared Client ID</h1>
      
      <div className="client-info">
        <h3>Client Information</h3>
        <div><strong>Shared Client ID:</strong> {clientId}</div>
        <div><strong>Active Jobs:</strong> {jobs.length}</div>
        <p style={{ margin: '10px 0', fontSize: '14px' }}>
          All jobs below share the same client ID and WebSocket connection. 
          When you create new jobs, they will use the same client ID: <code>{clientId}</code>
        </p>
      </div>

      <div style={{ marginBottom: '20px' }}>
        <button 
          onClick={addNewJob}
          className="btn-primary"
        >
          Add New Job
        </button>
      </div>

      <div>
        {jobs.map(jobId => (
          <div key={jobId} style={{ position: 'relative' }}>
            <Job 
              jobId={jobId} 
              title={`Job: ${jobId}`} 
            />
            <button
              onClick={() => removeJob(jobId)}
              className="btn-danger remove-button"
            >
              Remove
            </button>
          </div>
        ))}
      </div>

      {jobs.length === 0 && (
        <div className="empty-state">
          No jobs active. Click "Add New Job" to create one.
        </div>
      )}
    </div>
  )
}

export default App
