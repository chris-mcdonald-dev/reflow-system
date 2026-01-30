import { WorkOrder, WorkCenter, ManufacturingOrder } from '../types'

/**
 * Validates data and organizes the order of operations.
 * This is where we make sure the input isn't garbage and figure out
 * which orders need to run first.
 */
export class ConstraintChecker {
  /**
   * Checks the basics.
   * Do the orders have positive durations? Are there duplicates?
   * Do the dependencies actually exist?
   */
  public validateInput(workOrders: WorkOrder[], workCenters: WorkCenter[], manufacturingOrders: ManufacturingOrder[]): void {
    // 1. Basic sanity checks
    workOrders.forEach((wo) => {
      if (wo.data.durationMinutes < 0) {
        throw new Error(`WorkOrder ${wo.data.workOrderNumber} has negative duration.`)
      }
      if (!wo.data.dependsOnWorkOrderIds) {
        wo.data.dependsOnWorkOrderIds = []
      }
    })

    // 2. Check for duplicate IDs
    const ids = new Set<string>()
    workOrders.forEach((wo) => {
      if (ids.has(wo.docId)) {
        throw new Error(`Duplicate WorkOrder ID: ${wo.docId}`)
      }
      ids.add(wo.docId)
    })

    // 3. Validate dependencies exist
    workOrders.forEach((wo) => {
      wo.data.dependsOnWorkOrderIds.forEach((parentId) => {
        if (!ids.has(parentId)) {
          throw new Error(`WorkOrder ${wo.docId} depends on missing WorkOrder ${parentId}`)
        }
      })
    })
  }

  /**
   * Sorts the work orders so that parents always come before children.
   * Also checks for infinite loops (circular dependencies).
   */
  public getTopologicalSort(workOrders: WorkOrder[]): WorkOrder[] {
    const visitedRoots = new Set<string>()
    const visitedCurrentPathNodes = new Set<string>() // For cycle detection
    const sorted: WorkOrder[] = []
    const orderMap = new Map(workOrders.map((wo) => [wo.docId, wo]))

    const visit = (order: WorkOrder) => {
      if (visitedCurrentPathNodes.has(order.docId)) {
        throw new Error(`Circular dependency detected involving WorkOrder ${order.docId}`)
      }
      if (visitedRoots.has(order.docId)) {
        return
      }

      // Mark node as visited just within current path
      visitedCurrentPathNodes.add(order.docId)

      for (const parentId of order.data.dependsOnWorkOrderIds) {
        const parent = orderMap.get(parentId)
        if (parent) {
          visit(parent)
        }
      }

      visitedCurrentPathNodes.delete(order.docId)
      visitedRoots.add(order.docId)
      sorted.push(order)
    }

    workOrders.forEach((order) => {
      if (!visitedRoots.has(order.docId)) {
        visit(order)
      }
    })

    return sorted
  }

  /**
   * Figures out which orders are most critical.
   * If an order has a ton of other orders waiting on it, we give it a higher score.
   */
  public calculatePriorityScores(workOrders: WorkOrder[]): WorkOrder[] {
    // Calculate number of descendants for each node to assign priority
    // Score = (Descendants * 10) + (DurationHours)

    const adjacency = new Map<string, string[]>() // Parent -> Children
    const orderMap = new Map(workOrders.map((wo) => [wo.docId, wo]))

    workOrders.forEach((wo) => {
      wo.data.dependsOnWorkOrderIds.forEach((parentId) => {
        if (!adjacency.has(parentId)) adjacency.set(parentId, [])
        adjacency.get(parentId)!.push(wo.docId)
      })
    })

    const getDescendantCount = (id: string, memo: Map<string, number>): number => {
      if (memo.has(id)) return memo.get(id)!

      let count = 0
      const children = adjacency.get(id) || []
      for (const childId of children) {
        count += 1 + getDescendantCount(childId, memo)
      }
      memo.set(id, count)
      return count
    }

    const memo = new Map<string, number>()

    return workOrders.map((wo) => {
      const descendants = getDescendantCount(wo.docId, memo)
      const durationHours = wo.data.durationMinutes / 60
      const priorityScore = descendants * 10 + durationHours

      return {
        ...wo,
        meta: {
          priorityScore,
          descendantCount: descendants,
        },
      }
    })
  }
}
