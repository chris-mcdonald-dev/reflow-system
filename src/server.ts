import express from 'express'
import cors from 'cors'
import fs from 'fs'
import path from 'path'
import { ReflowService } from './services/ReflowService'
import { exec } from 'child_process'
import { promisify } from 'util'

const execAsync = promisify(exec)

const app = express()
app.use(cors())
app.use(express.json({ limit: '50mb' }))

const PORT = 3001
const SCENARIOS_DIR = path.join(__dirname, '../scenarios')
const reflowService = new ReflowService()

// In-memory storage for current scenario data
let currentScenarioData: any = null
let currentScenarioName: string = ''

// List Scenarios
app.get('/api/scenarios', (req, res) => {
  try {
    const files = fs.readdirSync(SCENARIOS_DIR).filter((f) => f.endsWith('.json'))
    res.json(files)
  } catch (e: any) {
    res.status(500).json({ error: e.message })
  }
})

// Get Specific Scenario Data
app.get('/api/scenarios/:filename', (req, res) => {
  try {
    const filePath = path.join(SCENARIOS_DIR, req.params.filename)
    const data = JSON.parse(fs.readFileSync(filePath, 'utf-8'))

    // Store in memory
    currentScenarioData = data
    currentScenarioName = req.params.filename

    res.json(data)
  } catch (e: any) {
    res.status(500).json({ error: e.message })
  }
})

// Run Reflow (uses in-memory data)
app.post('/api/reflow', (req, res) => {
  try {
    if (!currentScenarioData) {
      return res.status(400).json({ error: 'No scenario loaded. Please select a scenario first.' })
    }

    console.log('Running reflow with scenario:', currentScenarioName)
    console.log('Data has workOrders:', !!currentScenarioData.workOrders)
    console.log('Data has workCenters:', !!currentScenarioData.workCenters)
    console.log('Data has manufacturingOrders:', !!currentScenarioData.manufacturingOrders)

    const result = reflowService.reflow(currentScenarioData)
    res.json(result)
  } catch (e: any) {
    console.error('Reflow error:', e.message)
    res.status(400).json({ error: e.message })
  }
})

// Regenerate Mock Data
app.post('/api/regenerate', async (req, res) => {
  try {
    console.log('Regenerating mock data...')
    await execAsync('npm run generate', { cwd: path.join(__dirname, '..') })
    
    // Reload the current scenario if one was selected
    if (currentScenarioName) {
      const filePath = path.join(SCENARIOS_DIR, currentScenarioName)
      currentScenarioData = JSON.parse(fs.readFileSync(filePath, 'utf-8'))
    }
    
    res.json({ success: true, message: 'Data regenerated successfully' })
  } catch (e: any) {
    res.status(500).json({ error: e.message })
  }
})

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`)
})
