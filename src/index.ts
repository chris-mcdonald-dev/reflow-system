import { ReflowService } from './services/ReflowService'
import { readFileSync } from 'fs'
import { WorkOrder, WorkCenter, ManufacturingOrder } from './types'

// Instantiate the core service
const service = new ReflowService()

/**
 * Simply passes a data file to the main ReflowService.
 * Reads the JSON, processes it, and prints the results/metrics.
 */
const runScenario = (filePath: string) => {
  console.log(`\n--- Running Scenario: ${filePath} ---`)
  const raw = readFileSync(filePath, 'utf-8')
  const data = JSON.parse(raw)

  try {
    const result = service.reflow({
      workOrders: data.workOrders,
      workCenters: data.workCenters,
      manufacturingOrders: data.manufacturingOrders,
    })

    console.log('Updated Schedule:')

    // Helper to print first/last 10 items for large datasets to avoid terminal spam
    if (result.updatedWorkOrders.length > 50) {
      console.log(`(Showing first 10 and last 10 of ${result.updatedWorkOrders.length} orders)`)
      result.updatedWorkOrders.slice(0, 10).forEach((wo) => {
        console.log(`[${wo.data.workOrderNumber}] Start: ${wo.data.startDate} | End: ${wo.data.endDate}`)
      })
      console.log('...')
      result.updatedWorkOrders.slice(-10).forEach((wo) => {
        console.log(`[${wo.data.workOrderNumber}] Start: ${wo.data.startDate} | End: ${wo.data.endDate}`)
      })
    } else {
      result.updatedWorkOrders.forEach((wo) => {
        console.log(`[${wo.data.workOrderNumber}] Start: ${wo.data.startDate} | End: ${wo.data.endDate}`)
      })
    }

    console.log('\nChanges Log:')
    if (result.changes.length > 50) {
      console.log(`(Showing first 10 and last 10 of ${result.changes.length} changes)`)
      result.changes.slice(0, 10).forEach((c) => {
        console.log(`- ${c.workOrderId}: ${c.reason} (${c.oldStartDate} -> ${c.newStartDate})`)
      })
      console.log('...')
      result.changes.slice(-10).forEach((c) => {
        console.log(`- ${c.workOrderId}: ${c.reason} (${c.oldStartDate} -> ${c.newStartDate})`)
      })
    } else {
      result.changes.forEach((c) => {
        console.log(`- ${c.workOrderId}: ${c.reason} (${c.oldStartDate} -> ${c.newStartDate})`)
      })
    }

    console.log('\nMetrics:')
    console.log(`Total Delay (min): ${result.metrics.totalDelayMinutes}`)
    console.log(`Affected Orders: ${result.metrics.affectedWorkOrders}`)
    console.timeEnd('Reflow Execution Time')
  } catch (e: any) {
    console.error('Error:', e.message)
  }
}

const scenarios = [
  'scenarios/scenario1_dependency_chain.json',
  'scenarios/scenario2_shift_span.json',
  'scenarios/scenario3_maintenance_conflict.json',
  'scenarios/generated_large.json',
]

scenarios.forEach((s) => {
  console.time('Reflow Execution Time')
  runScenario(s)
})
