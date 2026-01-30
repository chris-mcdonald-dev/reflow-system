import express from 'express'
import cors from 'cors'
import fs from 'fs'
import path from 'path'
import { ReflowService } from './services/ReflowService'

const app = express()
app.use(cors())
app.use(express.json())

const PORT = 3001
const SCENARIOS_DIR = path.join(__dirname, '../scenarios')
const reflowService = new ReflowService()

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
    res.json(data)
  } catch (e: any) {
    res.status(500).json({ error: e.message })
  }
})

// Run Reflow
app.post('/api/reflow', (req, res) => {
  try {
    const result = reflowService.reflow(req.body)
    res.json(result)
  } catch (e: any) {
    res.status(400).json({ error: e.message })
  }
})

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`)
})
