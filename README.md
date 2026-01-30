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

### Running Scenarios
Execute the sample scenarios:
```bash
npm start
```
(This runs `npx ts-node src/index.ts`)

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

## Bonus Features Implemented

*   ✅ **DAG Implementation**: Topological sort with cycle detection.
*   ✅ **Automated Test Suite**: Jest tests for core logic and edge cases.
*   ✅ **Setup Time Handling**: `setupTimeMinutes` is included in duration calculations.
*   ✅ **Optimization Metrics**: Calculates Total Delay and Affected Work Orders count.
