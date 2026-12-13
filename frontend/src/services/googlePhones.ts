/**
 * Fill in missing phone numbers from Google Places (Places API "New", via the
 * Maps JavaScript API). Runs in the browser with the referrer-restricted
 * VITE_GOOGLE_MAPS_API_KEY; does nothing when no key is configured.
 *
 * A Google result is only accepted when it sits within MAX_MATCH_METRES of the
 * facility and its name shares a meaningful word with ours. A wrong number is
 * worse than no number, so anything doubtful is rejected.
 */
import type { Facility } from '../types/facility';

const API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
const MAX_MATCH_METRES = 150;
const CONCURRENCY = 4;
const CACHE_KEY = 'nhsl-google-phones-v1';
const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // re-check numbers weekly

const STOP_WORDS = new Set([
  'the', 'and', 'of', 'at', 'ltd', 'limited', 'practice', 'surgery', 'centre', 'center',
  'dental', 'dentist', 'dentists', 'pharmacy', 'chemist', 'medical', 'health', 'clinic',
  'care', 'group', 'nhs', 'gp', 'opticians', 'optician', 'hospital', 'house', 'uk',
]);

type CacheEntry = { phone: string | null; at: number };

let mapsScriptPromise: Promise<void> | null = null;
let placesLibPromise: Promise<google.maps.PlacesLibrary> | null = null;

export const googlePhoneLookupEnabled = Boolean(API_KEY);

/**
 * Load the Google Maps JavaScript API once (shared by the map view and the
 * phone lookup) and make the core map and marker classes available.
 */
export function loadGoogleMaps(): Promise<void> {
  if (!API_KEY) return Promise.reject(new Error('VITE_GOOGLE_MAPS_API_KEY is not set'));
  if (mapsScriptPromise) return mapsScriptPromise;
  mapsScriptPromise = new Promise<void>((resolve, reject) => {
    if (typeof window.google?.maps?.importLibrary === 'function') return resolve();
    const callbackName = '__nhslGoogleReady';
    (window as unknown as Record<string, () => void>)[callbackName] = () => resolve();
    const script = document.createElement('script');
    script.src =
      `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(API_KEY)}` +
      `&v=weekly&loading=async&callback=${callbackName}`;
    script.async = true;
    script.onerror = () => reject(new Error('Google Maps failed to load'));
    document.head.appendChild(script);
  })
    // With loading=async, google.maps.Map / Marker exist only after these imports
    .then(() => Promise.all([google.maps.importLibrary('maps'), google.maps.importLibrary('marker')]))
    .then(() => undefined);
  mapsScriptPromise.catch(() => {
    mapsScriptPromise = null; // allow a retry later
  });
  return mapsScriptPromise;
}

function loadPlacesLibrary(): Promise<google.maps.PlacesLibrary> {
  if (placesLibPromise) return placesLibPromise;
  placesLibPromise = loadGoogleMaps().then(
    () => google.maps.importLibrary('places') as Promise<google.maps.PlacesLibrary>
  );
  placesLibPromise.catch(() => {
    placesLibPromise = null;
  });
  return placesLibPromise;
}

function readCache(): Record<string, CacheEntry> {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY) || '{}');
  } catch {
    return {};
  }
}

function writeCache(cache: Record<string, CacheEntry>) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
  } catch {
    // storage full or blocked: lookups still work, just aren't remembered
  }
}

function metresBetween(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371000;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

function keyWords(name: string): Set<string> {
  return new Set(
    name
      .toLowerCase()
      .replace(/[^a-z0-9 ]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 2 && !STOP_WORDS.has(w))
  );
}

/** True when two names share a distinctive word, or ours has none to compare. */
export function namesLikelyMatch(ours: string, theirs: string): boolean {
  const a = keyWords(ours);
  if (a.size === 0) return true; // generic OSM name like "Dental Practice": rely on distance
  const b = keyWords(theirs);
  for (const w of a) if (b.has(w)) return true;
  return false;
}

async function lookupOne(places: google.maps.PlacesLibrary, f: Facility): Promise<string | null> {
  const query = [f.name, f.location.postcode || f.location.city].filter(Boolean).join(' ');
  const here = { lat: f.location.latitude, lng: f.location.longitude };
  const { places: found } = await places.Place.searchByText({
    textQuery: query,
    fields: ['displayName', 'nationalPhoneNumber', 'location'],
    locationBias: { center: here, radius: 500 },
    maxResultCount: 3,
    region: 'gb',
  });
  for (const p of found) {
    if (!p.nationalPhoneNumber || !p.location) continue;
    const dist = metresBetween(here, { lat: p.location.lat(), lng: p.location.lng() });
    // An unnamed listing has only distance to go on, so it must be much closer
    const limit = keyWords(f.name).size ? MAX_MATCH_METRES : 50;
    if (dist <= limit && namesLikelyMatch(f.name, p.displayName || '')) {
      return p.nationalPhoneNumber;
    }
  }
  return null;
}

/** Return facilities with missing phones filled where Google has a confident match. */
export async function fillPhonesFromGoogle(facilities: Facility[]): Promise<Facility[]> {
  if (!googlePhoneLookupEnabled) return facilities;
  const missing = facilities.filter((f) => !f.phone);
  if (missing.length === 0) return facilities;

  const cache = readCache();
  const now = Date.now();
  const found = new Map<string, string>();
  const toLookUp: Facility[] = [];
  for (const f of missing) {
    const hit = cache[f.id];
    if (hit && now - hit.at < CACHE_TTL_MS) {
      if (hit.phone) found.set(f.id, hit.phone);
    } else {
      toLookUp.push(f);
    }
  }

  if (toLookUp.length > 0) {
    let places: google.maps.PlacesLibrary;
    try {
      places = await loadPlacesLibrary();
    } catch (err) {
      console.warn('Google phone lookup unavailable:', err);
      return facilities;
    }
    // Small worker pool: fast, without bursting the quota
    const queue = [...toLookUp];
    await Promise.all(
      Array.from({ length: Math.min(CONCURRENCY, queue.length) }, async () => {
        for (let f = queue.shift(); f; f = queue.shift()) {
          try {
            const phone = await lookupOne(places, f);
            cache[f.id] = { phone, at: now };
            if (phone) found.set(f.id, phone);
          } catch (err) {
            console.warn(`Google lookup failed for ${f.name}:`, err);
          }
        }
      })
    );
    writeCache(cache);
  }

  return facilities.map((f) => (!f.phone && found.has(f.id) ? { ...f, phone: found.get(f.id) } : f));
}

/**
 * Where to send someone when no number is known: a web search scoped to the
 * facility's name and postcode, which surfaces the NHS website listing first.
 */
export function phoneSearchUrl(f: Facility): string {
  const q = [f.name, f.location.postcode || f.location.city, 'phone number'].filter(Boolean).join(' ');
  return `https://www.google.com/search?q=${encodeURIComponent(q)}`;
}
