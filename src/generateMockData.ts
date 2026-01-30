import * as fs from 'fs'
import * as path from 'path'
import { WorkCenter, WorkOrder, Shift, ManufacturingOrder } from './types'

const OUTPUT_FILE = path.join(__dirname, '../scenarios/generated_large.json')
const TARGET_WORK_ORDERS = 5000

// 1. Create Work Centers
const workCenters: WorkCenter[] = [
  {
    docId: 'WC-EXT-1',
    docType: 'workCenter',
    data: {
      name: 'Extrusion Line 1',
      shifts: [
        { dayOfWeek: 1, startHour: 8, endHour: 16 },
        { dayOfWeek: 2, startHour: 8, endHour: 16 },
        { dayOfWeek: 3, startHour: 8, endHour: 16 },
        { dayOfWeek: 4, startHour: 8, endHour: 16 },
        { dayOfWeek: 5, startHour: 8, endHour: 16 },
      ],
      maintenanceWindows: [],
    },
  },
  {
    docId: 'WC-ASM-1',
    docType: 'workCenter',
    data: {
      name: 'Assembly Station 1',
      shifts: [
        { dayOfWeek: 1, startHour: 9, endHour: 17 },
        { dayOfWeek: 2, startHour: 9, endHour: 17 },
        { dayOfWeek: 3, startHour: 9, endHour: 17 },
        { dayOfWeek: 4, startHour: 9, endHour: 17 },
        { dayOfWeek: 5, startHour: 9, endHour: 17 },
      ],
      maintenanceWindows: [],
    },
  },
  {
    docId: 'WC-PAINT-1',
    docType: 'workCenter',
    data: {
      name: 'Paint Booth 1',
      shifts: [
        { dayOfWeek: 1, startHour: 6, endHour: 14 },
        { dayOfWeek: 2, startHour: 6, endHour: 14 },
        { dayOfWeek: 3, startHour: 6, endHour: 14 },
        { dayOfWeek: 4, startHour: 6, endHour: 14 },
        { dayOfWeek: 5, startHour: 6, endHour: 14 },
      ],
      maintenanceWindows: [], // Add some maintenance later?
    },
  },
  {
    docId: 'WC-PACK-1',
    docType: 'workCenter',
    data: {
      name: 'Packaging Unit 1',
      shifts: [
        { dayOfWeek: 1, startHour: 8, endHour: 18 },
        { dayOfWeek: 2, startHour: 8, endHour: 18 },
        { dayOfWeek: 3, startHour: 8, endHour: 18 },
        { dayOfWeek: 4, startHour: 8, endHour: 18 },
        { dayOfWeek: 5, startHour: 8, endHour: 12 },
      ],
      maintenanceWindows: [],
    },
  },
]

// Helper to get random int
const randomInt = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1) + min)

const workOrders: WorkOrder[] = []
const manufacturingOrders: ManufacturingOrder[] = []
let woCounter = 1
let moCounter = 1

// 2. Generate Work Orders in Chains (Manufacturing Orders)
while (workOrders.length < TARGET_WORK_ORDERS) {
  const moId = `MO-${moCounter}`

  manufacturingOrders.push({
    docId: moId,
    docType: 'manufacturingOrder',
    data: {
      manufacturingOrderNumber: moId,
      itemId: `ITEM-${randomInt(1, 100)}`,
      quantity: randomInt(100, 5000),
      dueDate: '2026-06-01T00:00:00.000Z',
    },
  })

  moCounter++

  const chainLength = randomInt(2, 4) // Each MO has 2-4 steps

  // Define a random path through work centers
  // Simple path: Random WC -> Random WC -> ... (ensuring no immediate duplicate)
  let previousWoId: string | null = null

  for (let i = 0; i < chainLength; i++) {
    const woId = `WO-${woCounter++}`
    const randomWcIndex = randomInt(0, workCenters.length - 1)
    const workCenter = workCenters[randomWcIndex]

    const duration = randomInt(30, 240) // 30 mins to 4 hours
    const setupTime = randomInt(0, 30)

    const wo: WorkOrder = {
      docId: woId,
      docType: 'workOrder',
      data: {
        workOrderNumber: woId,
        manufacturingOrderId: moId,
        workCenterId: workCenter.docId,
        startDate: '2026-02-02T08:00:00.000Z', // All start at same time, let Reflow fix it
        endDate: '',
        durationMinutes: duration,
        setupTimeMinutes: setupTime,
        isMaintenance: false,
        dependsOnWorkOrderIds: previousWoId ? [previousWoId] : [],
      },
    }

    workOrders.push(wo)
    previousWoId = woId

    if (workOrders.length >= TARGET_WORK_ORDERS) break
  }
}

const output = {
  workOrders,
  workCenters,
  manufacturingOrders,
}

fs.writeFileSync(OUTPUT_FILE, JSON.stringify(output, null, 2))
console.log(`Generated ${workOrders.length} work orders in ${OUTPUT_FILE}`)
