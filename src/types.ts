import { DateTime } from 'luxon';

export interface Shift {
    dayOfWeek: number; // 0-6, Sunday = 0
    startHour: number; // 0-23
    endHour: number;   // 0-23
}

export interface MaintenanceWindow {
    startDate: string; // ISO
    endDate: string;   // ISO
    reason?: string;
}

export interface WorkCenter {
    docId: string;
    docType: "workCenter";
    data: {
        name: string;
        shifts: Shift[];
        maintenanceWindows: MaintenanceWindow[];
    };
}

export interface WorkOrder {
    docId: string;
    docType: "workOrder";
    data: {
        workOrderNumber: string;
        manufacturingOrderId: string;
        workCenterId: string;
        startDate: string; // ISO
        endDate: string;   // ISO
        durationMinutes: number;
        setupTimeMinutes?: number;
        isMaintenance: boolean;
        dependsOnWorkOrderIds: string[];
    };
    // Helper property for graph algorithms
    meta?: {
        priorityScore: number;
        descendantCount: number;
    }
}

export interface ScheduleChange {
    workOrderId: string;
    oldStartDate: string;
    newStartDate: string;
    reason: string;
}

export interface ReflowMetrics {
    totalDelayMinutes: number;
    affectedWorkOrders: number;
}

export interface ReflowResult {
    updatedWorkOrders: WorkOrder[];
    changes: ScheduleChange[];
    explanation: string[];
    metrics: ReflowMetrics;
}

export interface ManufacturingOrder {
  docId: string;
  docType: "manufacturingOrder";
  data: {
    manufacturingOrderNumber: string;
    itemId: string;
    quantity: number;
    dueDate: string;               
  }
}
