import { DateTime } from 'luxon'
import { WorkOrder, WorkCenter, ManufacturingOrder, ReflowResult, ScheduleChange } from '../types'
import { TimeService } from './TimeService'
import { ConstraintChecker } from './ConstraintChecker'

/**
 * This class runs the entire system. It connects the validation/sorting logic (ConstraintChecker)
 * with the scheduling logic (TimeService) to produce the final schedule.
 */
export class ReflowService {
  private timeService: TimeService
  private constraintChecker: ConstraintChecker

  constructor() {
    this.timeService = new TimeService()
    this.constraintChecker = new ConstraintChecker()
  }

  /**
   * The main method. Pass in your messy data, get back a clean schedule.
   */
  public reflow(scenario: {
    workOrders: WorkOrder[]
    workCenters: WorkCenter[]
    manufacturingOrders: ManufacturingOrder[]
  }): ReflowResult {
    const { workOrders, workCenters, manufacturingOrders } = scenario

    // 1. Validation & Graph
    this.constraintChecker.validateInput(workOrders, workCenters, manufacturingOrders)

    // Sort orders so we process parents before children (Topological Sort)
    let sortedOrders = this.constraintChecker.getTopologicalSort(workOrders)

    // 2. Prioritization (Optional Bonus)
    // Sorts siblings by "Heaviness" (how many downstream orders depend on them)
    sortedOrders = this.constraintChecker.calculatePriorityScores(sortedOrders)

    const updatedWorkOrders: WorkOrder[] = []
    const changes: ScheduleChange[] = []
    const explanation: string[] = []

    // Map to track the END time of each order to resolve dependencies
    const orderEndTimes = new Map<string, DateTime>()

    // Map to track when each work center becomes free
    const workCenterAvailability = new Map<string, DateTime>()

    for (const order of sortedOrders) {
      const workCenter = workCenters.find((wc) => wc.docId === order.data.workCenterId)
      if (!workCenter) {
        throw new Error(`WorkOrder ${order.docId} assigned to unknown WorkCenter ${order.data.workCenterId}`)
      }

      // A. Dependencies Check
      // We can't start this order until all its "parents" (dependencies) are finished.
      // So we look at when the parents end, and that's our absolute earliest start time.
      let est = DateTime.fromISO('1970-01-01').toUTC() // Default floor in UTC
      const originalStart = DateTime.fromISO(order.data.startDate).toUTC()
      if (originalStart > est) est = originalStart

      // Check dependencies: Child cannot start until all Parents are finished
      for (const parentId of order.data.dependsOnWorkOrderIds) {
        const parentEnd = orderEndTimes.get(parentId)
        if (!parentEnd) {
          throw new Error(`Parent ${parentId} not processed before Child ${order.docId} - Graph logic error.`)
        }
        if (parentEnd > est) {
          est = parentEnd
        }
      }

      // B. Machine Availability Check
      // Even if the parents are done, the machine might be busy with another job we just scheduled.
      const machineFreeTime = workCenterAvailability.get(workCenter.docId) || DateTime.fromISO('1970-01-01').toUTC()

      // So the REAL start time is whichever comes later:
      // 1. When the dependencies are done
      // 2. When the machine is free
      let actualStart = est > machineFreeTime ? est : machineFreeTime

      // Ensure strict UTC
      actualStart = actualStart.toUTC()

      // C. Shifts & Maintenance Check
      // We have a theoretical start time, but is the factory actually open?
      // If it's Sunday at 3 AM or the machine is being fixed, fast-forward to the next working minute.
      actualStart = this.timeService.findNextWorkingMinute(
        actualStart,
        workCenter.data.shifts,
        workCenter.data.maintenanceWindows,
      )

      // Calculate Total Duration including Setup Time (Bonus)
      const totalDuration = order.data.durationMinutes + (order.data.setupTimeMinutes || 0)

      // D. Calculate End Date
      // Now we run the clock forward. This isn't just "Start + 60 mins".
      // We have to simulate minute-by-minute (or chunk-by-chunk) to pause the timer when the shift ends.
      const actualEnd = this.timeService.calculateEndDate(
        actualStart,
        totalDuration,
        workCenter.data.shifts,
        workCenter.data.maintenanceWindows,
      )

      // E. Save our work
      // Remember when this order ends so its children know when they can start.
      // And mark the machine as busy until this time.
      orderEndTimes.set(order.docId, actualEnd)
      workCenterAvailability.set(workCenter.docId, actualEnd)

      const newOrder = {
        ...order,
        data: {
          ...order.data,
          startDate: actualStart.toISO()!,
          endDate: actualEnd.toISO()!,
        },
      }

      updatedWorkOrders.push(newOrder)

      // Record Change
      // Compare timestamps roughly
      if (actualStart.toMillis() !== originalStart.toMillis()) {
        changes.push({
          workOrderId: order.docId,
          oldStartDate: order.data.startDate,
          newStartDate: actualStart.toISO()!,
          reason: 'Rescheduled due to dependencies or availability',
        })
      }
    }

    // Calculate Metrics (Bonus)
    const totalDelayMinutes = updatedWorkOrders.reduce((acc, wo) => {
      const originalStart = DateTime.fromISO(workOrders.find((o) => o.docId === wo.docId)!.data.startDate).toUTC()
      const newStart = DateTime.fromISO(wo.data.startDate).toUTC()
      const delay = newStart.diff(originalStart, 'minutes').minutes
      return acc + Math.max(0, delay)
    }, 0)

    return {
      updatedWorkOrders,
      changes,
      explanation,
      metrics: {
        totalDelayMinutes: Math.round(totalDelayMinutes),
        affectedWorkOrders: changes.length,
      },
    }
  }
}
