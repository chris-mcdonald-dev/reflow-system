# Implementation Plan: Production Schedule Reflow

## 1. Architectural Strategy

We will implement a **Topological Sort + Greedy Forward Scheduling** approach. This balances algorithmic correctness with the 6-hour time constraint while satisfying all hard constraints.

### The Algorithm Flow

1.  **Ingest & Validate**: Parse inputs, perform sanity checks (valid dates, non-negative durations).
2.  **Build Dependency Graph**: Map Work Orders as nodes and Dependencies as edges.
3.  **Topological Sort**: Flatten the graph into a linear execution list where every parent appears before its children.
    - _Cycle Detection_: If a cycle is detected, throw a critical error.
    - _Prioritization_: If multiple nodes are available (independent branches), sort them by a **Priority Score**.
4.  **Scheduling Loop (Forward Pass)**: Iterate through the sorted list.
    - **Earliest Start Time (EST)**: Max of (Now, All Parents' End Times, Machine Availability).
    - **Calculate Duration**: Project `EndDate` by applying `TimeService` logic (Shifts + Maintenance).
    - **Book Resource**: Update the Work Center's "Next Available Time" to the calculated `EndDate`.
5.  **Output Generation**: detailed report of changes.

---

## 2. Core Components

### A. `TimeService` (The "Brain")

Responsible for all date arithmetic involving shifts and maintenance.

- **Key Method**: `calculateEndDate(start: DateTime, durationMins: number, center: WorkCenter): DateTime`
- **Logic**:
  - Iterate through time segments.
  - If inside a valid shift, consume `duration`.
  - If hitting a shift boundary, jump to next shift start.
  - If hitting a maintenance window, treat as non-working time (jump over).

### B. `ReflowService` (The Orchestrator)

- Manages the state of the schedule.
- Maintains `machineAvailability: Map<string, DateTime>` to track when each machine becomes free.
- Calculates **Priority Score** for conflict resolution.

### C. `ConstraintChecker` / Validation

- Ensures inputs are valid before processing.
- Checks for circular dependencies.

---

## 3. Conflict Resolution Strategy

When two valid tasks contend for the same resource or time slot, we use a weighted priority system:

$$ Score = (DescendantCount \times 10) + (DurationInHours) $$

- **DescendantCount**: Heavily weighted to unblock downstream dependencies.
- **Duration**: Secondary tie-breaker.

---

## 4. Implementation Steps

### Phase 1: Foundation (Current Status: In Progress)

- [x] Project scaffolding (TypeScript, Jest, Luxon).
- [x] Type definitions (`types.ts`).
- [ ] `TimeService` implementation with unit tests. **(Critical)**

### Phase 2: Graph Logic

- [ ] Build Adjacency List from Work Orders.
- [ ] Implement Topological Sort (Kahn's Algorithm or DFS).
- [ ] Cycle detection.

### Phase 3: The Scheduler

- [ ] Implement the forward pass loop.
- [ ] Integrate `TimeService` for start/end calculations.
- [ ] Track "Machine Busy Until" times.

### Phase 4: Refinement & Delivery

- [ ] Generate Sample Data (Scenarios 1 & 2).
- [ ] Verify output against constraints.
- [ ] Record Demo Video.

---

## 5. Risk Management

- **Risk**: `TimeService` complexity leads to infinite loops (e.g., getting stuck in a maintenance window).
  - _Mitigation_: Extensive unit tests for `calculateEndDate` covering edge cases (midnight shifts, multi-day maintenance).
- **Risk**: Running out of time for DAG.
  - _Mitigation_: Fallback to simple sort if DAG gets too complex, but DAG is core to the requirements so we prioritize it.
