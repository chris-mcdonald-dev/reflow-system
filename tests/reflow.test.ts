import { ReflowService } from '../src/services/ReflowService'
import { WorkOrder, WorkCenter, ManufacturingOrder, Shift, MaintenanceWindow } from '../src/types'
import { DateTime, Settings } from 'luxon'

// Force Luxon to use UTC for this test suite
Settings.defaultZone = 'UTC'

describe('ReflowService', () => {
  let service: ReflowService

  beforeEach(() => {
    service = new ReflowService()
  })

  const createWorkCenter = (id: string, shifts: Shift[], maintenance: MaintenanceWindow[] = []): WorkCenter => ({
    docId: id,
    docType: 'workCenter',
    data: {
      name: `Machine ${id}`,
      shifts,
      maintenanceWindows: maintenance,
    },
  })

  const createOrder = (id: string, wcId: string, start: string, duration: number, deps: string[] = []): WorkOrder => ({
    docId: id,
    docType: 'workOrder',
    data: {
      workOrderNumber: `WO-${id}`,
      manufacturingOrderId: 'MO-1',
      workCenterId: wcId,
      startDate: start,
      endDate: '', // will be calc'd
      durationMinutes: duration,
      isMaintenance: false,
      dependsOnWorkOrderIds: deps,
    },
  })

  // Mock Shift: Mon-Fri, 9AM - 5PM (8 hours / 480 mins)
  const standardShifts: Shift[] = [
    { dayOfWeek: 1, startHour: 9, endHour: 17 }, // Mon
    { dayOfWeek: 2, startHour: 9, endHour: 17 }, // Tue
    { dayOfWeek: 3, startHour: 9, endHour: 17 }, // Wed
    { dayOfWeek: 4, startHour: 9, endHour: 17 }, // Thu
    { dayOfWeek: 5, startHour: 9, endHour: 17 }, // Fri
  ]

  test('Scenario 1: Simple Dependency Chain', () => {
    // A -> B.
    // A takes 1 hour. Starts Mon 9am.
    // B takes 1 hour. Must start after A.
    // A gets delayed by 1 hour (total 2 hours).
    // Expect B to correctly adjust and start after A ends.

    const wc1 = createWorkCenter('WC1', standardShifts)

    const orderA = createOrder('A', 'WC1', '2023-10-02T09:00:00.000Z', 60, []) // Mon Oct 2
    orderA.data.durationMinutes += 60 // A gets delayed 1 hour
    const orderB = createOrder('B', 'WC1', '2023-10-02T10:00:00.000Z', 60, ['A']) // Intentionally bad start

    const result = service.reflow({
      workOrders: [orderA, orderB],
      workCenters: [wc1],
      manufacturingOrders: [],
    })

    const newA = result.updatedWorkOrders.find((o) => o.docId === 'A')!
    const newB = result.updatedWorkOrders.find((o) => o.docId === 'B')!

    expect(newA.data.startDate).toBe('2023-10-02T09:00:00.000Z')
    // A ends at 11:00
    expect(DateTime.fromISO(newA.data.endDate).toFormat('HH:mm')).toBe('11:00')

    // B must start at 11:00 (after A)
    expect(newB.data.startDate).toBe('2023-10-02T11:00:00.000Z')
    expect(DateTime.fromISO(newB.data.endDate).toFormat('HH:mm')).toBe('12:00')
  })

  test('Scenario 2: Shift Boundary Crossing', () => {
    // Order starts at 4PM (16:00), takes 2 hours. Shift ends at 5PM (17:00).
    // Should work 16:00-17:00 (1hr), then resume Tue 09:00, finish Tue 10:00.

    const wc1 = createWorkCenter('WC1', standardShifts)
    const order = createOrder('C', 'WC1', '2023-10-02T16:00:00.000Z', 120, [])

    const result = service.reflow({
      workOrders: [order],
      workCenters: [wc1],
      manufacturingOrders: [],
    })

    const updated = result.updatedWorkOrders[0]
    // Start Mon 16:00
    expect(DateTime.fromISO(updated.data.startDate).day).toBe(2)
    expect(DateTime.fromISO(updated.data.startDate).hour).toBe(16)

    // End Tue 10:00
    const end = DateTime.fromISO(updated.data.endDate)
    expect(end.day).toBe(3) // Tuesday
    expect(end.hour).toBe(10)
  })

  test('Scenario 3: Maintenance Window Avoidance', () => {
    // Maintenance on Mon 12:00 - 13:00.
    // Order starts 11:30, takes 60 mins.
    // Should work 11:30-12:00 (30m), Pause 12:00-13:00, Resume 13:00-13:30.

    const maintenance: MaintenanceWindow[] = [
      {
        startDate: '2023-10-02T12:00:00.000Z',
        endDate: '2023-10-02T13:00:00.000Z',
        reason: 'Lunch',
      },
    ]

    const wc1 = createWorkCenter('WC1', standardShifts, maintenance)
    const order = createOrder('D', 'WC1', '2023-10-02T11:30:00.000Z', 60, [])

    const result = service.reflow({
      workOrders: [order],
      workCenters: [wc1],
      manufacturingOrders: [],
    })

    const updated = result.updatedWorkOrders[0]
    const end = DateTime.fromISO(updated.data.endDate)

    // 11:30 + 30m -> 12:00. Wait 1h. 13:00 + 30m -> 13:30.
    expect(end.hour).toBe(13)
    expect(end.minute).toBe(30)
  })

  describe('Error Handling & Edge Cases', () => {
    test('should detect circular dependencies and throw error', () => {
      const circularOrders: WorkOrder[] = [
        createOrder('1', 'WC1', '2023-10-09T09:00:00Z', 60, ['2']),
        createOrder('2', 'WC1', '2023-10-09T09:00:00Z', 60, ['1']),
      ]

      expect(() => {
        service.reflow({
          workOrders: circularOrders,
          workCenters: [createWorkCenter('WC1', standardShifts)],
          manufacturingOrders: [],
        })
      }).toThrow(/Circular dependency/)
    })

    test('should handle missing dependency IDs gracefully (throw error)', () => {
      const missingDepOrders: WorkOrder[] = [createOrder('1', 'WC1', '2023-10-09T09:00:00Z', 60, ['999'])]

      expect(() => {
        service.reflow({
          workOrders: missingDepOrders,
          workCenters: [createWorkCenter('WC1', standardShifts)],
          manufacturingOrders: [],
        })
      }).toThrow(/depends on missing WorkOrder/)
    })

    test('should handle empty work order list', () => {
      const result = service.reflow({
        workOrders: [],
        workCenters: [],
        manufacturingOrders: [],
      })
      expect(result.updatedWorkOrders).toEqual([])
      expect(result.changes).toEqual([])
    })

    test('should throw error for negative duration', () => {
      const zeroDuration: WorkOrder[] = [createOrder('1', 'WC1', '2023-10-09T09:00:00Z', -10, [])]
      expect(() => {
        service.reflow({
          workOrders: zeroDuration,
          workCenters: [createWorkCenter('WC1', standardShifts)],
          manufacturingOrders: [],
        })
      }).toThrow(/negative duration/)
    })

    test('should handle zero duration orders (start = end)', () => {
      const zeroDuration: WorkOrder[] = [createOrder('1', 'WC1', '2023-10-09T09:00:00Z', 0, [])]
      const result = service.reflow({
        workOrders: zeroDuration,
        workCenters: [createWorkCenter('WC1', standardShifts)],
        manufacturingOrders: [],
      })

      const wo = result.updatedWorkOrders[0]
      expect(wo.data.startDate).toBe('2023-10-09T09:00:00.000Z')
      expect(wo.data.endDate).toBe('2023-10-09T09:00:00.000Z')
    })
  })
})
