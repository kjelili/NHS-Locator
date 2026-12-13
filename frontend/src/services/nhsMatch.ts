/**
 * Match a listing to an NHS record (NHS ODS) and copy across what's missing.
 *
 * A wrong match is worse than none: it gives a place someone else's address
 * and phone number. So a record must be close by AND have a matching name.
 * ODS records have no coordinates, so they're placed at their postcode first
 * (see geocodeServicePostcodes).
 */
import type { Facility } from '../types/facility';
import { hasGenericName, nameTokens, namesMatch } from '../utils/dedupe';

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
  const hadStreet = !!loc.address_line_1;
  if (!hadStreet && record.Address1) loc.address_line_1 = titleCase(record.Address1);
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

/**
 * ODS records have a postcode but no coordinates: look them all up in one
 * postcodes.io request so matches can be checked by distance. Never throws.
 */
export async function geocodeServicePostcodes<T extends NHSRecord>(
  services: T[],
  fetcher: (postcodes: string[]) => Promise<Array<{ query?: string; result?: { latitude?: number; longitude?: number } | null }>> = defaultPostcodeLookup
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
