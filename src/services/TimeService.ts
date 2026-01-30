import { DateTime, Interval } from 'luxon';
import { Shift, MaintenanceWindow } from '../types';

export class TimeService {

    /**
     * Calculates the end date given a start date and duration, skipping non-working hours.
     * Guaranteed to return a time within a valid shift.
     */
    public calculateEndDate(
        startDate: DateTime,
        durationMinutes: number,
        shifts: Shift[],
        maintenanceWindows: MaintenanceWindow[]
    ): DateTime {
        let remainingMinutes = durationMinutes;
        let currentCursor = startDate;

        // Safety break
        let iterations = 0;
        const MAX_ITERATIONS = 10000; 

        // Ensure we start inside a valid shift
        currentCursor = this.findNextWorkingMinute(currentCursor, shifts, maintenanceWindows);

        while (remainingMinutes > 0 && iterations < MAX_ITERATIONS) {
            iterations++;

            // 1. Find the current shift we are in
            const currentShift = this.getShiftForTime(currentCursor, shifts);
            
            if (!currentShift) {
                currentCursor = this.findNextWorkingMinute(currentCursor, shifts, maintenanceWindows);
                continue;
            }

            // 2. Determine the end of this current contiguous working block
            const shiftEnd = currentCursor.set({ hour: currentShift.endHour, minute: 0, second: 0, millisecond: 0 });
            
            // Check for maintenance conflict
            const nextMaintenance = this.getNextMaintenance(currentCursor, maintenanceWindows);
            
            let blockEnd = shiftEnd;
            let isCutShortByMaintenance = false;

            if (nextMaintenance && nextMaintenance.start < shiftEnd) {
                blockEnd = nextMaintenance.start;
                isCutShortByMaintenance = true;
            }

            // 3. Calculate how much work we can do in this block
            const availableMinutesInBlock = blockEnd.diff(currentCursor, 'minutes').minutes;

            // Handle tiny floating point issues or negative if cursor > blockEnd
            // (Shouldn't happen if getShiftForTime matches, but safety first)
            if (availableMinutesInBlock <= 0.001) { 
                 // We are at the end of the block. Move to next.
                 if (isCutShortByMaintenance && nextMaintenance) {
                    currentCursor = nextMaintenance.end;
                 } else {
                    currentCursor = shiftEnd;
                 }
                 currentCursor = this.findNextWorkingMinute(currentCursor, shifts, maintenanceWindows);
                 continue;
            }

            if (availableMinutesInBlock >= remainingMinutes) {
                // We can finish here!
                return currentCursor.plus({ minutes: remainingMinutes });
            } else {
                // We consume this block and move to the next
                remainingMinutes -= availableMinutesInBlock;
                
                if (isCutShortByMaintenance && nextMaintenance) {
                    currentCursor = nextMaintenance.end;
                } else {
                    currentCursor = shiftEnd;
                }

                currentCursor = this.findNextWorkingMinute(currentCursor, shifts, maintenanceWindows);
            }
        }

        if (iterations >= MAX_ITERATIONS) {
             throw new Error("Unable to schedule: exceeded max iterations. Check shift configuration.");
        }

        return currentCursor;
    }

    /**
     * Fast-forwards to the next valid working minute.
     */
    public findNextWorkingMinute(
        time: DateTime,
        shifts: Shift[],
        maintenanceWindows: MaintenanceWindow[]
    ): DateTime {
        let cursor = time;
        let safety = 0;
        
        while (safety < 1000) { 
            
            // 1. Check if inside a maintenance window
            const activeMaintenance = maintenanceWindows.find(m => {
                const start = DateTime.fromISO(m.startDate).toUTC();
                const end = DateTime.fromISO(m.endDate).toUTC();
                // Interval contains is inclusive start, exclusive end.
                return Interval.fromDateTimes(start, end).contains(cursor);
            });

            if (activeMaintenance) {
                cursor = DateTime.fromISO(activeMaintenance.endDate).toUTC();
                continue; // Re-evaluate at new time
            }

            // 2. Check if inside a shift
            const shift = this.getShiftForTime(cursor, shifts);
            if (shift) {
                return cursor; // It's valid!
            }

            // 3. Move to next possible shift start
            cursor = this.jumpToNextShiftStart(cursor, shifts);
            safety++;
        }

        throw new Error("Could not find a working minute within reasonable search bounds.");
    }

    private getShiftForTime(time: DateTime, shifts: Shift[]): Shift | undefined {
        // Luxon weekday: 1=Mon...7=Sun. Our input: 0=Sun...6=Sat.
        const currentDayOfWeek = time.weekday === 7 ? 0 : time.weekday;
        
        return shifts.find(s => {
            if (s.dayOfWeek !== currentDayOfWeek) return false;
            
            const shiftStart = time.set({ hour: s.startHour, minute: 0, second: 0, millisecond: 0 });
            const shiftEnd = time.set({ hour: s.endHour, minute: 0, second: 0, millisecond: 0 });
            
            return Interval.fromDateTimes(shiftStart, shiftEnd).contains(time);
        });
    }

    private getNextMaintenance(time: DateTime, windows: MaintenanceWindow[]): { start: DateTime, end: DateTime } | null {
        let closest: { start: DateTime, end: DateTime } | null = null;
        let minDiff = Infinity;

        for (const w of windows) {
            const start = DateTime.fromISO(w.startDate).toUTC();
            const end = DateTime.fromISO(w.endDate).toUTC();
            
            if (start >= time) {
                const diff = start.diff(time).milliseconds;
                if (diff < minDiff) {
                    minDiff = diff;
                    closest = { start, end };
                }
            }
        }
        return closest;
    }

    private jumpToNextShiftStart(time: DateTime, shifts: Shift[]): DateTime {
        let checkDate = time.startOf('day');
        // Check 14 days ahead (2 weeks)
        for (let i = 0; i < 15; i++) {
            const currentDayOfWeek = checkDate.weekday === 7 ? 0 : checkDate.weekday;
            
            const daysShifts = shifts
                .filter(s => s.dayOfWeek === currentDayOfWeek)
                .sort((a, b) => a.startHour - b.startHour);

            for (const shift of daysShifts) {
                const shiftStart = checkDate.set({ hour: shift.startHour, minute: 0 });
                if (shiftStart > time) {
                    return shiftStart;
                }
            }
            
            checkDate = checkDate.plus({ days: 1 });
        }
        
        throw new Error("No shifts defined in the next 14 days.");
    }
}
