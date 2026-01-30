# Production Schedule Reflow System

A robust production scheduler built with TypeScript that intelligently reschedules work orders when disruptions occur. It respects complex constraints including dependencies, work center shifts, and maintenance windows.

## Features

*   **Dependency Management**: Uses Topological Sort (DAG) to ensure parent orders complete before children start.
*   **Shift Handling**: Work orders automatically pause at the end of a shift and resume at the start of the next valid shift.
*   **Maintenance Awareness**: Schedules around planned maintenance windows.
*   **Conflict Resolution**: Prevents overlapping work on the same machine.
*   **Optimization**: Calculates priority scores to minimize bottlenecks.

## Setup & Running

### Prerequisites
*   Node.js (v16+)
*   npm

### Installation
```bash
npm install
```
### Quick & Easy Visualization of the Scheduling
Running a simple frontend and backend server is easier to visualize the scheduling:
```bash
npm run server
```
Then in another terminal:
```bash
cd client
npm install
npm run dev
```

### Running Scenarios by Hand
Execute the sample scenarios:
```bash
npm start
```

### Running Tests
Run the automated test suite:
```bash
npm test
```

## Algorithm Approach

1.  **Graph Construction**: The system builds a dependency graph of all Work Orders.
2.  **Topological Sort**: It linearizes the graph to determine a valid processing order. Cycle detection is included to prevent infinite loops.
3.  **Prioritization**: Orders at the same dependency depth are prioritized by a heuristic: `(DescendantCount * 10) + Duration`.
4.  **Forward Scheduling**:
    *   **EST (Earliest Start Time)** is calculated based on parent completion times and machine availability.
    *   **Time Projection**: The `TimeService` projects the *End Date* by simulating minute-by-minute progress (optimized with block jumping), skipping non-shift hours and maintenance windows.
5.  **Commit**: The schedule is updated, and changes are logged.

## Project Structure

*   `src/services/ReflowService.ts`: Main orchestrator.
*   `src/services/TimeService.ts`: Core temporal logic (Shifts/Maintenance).
*   `src/services/ConstraintChecker.ts`: Graph algorithms and validation.
*   `src/types.ts`: Domain models.
*   `scenarios/`: JSON data files for demonstration.
*   `tests/`: Jest unit tests.

## Big Picture of How This All Works
This is a high-level overview of where the data flows through the system's code:
ReflowService -> ConstraintChecker -> TimeService -> ReflowService

1.  **Sanity Check** (`ConstraintChecker.validateInput`)
    *   First, in the data, we make sure the input `WorkOrder[]` isn't broken. Are there tasks that depend on themselves (Cyclic Dependency)? Are there tasks with negative `durationMinutes`? If so, we bail out early.

2.  **Sort the Mess** (`ConstraintChecker.getTopologicalSort`)
    *   We figure out which jobs *must* happen first.
    *   If two jobs can happen at the same time, we pick the "heavier" one first (`calculatePriorityScores`), based on how many downstream orders depend on it.

3.  **Find a Spot** (`ReflowService.reflow`)
    *   We take the first job and ask: "When is the machine free?" and "When are the parent `dependsOnWorkOrderIds` done?"
    *   We pick the later of those two times. That's our tentative `actualStart` time.

4.  **Check the Clock** (`TimeService.calculateEndDate`)
    *   This is the tricky part. We walk through the calendar.
    *   Is it 2 AM? **Skip** to 8 AM (`findNextWorkingMinute`).
    *   Is it Sunday? **Skip** to Monday.
    *   Is the machine broken (`MaintenanceWindow`)? **Skip** until it's fixed.
    *   We keep walking until we've logged enough "working minutes" to finish the job.

5.  **Save & Repeat**
    *   We lock in that time slot, mark the machine as busy, and move to the next job in the sorted list.


## Bonus Features Implemented

**DAG Implementation**: Topological sort with cycle detection.
**Automated Test Suite**: Jest tests for core logic and edge cases.
**Setup Time Handling**: `setupTimeMinutes` is included in duration calculations.
**Optimization Metrics**: Calculates Total Delay and Affected Work Orders count.
