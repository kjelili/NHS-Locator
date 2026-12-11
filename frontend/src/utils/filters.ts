import type { Facility } from '../types/facility';
import type { SearchFilters } from '../types/search';
import { isOpen24HoursOn, isOpenAt, isOpenOnDayAt, londonNow, opensOnDay } from './openingHours';

/** "Open late" means open until 8pm or later today (UK time): open at 7:59pm. */
export const LATE_MINUTES = 20 * 60 - 1;
const SUNDAY = 6;

export function hoursFilterActive(f: SearchFilters): boolean {
  return !!(f.open_now || f.open_24_hours || f.open_late || f.open_sunday);
}

/**
 * Filter results on the client. Hours filters only keep places whose
 * published hours confirm they match; places with no listed hours are
 * left out rather than guessed.
 */
export function applyFilters(
  facilities: Facility[],
  f: SearchFilters,
  now: Date = new Date()
): Facility[] {
  const { day } = londonNow(now);
  return facilities.filter((fac) => {
    const oh = fac.opening_hours_raw;
    if (f.open_now && isOpenAt(oh, now) !== true) return false;
    if (f.open_24_hours && isOpen24HoursOn(oh, day) !== true) return false;
    if (f.open_late && isOpenOnDayAt(oh, day, LATE_MINUTES) !== true) return false;
    if (f.open_sunday && opensOnDay(oh, SUNDAY) !== true) return false;
    if (f.wheelchair_accessible && !fac.key_services?.includes('Wheelchair Access')) return false;
    if (f.parking_available && !fac.key_services?.includes('Parking')) return false;
    return true;
  });
}
