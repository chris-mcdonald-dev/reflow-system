import { TimeService } from '../src/services/TimeService'
import { WorkCenter, Shift, MaintenanceWindow } from '../src/types'
import { DateTime, Settings } from 'luxon'

// Force Luxon to use UTC for this test suite to avoid environment issues
Settings.defaultZone = 'UTC'

describe('TimeService', () => {
  let service: TimeService
  let workCenter: WorkCenter

  beforeEach(() => {
    service = new TimeService()
    workCenter = {
      docId: 'wc1',
      docType: 'workCenter',
      data: {
        name: 'Extruder 1',
        shifts: [
          { dayOfWeek: 1, startHour: 8, endHour: 17 }, // Mon 8-5
          { dayOfWeek: 2, startHour: 8, endHour: 17 }, // Tue 8-5
        ],
        maintenanceWindows: [],
      },
    }
  })

  test('should add time within a single shift', () => {
    // Mon 9:00 AM + 1 hour -> Mon 10:00 AM
    const start = DateTime.fromISO('2026-02-02T09:00:00.000Z').setZone('UTC') // Monday
    const result = service.calculateEndDate(start, 60, workCenter.data.shifts, workCenter.data.maintenanceWindows)
    expect(result.toUTC().toISO()).toBe('2026-02-02T10:00:00.000Z')
  })

  test('should span across shifts (overnight pause)', () => {
    // Mon 4:00 PM + 2 hours -> Mon 4-5 (1hr) + Tue 8-9 (1hr) -> Tue 9:00 AM
    // Mon 16:00 -> 17:00 (Shift End). Remaining 60m.
    // Resume Tue 08:00 -> 09:00.
    const start = DateTime.fromISO('2026-02-02T16:00:00.000Z').setZone('UTC')
    const result = service.calculateEndDate(start, 120, workCenter.data.shifts, workCenter.data.maintenanceWindows)
    expect(result.toUTC().toISO()).toBe('2026-02-03T09:00:00.000Z')
  })

  test('should skip maintenance windows', () => {
    // Mon 12:00 -> 14:00 (2 hours work)
    // Maintenance: Mon 13:00 -> 14:00
    // Expected: 12-13 (1hr work) -> 13-14 (Maintenance) -> 14-15 (1hr work) -> End 15:00
    workCenter.data.maintenanceWindows = [
      {
        startDate: '2026-02-02T13:00:00.000Z',
        endDate: '2026-02-02T14:00:00.000Z',
      },
    ]
    const start = DateTime.fromISO('2026-02-02T12:00:00.000Z').setZone('UTC')
    const result = service.calculateEndDate(start, 120, workCenter.data.shifts, workCenter.data.maintenanceWindows)
    expect(result.toUTC().toISO()).toBe('2026-02-02T15:00:00.000Z')
  })

  test('should handle maintenance overlapping shift start', () => {
    // Shift Mon 8-17
    // Maintenance Mon 8-9
    // Start Mon 8:00. Duration 60m.
    // Should start effectively at 9:00 and end at 10:00
    workCenter.data.maintenanceWindows = [
      {
        startDate: '2026-02-02T08:00:00.000Z',
        endDate: '2026-02-02T09:00:00.000Z',
      },
    ]
    const start = DateTime.fromISO('2026-02-02T08:00:00.000Z').setZone('UTC')
    const result = service.calculateEndDate(start, 60, workCenter.data.shifts, workCenter.data.maintenanceWindows)
    expect(result.toUTC().toISO()).toBe('2026-02-02T10:00:00.000Z')
  })
})
