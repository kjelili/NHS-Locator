/**
 * Fill in missing postcodes in the browser from postcodes.io (nearest postcode
 * to each place's map position), one bulk request for up to 100 places.
 * Results are cached in localStorage for 30 days. Used when a listing came
 * from live data or a snapshot that predates build-time filling.
 */
import type { Facility } from '../types/facility';

const URL = 'https://api.postcodes.io/postcodes';
const CACHE_KEY = 'mcl-postcodes-v1';
const TTL_MS = 30 * 24 * 3600 * 1000;
const MAX_CACHE = 2000;

interface Hit { postcode: string; city?: string; at: number }
type Cache = Record<string, Hit | { none: true; at: number }>;

const keyFor = (f: Facility) => `${f.location.latitude.toFixed(4)},${f.location.longitude.toFixed(4)}`;

function loadCache(): Cache {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? (JSON.parse(raw) as Cache) : {};
  } catch {
    return {};
  }
}

function saveCache(cache: Cache): void {
  try {
    const entries = Object.entries(cache).sort((a, b) => b[1].at - a[1].at).slice(0, MAX_CACHE);
    localStorage.setItem(CACHE_KEY, JSON.stringify(Object.fromEntries(entries)));
  } catch {
    /* storage full or blocked: fine */
  }
}

function withPostcode(f: Facility, hit: Hit): Facility {
  const loc = { ...f.location, postcode: hit.postcode, postcode_estimated: true };
  if (!loc.city && hit.city) loc.city = hit.city;
  loc.formatted_address = [loc.address_line_1, loc.city, loc.postcode].filter(Boolean).join(', ');
  return { ...f, location: loc };
}

type Fetcher = (body: unknown) => Promise<{ result?: Array<{ result?: Array<{ postcode?: string; admin_district?: string }> | null } | null> }>;

const defaultFetch: Fetcher = async (body) => {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 6000);
  try {
    const res = await fetch(URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    if (!res.ok) throw new Error(`postcodes.io ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
};

/** Returns the same list with postcodes added where they were missing. Never throws. */
export async function fillMissingPostcodes(facilities: Facility[], fetcher: Fetcher = defaultFetch): Promise<Facility[]> {
  const missing = facilities.filter((f) => !f.location.postcode).slice(0, 100);
  if (!missing.length) return facilities;

  const cache = loadCache();
  const now = Date.now();
  const fresh = (k: string) => cache[k] && now - cache[k].at < TTL_MS;
  const toAsk = [...new Set(missing.map(keyFor).filter((k) => !fresh(k)))];

  if (toAsk.length) {
    try {
      const data = await fetcher({
        geolocations: toAsk.map((k) => {
          const [latitude, longitude] = k.split(',').map(Number);
          return { latitude, longitude, radius: 300, limit: 1 };
        }),
      });
      const results = data.result ?? [];
      toAsk.forEach((k, i) => {
        const hit = results[i]?.result?.[0];
        cache[k] = hit?.postcode
          ? { postcode: hit.postcode, city: hit.admin_district, at: now }
          : { none: true, at: now };
      });
      saveCache(cache);
    } catch {
      return facilities; // offline or service down: show what we have
    }
  }

  return facilities.map((f) => {
    if (f.location.postcode) return f;
    const hit = cache[keyFor(f)];
    return hit && 'postcode' in hit ? withPostcode(f, hit) : f;
  });
}
