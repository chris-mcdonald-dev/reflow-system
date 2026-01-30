import React, { useEffect, useState } from 'react'
import axios from 'axios'
import { Timeline } from './components/Timeline'
import { WorkCenter, WorkOrder } from './types'
import './App.css'

const API_URL = 'http://localhost:3001/api'

function App() {
  const [scenarios, setScenarios] = useState<string[]>([])
  const [selectedScenario, setSelectedScenario] = useState<string>('')

  // Data states
  const [workCenters, setWorkCenters] = useState<WorkCenter[]>([])
  const [originalOrders, setOriginalOrders] = useState<WorkOrder[]>([])
  const [optimizedOrders, setOptimizedOrders] = useState<WorkOrder[]>([])

  // Raw Data for POSTing
  const [rawData, setRawData] = useState<any>(null)

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // 1. Load list of scenarios
  useEffect(() => {
    axios
      .get(`${API_URL}/scenarios`)
      .then((res) => {
        setScenarios(res.data)
        if (res.data.length > 0) setSelectedScenario(res.data[0])
      })
      .catch((err) => setError('Failed to load scenarios. Is the server running?'))
  }, [])

  // 2. Load specific scenario details
  useEffect(() => {
    if (!selectedScenario) return

    setLoading(true)
    axios
      .get(`${API_URL}/scenarios/${selectedScenario}`)
      .then((res) => {
        setRawData(res.data)
        setWorkCenters(res.data.workCenters)
        setOriginalOrders(res.data.workOrders)
        setOptimizedOrders([]) // Clear previous result
        setLoading(false)
      })
      .catch((err) => {
        setError(err.message)
        setLoading(false)
      })
  }, [selectedScenario])

  // 3. Run Reflow
  const handleReflow = () => {
    if (!rawData) return
    setLoading(true)
    axios
      .post(`${API_URL}/reflow`, rawData)
      .then((res) => {
        setOptimizedOrders(res.data.updatedWorkOrders)
        setLoading(false)
      })
      .catch((err) => {
        setError('Reflow failed: ' + err.response?.data?.error || err.message)
        setLoading(false)
      })
  }

  return (
    <div className="app-container">
      <h1>Production Schedule Reflow</h1>

      {error && <div style={{ color: 'red', marginBottom: 20 }}>Error: {error}</div>}

      <div className="controls">
        <select value={selectedScenario} onChange={(e) => setSelectedScenario(e.target.value)}>
          {scenarios.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <button onClick={handleReflow} disabled={loading || !rawData}>
          {loading ? 'Processing...' : 'Run Optimization'}
        </button>
      </div>

      <Timeline title="Original Request (Unsorted / Invalid)" workCenters={workCenters} workOrders={originalOrders} />

      {optimizedOrders.length > 0 && (
        <Timeline title="Optimized Schedule (Reflowed)" workCenters={workCenters} workOrders={optimizedOrders} />
      )}
    </div>
  )
}

export default App
