/**
 * Search the daily UK health-locations snapshot (built by
 * .github/workflows/health-data.yml) instead of public Overpass servers.
 *
 * The snapshot is split into ~20 km tiles under /health-data/tiles/. A search
 * loads only the tiles its radius touches, so it typically costs 1-4 small
 * requests served from Vercel's CDN.
 *
 * Returns null whenever the snapshot can't answer (not deployed yet, too old,
 * outside the UK, a tile failed to load): the caller then falls back to live
 * Overpass.
 */

export interface SnapshotElement {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

interface SnapshotIndex {
  generated_at: string;
  tile_lat: number;
  tile_lon: number;
  count: number;
  tiles: string[];
  /** Optional data sets in this snapshot, e.g. "defibrillator" */
  includes?: string[];
}

const BASE = '/health-data';
const MAX_AGE_DAYS = 21; // older than this, prefer live data
// Generous UK bounding box (incl. Northern Ireland, Shetland, Scilly)
const UK_BOUNDS = { minLat: 49.8, maxLat: 61.0, minLon: -8.7, maxLon: 2.0 };

let indexPromise: Promise<SnapshotIndex | null> | null = null;
let tileSet: Set<string> | null = null;
const tileCache = new Map<string, Promise<SnapshotElement[]>>();

function loadIndex(): Promise<SnapshotIndex | null> {
  if (!indexPromise) {
    indexPromise = fetch(`${BASE}/index.json`, { cache: 'no-cache' })
      .then(async (r) => {
        if (!r.ok || !(r.headers.get('content-type') || '').includes('json')) return null;
        const idx = (await r.json()) as SnapshotIndex;
        const ageDays = (Date.now() - Date.parse(idx.generated_at)) / 86_400_000;
        if (!idx.tiles?.length || !(ageDays < MAX_AGE_DAYS)) return null;
        tileSet = new Set(idx.tiles);
        return idx;
      })
      .catch(() => null);
  }
  return indexPromise;
}

function loadTile(key: string): Promise<SnapshotElement[]> {
  let p = tileCache.get(key);
  if (!p) {
    p = fetch(`${BASE}/tiles/${key}.json`).then(async (r) => {
      if (!r.ok) throw new Error(`tile ${key}: ${r.status}`);
      return ((await r.json()) as { elements: SnapshotElement[] }).elements;
    });
    p.catch(() => tileCache.delete(key)); // let a later search retry
    tileCache.set(key, p);
  }
  return p;
}

function distanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(a));
}

/** Tile keys ("row_col") covering a circle; exported for tests. */
export function tilesForRadius(
  lat: number, lon: number, radiusKm: number, tileLat: number, tileLon: number
): string[] {
  const dLat = radiusKm / 111.32;
  const dLon = radiusKm / (111.32 * Math.max(Math.cos((lat * Math.PI) / 180), 0.01));
  const keys: string[] = [];
  for (let r = Math.floor((lat - dLat) / tileLat); r <= Math.floor((lat + dLat) / tileLat); r++) {
    for (let c = Math.floor((lon - dLon) / tileLon); c <= Math.floor((lon + dLon) / tileLon); c++) {
      keys.push(`${r}_${c}`);
    }
  }
  return keys;
}

/**
 * Health locations within radiusKm, or null if the snapshot can't answer.
 * `requires` names an optional data set (e.g. "defibrillator"); a snapshot
 * built before that set was added can't answer for it.
 */
export async function searchSnapshot(
  lat: number, lon: number, radiusKm: number, requires?: string
): Promise<{ elements: SnapshotElement[]; generatedAt: string } | null> {
  if (lat < UK_BOUNDS.minLat || lat > UK_BOUNDS.maxLat || lon < UK_BOUNDS.minLon || lon > UK_BOUNDS.maxLon) {
    return null;
  }
  const index = await loadIndex();
  if (!index || !tileSet) return null;
  if (requires && !index.includes?.includes(requires)) return null;

  const keys = tilesForRadius(lat, lon, radiusKm, index.tile_lat, index.tile_lon).filter((k) => tileSet!.has(k));
  try {
    const tiles = await Promise.all(keys.map(loadTile));
    const elements = tiles.flat().filter((el) => {
      const eLat = el.lat ?? el.center?.lat;
      const eLon = el.lon ?? el.center?.lon;
      return eLat !== undefined && eLon !== undefined && distanceKm(lat, lon, eLat, eLon) <= radiusKm;
    });
    return { elements, generatedAt: index.generated_at };
  } catch (err) {
    console.warn('Snapshot tile failed, using live data:', err);
    return null;
  }
}
