import { describe, expect, it } from 'vitest';
import { isOpenAt, londonNow, parseOpeningHoursRules } from './openingHours';

// Winter dates are GMT (UTC == London), which keeps these readable.
// 2026-01-05 is a Monday.
const at = (isoLocal: string) => new Date(`${isoLocal}Z`);
const MON_10 = at('2026-01-05T10:00:00');
const MON_1830 = at('2026-01-05T18:30:00');
const SAT_10 = at('2026-01-10T10:00:00');
const SUN_10 = at('2026-01-11T10:00:00');
const TUE_0130 = at('2026-01-06T01:30:00');

describe('isOpenAt', () => {
  it('returns undefined for missing or unsupported values', () => {
    expect(isOpenAt(undefined, MON_10)).toBeUndefined();
    expect(isOpenAt('', MON_10)).toBeUndefined();
    expect(isOpenAt('Jan-Mar Mo-Fr 09:00-17:00', MON_10)).toBeUndefined();
    expect(isOpenAt('Mo-Fr 18:00+', MON_10)).toBeUndefined();
    expect(isOpenAt('sunrise-sunset', MON_10)).toBeUndefined();
    expect(isOpenAt('by appointment', MON_10)).toBeUndefined();
  });

  it('handles 24/7', () => {
    expect(isOpenAt('24/7', SUN_10)).toBe(true);
  });

  it('does not report weekday-only places as open at the weekend (regression)', () => {
    expect(isOpenAt('Mo-Fr 09:00-17:00', MON_10)).toBe(true);
    expect(isOpenAt('Mo-Fr 09:00-17:00', SAT_10)).toBe(false);
    expect(isOpenAt('Mo-Fr 09:00-17:00', SUN_10)).toBe(false);
  });

  it('respects minutes, not just hours (regression)', () => {
    expect(isOpenAt('Mo-Fr 08:30-18:15', MON_1830)).toBe(false);
    expect(isOpenAt('Mo-Fr 08:30-18:45', MON_1830)).toBe(true);
  });

  it('handles multiple rules and explicit closures', () => {
    const hours = 'Mo-Fr 08:00-18:00; Sa 09:00-13:00; Su off';
    expect(isOpenAt(hours, SAT_10)).toBe(true);
    expect(isOpenAt(hours, SUN_10)).toBe(false);
  });

  it('handles comma-separated rules and split shifts', () => {
    expect(isOpenAt('Mo-Fr 09:00-12:00,14:00-17:00, Sa 10:00-12:00', SAT_10)).toBe(true);
    expect(isOpenAt('Mo-Fr 09:00-09:30,14:00-17:00', MON_10)).toBe(false);
  });

  it('handles day lists and wrapping ranges', () => {
    expect(isOpenAt('Mo,We,Fr 09:00-17:00', MON_10)).toBe(true);
    expect(isOpenAt('Tu,Th 09:00-17:00', MON_10)).toBe(false);
    expect(isOpenAt('Sa-Mo 09:00-17:00', SUN_10)).toBe(true);
  });

  it('handles overnight spans into the next day', () => {
    expect(isOpenAt('Mo 20:00-02:00', TUE_0130)).toBe(true);
    expect(isOpenAt('Mo 20:00-01:00', TUE_0130)).toBe(false);
  });

  it('later rules override earlier ones', () => {
    expect(isOpenAt('Mo-Su 09:00-17:00; Su off', SUN_10)).toBe(false);
  });

  it('ignores PH rules but still evaluates the rest', () => {
    expect(isOpenAt('Mo-Fr 09:00-17:00; PH off', MON_10)).toBe(true);
  });

  it('applies rules without a day selector to every day', () => {
    expect(isOpenAt('08:00-22:00', SUN_10)).toBe(true);
  });
});

describe('londonNow', () => {
  it('uses UK time during BST', () => {
    // 2026-07-06 (Monday) 23:30 UTC is 00:30 Tuesday in London
    expect(londonNow(new Date('2026-07-06T23:30:00Z'))).toEqual({ day: 1, minutes: 30 });
  });
});

describe('parseOpeningHoursRules', () => {
  it('rejects a bare day selector with no times', () => {
    expect(parseOpeningHoursRules('Mo-Fr')).toBeNull();
  });
});

import { weeklyHours } from './openingHours';

describe('weeklyHours', () => {
  it('returns null rather than guessing when hours are missing or unreadable', () => {
    expect(weeklyHours(undefined)).toBeNull();
    expect(weeklyHours('by appointment')).toBeNull();
  });

  it('builds a Monday–Sunday table with closures, split shifts and 24h days', () => {
    const week = weeklyHours('Mo-Fr 09:00-12:30,13:30-17:30; Sa 10:00-14:00; Su 00:00-24:00')!;
    expect(week.monday?.display).toBe('09:00–12:30, 13:30–17:30');
    expect(week.saturday?.display).toBe('10:00–14:00');
    expect(week.sunday?.is_24_hours).toBe(true);
    expect(weeklyHours('Mo-Fr 09:00-17:00')!.sunday?.display).toBe('Closed');
  });
});
