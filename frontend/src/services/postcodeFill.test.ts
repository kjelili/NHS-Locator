import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fillMissingPostcodes } from './postcodeFill';
import type { Facility } from '../types/facility';

const store: Record<string, string> = {};
vi.stubGlobal('localStorage', {
  getItem: (k: string) => store[k] ?? null,
  setItem: (k: string, v: string) => { store[k] = v; },
});

const fac = (id: string, lat: number, extra: Partial<Facility['location']> = {}) =>
  ({ id, name: id, type: 'pharmacy', key_services: [], location: { latitude: lat, longitude: -1.6, ...extra } }) as Facility;

describe('fillMissingPostcodes', () => {
  beforeEach(() => { for (const k of Object.keys(store)) delete store[k]; });

  it('adds the nearest postcode, marks it estimated, and keeps real ones', async () => {
    const fetcher = vi.fn().mockResolvedValue({ result: [
      { result: [{ postcode: 'NE4 9PY', admin_district: 'Newcastle upon Tyne' }] },
      { result: null },
    ] });
    const out = await fillMissingPostcodes([
      fac('a', 54.97, { address_line_1: 'West Road' }),
      fac('b', 54.98),
      fac('c', 54.99, { postcode: 'NE1 7XF' }),
    ], fetcher);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher.mock.calls[0][0].geolocations).toHaveLength(2);
    expect(out[0].location).toMatchObject({ postcode: 'NE4 9PY', postcode_estimated: true, formatted_address: 'West Road, Newcastle upon Tyne, NE4 9PY' });
    expect(out[1].location.postcode).toBeUndefined();
    expect(out[2].location).toMatchObject({ postcode: 'NE1 7XF' });
    expect(out[2].location.postcode_estimated).toBeUndefined();
  });

  it('uses the cache the second time, and never throws when offline', async () => {
    const ok = vi.fn().mockResolvedValue({ result: [{ result: [{ postcode: 'NE4 9PY' }] }] });
    await fillMissingPostcodes([fac('a', 54.97)], ok);
    const again = vi.fn();
    const out = await fillMissingPostcodes([fac('a', 54.97)], again);
    expect(again).not.toHaveBeenCalled();
    expect(out[0].location.postcode).toBe('NE4 9PY');

    const down = vi.fn().mockRejectedValue(new Error('offline'));
    const same = [fac('z', 50.1)];
    expect(await fillMissingPostcodes(same, down)).toBe(same);
  });
});
