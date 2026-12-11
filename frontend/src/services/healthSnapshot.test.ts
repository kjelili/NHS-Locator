import { afterEach, describe, expect, it, vi } from 'vitest';
import { tilesForRadius } from './healthSnapshot';

describe('tilesForRadius', () => {
  it('covers the search circle with the tiles the builder writes', () => {
    // Newcastle, 10 km: builder keys are floor(lat/0.2)_floor(lon/0.3)
    const keys = tilesForRadius(54.9707, -1.6131, 10, 0.2, 0.3);
    expect(keys).toContain(`${Math.floor(54.9707 / 0.2)}_${Math.floor(-1.6131 / 0.3)}`);
    expect(keys.length).toBeGreaterThanOrEqual(1);
    expect(keys.length).toBeLessThanOrEqual(9);
  });
});

describe('searchSnapshot', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  const mockFetch = (index: object, tile: object) =>
    vi.fn(async (url: string) => {
      const body = url.endsWith('index.json') ? index : tile;
      return new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } });
    });

  it('returns elements inside the radius only', async () => {
    const key = `${Math.floor(54.97 / 0.2)}_${Math.floor(-1.61 / 0.3)}`;
    vi.stubGlobal('fetch', mockFetch(
      { generated_at: new Date().toISOString(), tile_lat: 0.2, tile_lon: 0.3, count: 2, tiles: [key] },
      { elements: [
        { type: 'node', id: 1, lat: 54.971, lon: -1.611, tags: { amenity: 'pharmacy' } },
        { type: 'node', id: 2, lat: 54.90, lon: -1.40, tags: { amenity: 'pharmacy' } }, // ~15 km away
      ] }
    ));
    const { searchSnapshot } = await import('./healthSnapshot');
    const res = await searchSnapshot(54.97, -1.61, 5);
    expect(res?.elements.map((e) => e.id)).toEqual([1]);
  });

  it('declines (null) when the snapshot is stale or the place is outside the UK', async () => {
    vi.stubGlobal('fetch', mockFetch(
      { generated_at: '2020-01-01T00:00:00Z', tile_lat: 0.2, tile_lon: 0.3, count: 1, tiles: ['1_1'] }, { elements: [] }
    ));
    const { searchSnapshot } = await import('./healthSnapshot');
    expect(await searchSnapshot(54.97, -1.61, 5)).toBeNull();
    expect(await searchSnapshot(48.85, 2.35, 5)).toBeNull(); // Paris
  });

  it('declines an optional data set the snapshot does not include', async () => {
    const key = `${Math.floor(54.97 / 0.2)}_${Math.floor(-1.61 / 0.3)}`;
    const idx = { generated_at: new Date().toISOString(), tile_lat: 0.2, tile_lon: 0.3, count: 1, tiles: [key] };
    const tile = { elements: [{ type: 'node', id: 1, lat: 54.971, lon: -1.611, tags: { amenity: 'pharmacy' } }] };
    vi.stubGlobal('fetch', mockFetch(idx, tile));
    let mod = await import('./healthSnapshot');
    expect(await mod.searchSnapshot(54.97, -1.61, 5, 'defibrillator')).toBeNull();
    expect(await mod.searchSnapshot(54.97, -1.61, 5)).not.toBeNull();

    vi.resetModules();
    vi.stubGlobal('fetch', mockFetch({ ...idx, includes: ['defibrillator'] }, tile));
    mod = await import('./healthSnapshot');
    expect(await mod.searchSnapshot(54.97, -1.61, 5, 'defibrillator')).not.toBeNull();
  });
});
