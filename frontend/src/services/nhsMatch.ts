/**
 * Match a listing to an NHS record (NHS ODS) and copy across what's missing.
 *
 * A wrong match is worse than none: it gives a place someone else's address
 * and phone number. So a record must be close by AND have a matching name.
 * ODS records have no coordinates, so they're placed at their postcode first
 * (see geocodeServicePostcodes).
 */
import type { Facility } from '../types/facility';
import { hasGenericName, nameTokens, namesMatch, streetOf } from '../utils/dedupe';

export interface NHSRecord {
  OrganisationName?: string;
  Address1?: string;
  Address2?: string;
  City?: string;
  Postcode?: string;
  Phone?: string;
  Latitude?: number;
  Longitude?: number;
}

/** A postcode centroid can sit a few hundred metres from the building. */
export const MAX_MATCH_KM = 0.4;
/** An unnamed listing only takes a record this close, and only if it's the only one. */
const GENERIC_MATCH_KM = 0.1;

function km(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const r = Math.PI / 180;
  const h = Math.sin(((lat2 - lat1) * r) / 2) ** 2 +
    Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(((lon2 - lon1) * r) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

const normPc = (pc?: string) => (pc || '').toUpperCase().replace(/\s+/g, '');

/** Names match, or share at least two distinctive words ("Denton Park Medical Group" / "Denton Park Health Centre"). */
export function nhsNamesAgree(a: string, b: string): boolean {
  if (namesMatch(a, b)) return true;
  const ta = nameTokens(a);
  const tb = nameTokens(b);
  let shared = 0;
  for (const w of ta) if (w.length > 2 && tb.has(w)) shared++;
  return shared >= 2;
}

export function findMatchingNHSService<T extends NHSRecord>(facility: Facility, services: T[]): T | null {
  const { latitude, longitude, postcode, postcode_estimated } = facility.location;
  const generic = hasGenericName(facility);
  const located = services
    .filter((s) => s.Latitude !== undefined && s.Longitude !== undefined)
    .map((s) => ({ s, d: km(latitude, longitude, s.Latitude!, s.Longitude!) }))
    .filter((x) => x.d <= MAX_MATCH_KM)
    .sort((a, b) => a.d - b.d);

  if (!generic) {
    const byName = located.find((x) => nhsNamesAgree(facility.name, x.s.OrganisationName || ''));
    if (byName) return byName.s;
    // No coordinates for the record: same real postcode and a matching name
    if (postcode && !postcode_estimated) {
      const pc = normPc(postcode);
      const same = services.find((s) => normPc(s.Postcode) === pc && nhsNamesAgree(facility.name, s.OrganisationName || ''));
      if (same) return same;
    }
    return null;
  }

  // Unnamed listing: only an unambiguous record right next to it
  const close = located.filter((x) => x.d <= GENERIC_MATCH_KM);
  return close.length === 1 ? close[0].s : null;
}

const titleCase = (s: string) =>
  s.toLowerCase().replace(/\b([a-z])/g, (c) => c.toUpperCase()).replace(/\b(Nhs|Uk|Gp)\b/g, (w) => w.toUpperCase());

/**
 * Copy what the listing lacks from the NHS record. Never overwrites an address
 * or phone the map data already has; an estimated postcode gives way to the
 * NHS one, which is the provider's own.
 */
export function applyNHSRecord(facility: Facility, record: NHSRecord): Facility {
  const loc = { ...facility.location };
  if (record.Address1) {
    const theirs = titleCase(record.Address1);
    const ours = loc.address_line_1;
    if (!ours) {
      loc.address_line_1 = theirs;
    } else if (!/^\s*\d/.test(ours) && /^\s*\d/.test(theirs) && streetOf(theirs) && streetOf(theirs) === streetOf(ours)) {
      // Same street, but the NHS record has the house number: "West Road" → "140 West Road"
      loc.address_line_1 = theirs;
    }
  }
  if (record.Postcode && (!loc.postcode || loc.postcode_estimated)) {
    loc.postcode = record.Postcode.toUpperCase();
    delete loc.postcode_estimated;
  }
  if (!loc.city && record.City) loc.city = titleCase(record.City);
  loc.formatted_address = [loc.address_line_1, loc.city, loc.postcode].filter(Boolean).join(', ') || undefined;

  const out: Facility = { ...facility, location: loc, phone: facility.phone || record.Phone || undefined };
  if (hasGenericName(facility) && record.OrganisationName) {
    out.name = titleCase(record.OrganisationName);
    delete (out as Facility & { _needsNameEnrichment?: boolean })._needsNameEnrichment;
  }
  return out;
}

export type PostcodeLookup = (postcodes: string[]) => Promise<Array<{ query?: string; result?: { latitude?: number; longitude?: number } | null }>>;

/**
 * ODS records have a postcode but no coordinates: look them all up in one
 * postcodes.io request so matches can be checked by distance. Never throws.
 */
export async function geocodeServicePostcodes<T extends NHSRecord>(
  services: T[],
  fetcher: PostcodeLookup = defaultPostcodeLookup
): Promise<T[]> {
  const need = [...new Set(services.filter((s) => s.Latitude === undefined && s.Postcode).map((s) => s.Postcode!.toUpperCase()))].slice(0, 100);
  if (!need.length) return services;
  try {
    const rows = await fetcher(need);
    const at = new Map<string, { lat: number; lon: number }>();
    for (const row of rows) {
      const r = row?.result;
      if (row?.query && r?.latitude !== undefined && r?.longitude !== undefined) {
        at.set(normPc(row.query), { lat: r.latitude, lon: r.longitude });
      }
    }
    return services.map((s) => {
      if (s.Latitude !== undefined || !s.Postcode) return s;
      const p = at.get(normPc(s.Postcode));
      return p ? { ...s, Latitude: p.lat, Longitude: p.lon } : s;
    });
  } catch {
    return services;
  }
}

async function defaultPostcodeLookup(postcodes: string[]) {
  const res = await fetch('https://api.postcodes.io/postcodes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ postcodes }),
  });
  if (!res.ok) throw new Error(`postcodes.io ${res.status}`);
  const data = await res.json();
  return data.result ?? [];
}

// ─── Looking up NHS records by postcode sector ───────────────────────────────

const ORD = 'https://directory.spineservices.nhs.uk/ORD/2-0-0/organisations';
/** ODS primary role per listing type (pharmacy sites, GP practices, dental practices, optical sites, hospitals). */
const ROLE_CODES: Partial<Record<string, string[]>> = {
  pharmacy: ['RO182'],
  gp_surgery: ['RO177', 'RO76'],
  dental: ['RO110'],
  optician: ['RO167'],
  hospital: ['RO198', 'RO197'],
};
const DETAIL_CACHE = 'mcl-ods-v1';
const DETAIL_TTL_MS = 14 * 24 * 3600 * 1000;
const MAX_SECTOR_QUERIES = 12;
const MAX_DETAILS = 25;

/** "NE4 9QB" → "NE4 9"; null if it isn't a full postcode. */
export function postcodeSector(pc?: string): string | null {
  const c = (pc || '').toUpperCase().replace(/\s+/g, '');
  if (!/^[A-Z]{1,2}\d[A-Z\d]?\d[A-Z]{2}$/.test(c)) return null;
  return `${c.slice(0, -3)} ${c.slice(-3, -2)}`;
}

type Json = Record<string, unknown>;
export type JsonFetcher = (url: string) => Promise<Json | null>;

const defaultFetchJson: JsonFetcher = async (url) => {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const res = await fetch(url, { headers: { Accept: 'application/json' }, signal: ctrl.signal });
    return res.ok ? ((await res.json()) as Json) : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
};

type CachedRecord = NHSRecord & { at: number };
function readCache(): Record<string, CachedRecord> {
  try { return JSON.parse(localStorage.getItem(DETAIL_CACHE) || '{}'); } catch { return {}; }
}
function writeCache(c: Record<string, CachedRecord>): void {
  try {
    const recent = Object.entries(c).sort((a, b) => b[1].at - a[1].at).slice(0, 500);
    localStorage.setItem(DETAIL_CACHE, JSON.stringify(Object.fromEntries(recent)));
  } catch { /* storage unavailable */ }
}

/** Full record for one ODS organisation (address, phone). */
export function parseOrgDetail(json: Json | null): NHSRecord | null {
  const org = (json as { Organisation?: Json } | null)?.Organisation as
    | { Name?: string; GeoLoc?: { Location?: Record<string, string> }; Contacts?: { Contact?: Array<{ type?: string; value?: string }> } }
    | undefined;
  if (!org?.Name) return null;
  const loc = org.GeoLoc?.Location || {};
  return {
    OrganisationName: org.Name,
    Address1: loc.AddrLn1,
    Address2: loc.AddrLn2,
    City: loc.Town,
    Postcode: loc.PostCode,
    Phone: org.Contacts?.Contact?.find((c) => c.type === 'tel')?.value,
  };
}

const needsHelp = (f: Facility) =>
  !f.phone || f.location.postcode_estimated || !/^\s*\d/.test(f.location.address_line_1 || '');

/**
 * Find NHS records for listings by searching each postcode sector they're in,
 * then fill in house numbers, real postcodes and phone numbers. Only fetches
 * full records whose names agree with a listing, and only applies one that
 * passes findMatchingNHSService. Never throws.
 */
export async function enrichFromODS(facilities: Facility[], fetchJson: JsonFetcher = defaultFetchJson,
  geocode?: PostcodeLookup): Promise<Facility[]> {
  const wanted = facilities.filter((f) => ROLE_CODES[f.type] && postcodeSector(f.location.postcode) && needsHelp(f));
  if (!wanted.length) return facilities;

  // 1. Organisation summaries (name, id, postcode) for each type + sector
  const queries = new Map<string, { type: string; url: string }>();
  for (const f of wanted) {
    const sector = postcodeSector(f.location.postcode)!;
    for (const role of ROLE_CODES[f.type]!) {
      const key = `${role}|${sector}`;
      if (!queries.has(key) && queries.size < MAX_SECTOR_QUERIES) {
        queries.set(key, { type: f.type, url: `${ORD}?PostCode=${encodeURIComponent(sector)}&Status=Active&PrimaryRoleId=${role}&Limit=100` });
      }
    }
  }
  const summaries: Array<{ type: string; id: string; name: string }> = [];
  await Promise.all([...queries.values()].map(async ({ type, url }) => {
    const data = await fetchJson(url);
    for (const o of ((data?.Organisations as Array<{ OrgId?: string; Name?: string }>) || [])) {
      if (o.OrgId && o.Name) summaries.push({ type, id: o.OrgId, name: o.Name });
    }
  }));

  // 2. Full records only for organisations whose name agrees with a listing of that type
  const ids = [...new Set(summaries
    .filter((s) => wanted.some((f) => f.type === s.type && !hasGenericName(f) && nhsNamesAgree(f.name, s.name)))
    .map((s) => `${s.type}|${s.id}`))].slice(0, MAX_DETAILS);
  if (!ids.length) return facilities;

  const cache = readCache();
  const now = Date.now();
  const byType = new Map<string, NHSRecord[]>();
  await Promise.all(ids.map(async (key) => {
    const [type, id] = key.split('|');
    let rec: NHSRecord | null = cache[id] && now - cache[id].at < DETAIL_TTL_MS ? cache[id] : null;
    if (!rec) {
      rec = parseOrgDetail(await fetchJson(`${ORD}/${encodeURIComponent(id)}`));
      if (rec) cache[id] = { ...rec, at: now };
    }
    if (rec) byType.set(type, [...(byType.get(type) || []), rec]);
  }));
  writeCache(cache);

  // 3. Place records at their postcode, then match strictly and fill gaps
  for (const [type, recs] of byType) byType.set(type, await geocodeServicePostcodes(recs, geocode));
  return facilities.map((f) => {
    if (!wanted.includes(f)) return f;
    const match = findMatchingNHSService(f, byType.get(f.type) || []);
    return match ? applyNHSRecord(f, match) : f;
  });
}
