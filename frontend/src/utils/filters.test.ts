import { describe, expect, it } from 'vitest';
import { applyFilters, hoursFilterActive } from './filters';
import { DEFAULT_FILTERS } from '../types/search';
import type { Facility } from '../types/facility';

const fac = (id: string, oh?: string, extra: Partial<Facility> = {}) =>
  ({ id, name: id, type: 'pharmacy', key_services: [], opening_hours_raw: oh, ...extra }) as Facility;

const list = [
  fac('late', 'Mo-Sa 08:00-22:00; Su 10:00-16:00'),
  fac('early', 'Mo-Fr 09:00-17:30'),
  fac('eight', 'Mo-Fr 08:00-20:00'),
  fac('allday', '24/7'),
  fac('unknown'),
  fac('weird', 'Mo-Fr 09:00-17:00 "by appointment"'),
  fac('overnight', 'Mo-Su 18:00-02:00', { key_services: ['Wheelchair Access'] }),
];
// Wednesday 10 Dec 2025, 12:00 UK time (GMT)
const wedNoon = new Date('2025-12-10T12:00:00Z');
// Sunday 14 Dec 2025, 12:00
const sunNoon = new Date('2025-12-14T12:00:00Z');
const ids = (r: Facility[]) => r.map((f) => f.id);

describe('applyFilters', () => {
  it('returns everything with no filters', () => {
    expect(applyFilters(list, DEFAULT_FILTERS, wedNoon)).toHaveLength(list.length);
  });
  it('open late keeps places open until 8pm or later, including overnight ones', () => {
    expect(ids(applyFilters(list, { ...DEFAULT_FILTERS, open_late: true }, wedNoon))).toEqual(['late', 'eight', 'allday', 'overnight']);
  });
  it('open late on Sunday uses Sunday hours', () => {
    expect(ids(applyFilters(list, { ...DEFAULT_FILTERS, open_late: true }, sunNoon))).toEqual(['allday', 'overnight']);
  });
  it('open Sunday excludes weekday-only and unknown hours', () => {
    expect(ids(applyFilters(list, { ...DEFAULT_FILTERS, open_sunday: true }, wedNoon))).toEqual(['late', 'allday', 'overnight']);
  });
  it('open now and 24 hours', () => {
    expect(ids(applyFilters(list, { ...DEFAULT_FILTERS, open_now: true }, wedNoon))).toEqual(['late', 'early', 'eight', 'allday']);
    expect(ids(applyFilters(list, { ...DEFAULT_FILTERS, open_24_hours: true }, wedNoon))).toEqual(['allday']);
  });
  it('combines filters', () => {
    expect(ids(applyFilters(list, { ...DEFAULT_FILTERS, open_late: true, wheelchair_accessible: true }, wedNoon))).toEqual(['overnight']);
  });
  it('hoursFilterActive', () => {
    expect(hoursFilterActive(DEFAULT_FILTERS)).toBe(false);
    expect(hoursFilterActive({ ...DEFAULT_FILTERS, open_sunday: true })).toBe(true);
  });
});
