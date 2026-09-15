/**
 * Time Slot Utilities
 * Helper functions for generating and managing time slots
 */

/**
 * Parse time string to minutes since midnight
 * @param timeStr - Time in "HH:MM" format (e.g., "08:30") or "10:00 AM"
 * @returns Minutes since midnight
 */
export function parseTime(timeStr: string): number {
    if (!timeStr) return 0;
    
    // Handle "10:00 AM" or "10:30 PM" formats
    const isPM = timeStr.toLowerCase().includes('pm');
    const isAM = timeStr.toLowerCase().includes('am');
    
    // Strip AM/PM for splitting
    let cleanTime = timeStr.toLowerCase().replace('am', '').replace('pm', '').trim();
    let [hours, minutes] = cleanTime.split(':').map(Number);
    
    if (isNaN(hours)) return 0;
    if (isNaN(minutes)) minutes = 0;

    // Convert to 24h format for minute calculation
    if (isPM && hours < 12) hours += 12;
    if (isAM && hours === 12) hours = 0;
    
    return hours * 60 + minutes;
}

/**
 * Format minutes since midnight to time string
 * @param minutes - Minutes since midnight
 * @returns Time in "HH:MM" format
 */
export function formatTime(minutes: number): string {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}`;
}

/**
 * Generate time slots between open and close times
 * @param openTime - Opening time in "HH:MM" format
 * @param closeTime - Closing time in "HH:MM" format
 * @param intervalMinutes - Interval between slots in minutes (default: 30)
 * @returns Array of time slot strings
 */
export function generateTimeSlots(
    openTime: string,
    closeTime: string,
    intervalMinutes: number = 30
): string[] {
    const slots: string[] = [];
    const openMinutes = parseTime(openTime);
    const closeMinutes = parseTime(closeTime);

    let current = openMinutes;
    while (current < closeMinutes) {
        slots.push(formatTime(current));
        current += intervalMinutes;
    }

    return slots;
}

/**
 * Check if a time slot is in the past
 * @param slotTime - Time slot in "HH:MM" format
 * @returns true if slot is in the past
 */
export const isPastSlot = (slotTime: string): boolean => {
    const now = new Date();

    // Add 10-minute preparation buffer
    // This ensures users cannot book slots less than 10 minutes away
    const bufferTime = new Date(now.getTime() + 10 * 60 * 1000); // now + 10 minutes

    const [hours, minutes] = slotTime.split(':').map(Number);
    const slotDate = new Date();
    slotDate.setHours(hours, minutes, 0, 0);

    // Compare slot time with buffered current time (now + 10 min)
    return slotDate <= bufferTime;
};

/**
 * Get current day of week (0 = Sunday, 1-6 = Mon-Sat)
 */
export function getCurrentDayOfWeek(): number {
    return new Date().getDay();
}

/**
 * Check if today is a weekday (Mon-Sat)
 */
export function isWeekday(): boolean {
    const day = getCurrentDayOfWeek();
    return day >= 1 && day <= 6; // Monday to Saturday
}

/**
 * Get time slots for today based on business hours
 * @param businessHours - Business hours configuration
 * @param intervalMinutes - Slot interval in minutes
 * @returns Array of time slots for today
 */
export function getTodaySlots(
    businessHours: any,
    intervalMinutes: number = 30
): string[] {
    // 1. Determine Today's specific settings
    const dayIndex = getCurrentDayOfWeek(); // 0 = Sunday, 1 = Monday...
    const dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    const currentDayName = dayNames[dayIndex];

    let hours = null;

    // Check for new 7-day format (e.g., businessHours.Monday)
    if (businessHours && businessHours[currentDayName]) {
        hours = businessHours[currentDayName];

        // Normalize property names if needed (backend uses isOpen, frontend uses enabled)
        if (hours.isOpen !== undefined && hours.enabled === undefined) {
            hours = { ...hours, enabled: hours.isOpen, open: hours.openTime || hours.open, close: hours.closeTime || hours.close };
        }
    }
    // Fallback to legacy format (weekdays/sunday)
    else if (businessHours?.weekdays || businessHours?.sunday) {
        hours = isWeekday() ? businessHours.weekdays : businessHours.sunday;
    }

    // Safety check: if no valid hours found or closed
    if (!hours || !hours.enabled) {
        return [];
    }

    // Ensure open/close times exist
    if (!hours.open || !hours.close) {
        return [];
    }

    const slots = generateTimeSlots(hours.open, hours.close, intervalMinutes);

    // Filter out completed slots (where end time <= now)
    const now = new Date();
    const currentMinutes = now.getHours() * 60 + now.getMinutes();

    return slots.filter(slot => {
        const slotStartMinutes = parseTime(slot);
        // We show slots that are still technically "pickup-able" or at least valid for today
        // But usually we hide past slots.
        const slotEndMinutes = slotStartMinutes + intervalMinutes;
        return slotEndMinutes > currentMinutes;
    });
}

/**
 * Format time slot for display with range (e.g., "08:00" -> "8:00 - 8:30 AM")
 * @param timeStr - Start time in "HH:MM" format
 * @param intervalMinutes - Slot duration in minutes (default: 30)
 * @returns Formatted time range string
 */
export function formatDisplayTime(timeStr: string, intervalMinutes: number = 30): string {
    if (!timeStr) return "";

    // Handle ISO string (e.g. 2023-10-27T10:00:00Z)
    if (timeStr.includes('T')) {
        const date = new Date(timeStr);
        if (!isNaN(date.getTime())) {
            const h = date.getHours();
            const m = date.getMinutes();
            // Convert to HH:MM format for the rest of the logic
            timeStr = `${h}:${m.toString().padStart(2, '0')}`;
        }
    }

    const parts = timeStr.split(':');
    if (parts.length < 2) return timeStr; // Return original if parsing fails

    const [hours, minutes] = parts.map(Number);

    // Safety check
    if (isNaN(hours) || isNaN(minutes)) return timeStr;

    // Calculate end time
    const startMinutes = hours * 60 + minutes;
    const endMinutes = startMinutes + intervalMinutes;
    const endHours = Math.floor(endMinutes / 60);
    const endMins = endMinutes % 60;

    // Format start time
    const startPeriod = hours >= 12 ? 'PM' : 'AM';
    const displayStartHours = hours === 0 ? 12 : hours > 12 ? hours - 12 : hours;

    // Format end time
    const endPeriod = endHours >= 12 ? 'PM' : 'AM';
    const displayEndHours = endHours === 0 ? 12 : endHours > 12 ? endHours - 12 : endHours;

    // If same period, only show it once at the end
    if (startPeriod === endPeriod) {
        return `${displayStartHours}:${minutes.toString().padStart(2, '0')} - ${displayEndHours}:${endMins.toString().padStart(2, '0')} ${endPeriod}`;
    } else {
        return `${displayStartHours}:${minutes.toString().padStart(2, '0')} ${startPeriod} - ${displayEndHours}:${endMins.toString().padStart(2, '0')} ${endPeriod}`;
    }
}

/**
 * Get time range string (e.g., "08:00 - 20:00" -> "8:00 AM - 8:00 PM")
 */
export function formatTimeRange(openTime: string, closeTime: string): string {
    return `${formatDisplayTime(openTime)} - ${formatDisplayTime(closeTime)}`;
}

/**
 * Group time slots by meal periods
 * @param slots - Array of time slots in "HH:MM" format
 * @param openTime - Opening time in "HH:MM" format
 * @param closeTime - Closing time in "HH:MM" format
 * @returns Object with meal periods and their slots
 */
export interface MealPeriod {
    name: string;
    slots: string[];
    displayName: string;
}

export function getMealPeriods(
    slots: string[],
    openTime: string,
    closeTime: string
): MealPeriod[] {
    const periods: MealPeriod[] = [];

    // Breakfast: Opening to 11:00 AM
    const breakfastSlots = slots.filter(slot => {
        const slotMinutes = parseTime(slot);
        const elevenAM = 11 * 60; // 11:00 AM
        return slotMinutes < elevenAM;
    });

    if (breakfastSlots.length > 0) {
        periods.push({
            name: 'breakfast',
            displayName: '🌅 Breakfast',
            slots: breakfastSlots
        });
    }

    // Lunch: 11:00 AM to 2:00 PM
    const lunchSlots = slots.filter(slot => {
        const slotMinutes = parseTime(slot);
        const elevenAM = 11 * 60; // 11:00 AM
        const twoPM = 14 * 60; // 2:00 PM
        return slotMinutes >= elevenAM && slotMinutes < twoPM;
    });

    if (lunchSlots.length > 0) {
        periods.push({
            name: 'lunch',
            displayName: '🍽️ Lunch',
            slots: lunchSlots
        });
    }

    // Snacks: 2:00 PM to Closing
    const snacksSlots = slots.filter(slot => {
        const slotMinutes = parseTime(slot);
        const twoPM = 14 * 60; // 2:00 PM
        return slotMinutes >= twoPM;
    });

    if (snacksSlots.length > 0) {
        periods.push({
            name: 'snacks',
            displayName: '🍿 Snacks',
            slots: snacksSlots
        });
    }

    return periods;
}

/**
 * Check if the current time (IST) is within the business hours of the outlet
 * @param businessHours - Operating hours object from outlet data
 * @returns boolean
 */
export function isCurrentlyOpen(businessHours: any): boolean {
    let bh = businessHours;
    
    // 1. Handle stringified JSON just in case
    if (typeof bh === 'string') {
        try {
            bh = JSON.parse(bh);
        } catch (e) {
            return false;
        }
    }

    if (!bh || typeof bh !== 'object' || Object.keys(bh).length === 0) return false;

    // 2. Reliable IST detection (Asia/Kolkata)
    const getISTTime = () => {
        const now = new Date();
        const istStr = now.toLocaleString("en-US", { timeZone: "Asia/Kolkata" });
        return new Date(istStr);
    };

    const istNow = getISTTime();
    const dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    const dayShortNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    
    const dayIndex = istNow.getDay();
    const currentDayName = dayNames[dayIndex];
    const currentDayShort = dayShortNames[dayIndex];

    let hours = null;

    // 3. Resolve hours for today
    const dayKey = Object.keys(bh).find(k => 
        k.toLowerCase() === currentDayName.toLowerCase() || 
        k.toLowerCase() === currentDayShort.toLowerCase()
    );

    if (dayKey) {
        hours = bh[dayKey];
    } else if (bh.weekdays || bh.sunday) {
        const isSun = dayIndex === 0;
        hours = isSun ? bh.sunday : bh.weekdays;
    }

    if (!hours) return false;

    // 4. Check if the day is enabled
    const isEnabled = hours.enabled !== undefined ? hours.enabled : (hours.isOpen !== undefined ? hours.isOpen : true);
    if (!isEnabled) return false;

    // 5. Compare current time
    const openTime = hours.open || hours.openTime;
    const closeTime = hours.close || hours.closeTime;

    if (!openTime || !closeTime) return false;

    const currentMinutes = istNow.getHours() * 60 + istNow.getMinutes();
    const openMinutes = parseTime(openTime);
    const closeMinutes = parseTime(closeTime);

    return currentMinutes >= openMinutes && currentMinutes < closeMinutes;
}
