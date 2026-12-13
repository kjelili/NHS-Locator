/**
 * Merge listings that are the same place mapped more than once in OpenStreetMap
 * (a shop point plus its building outline, or a "chemist" shop plus its pharmacy
 * counter). Chains have real branches a few hundred metres apart, so two
 * listings only merge when they're the same type, their names match, they're
 * close, and their addresses don't contradict each other.
 */
import type { Facility } from '../types/facility';

/** Words that don't distinguish one place from another. */
const FILLER = new Set([
  'the', 'and', 'ltd', 'limited', 'plc', 'llp', 'uk', 'stores', 'store', 'branch', 'co',
  'pharmacy', 'pharmacies', 'pharmacist', 'pharmacists', 'chemist', 'chemists',
  'optician', 'opticians', 'optometrist', 'optometrists',
  'dental', 'dentist', 'dentists', 'practice', 'surgery', 'clinic', 'centre', 'center',
]);

export function nameTokens(name: string): Set<string> {
  const words = name.toLowerCase()
    .normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .split(' ')
    // "LloydsPharmacy" is "Lloyds" + filler
    .map((w) => w.replace(/^(.{3,}?)(pharmacy|pharmacies|chemists?|opticians?|dental)$/, '$1'))
    .filter((w) => w && !FILLER.has(w));
  return new Set(words);
}

/** Same name, or one name is the other plus extra words ("Boots" / "Boots Pharmacy Eldon Square"). */
export function namesMatch(a: string, b: string): boolean {
  const compact = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (compact(a) && compact(a) === compact(b)) return true;
  const ta = nameTokens(a);
  const tb = nameTokens(b);
  if (!ta.size || !tb.size) return a.trim().toLowerCase() === b.trim().toLowerCase();
  const [small, big] = ta.size <= tb.size ? [ta, tb] : [tb, ta];
  for (const w of small) if (!big.has(w)) return false;
  return true;
}

interface HouseNumber { from: number; to: number; raw: string }

function houseNumber(line?: string): HouseNumber | null {
  if (!line) return null;
  const m = line.trim().match(/^(\d+)\s*([a-z])?(?:\s*[-–]\s*(\d+)\s*([a-z])?)?\b/i);
  if (!m) return null;
  const from = Number(m[1]);
  const to = m[3] ? Number(m[3]) : from;
  return { from: Math.min(from, to), to: Math.max(from, to), raw: `${m[1]}${(m[2] || '').toLowerCase()}` };
}

/** Street name without house number, normalised ("140 West Rd" → "westrd"). */
export const streetOf = (line?: string) =>
  (line || '').toLowerCase()
    .replace(/^\s*\d+\s*[a-z]?(\s*[-–]\s*\d+\s*[a-z]?)?\b[\s,]*/, '')
    .replace(/\b(street|st|road|rd|avenue|ave|lane|ln)\b\.?/g, (w) => w[0] === 's' ? 'st' : w[0] === 'r' ? 'rd' : w[0] === 'a' ? 'ave' : 'ln')
    .replace(/[^a-z]/g, '');
const postcodeOf = (pc?: string) => (pc || '').toUpperCase().replace(/\s+/g, '');

/** 'postcode': house numbers disagree but the postcode unit (~15 addresses) is the same */
type AddressCompare = 'same' | 'postcode' | 'conflict' | 'unknown';

export function compareAddresses(a: Facility, b: Facility): AddressCompare {
  const na = houseNumber(a.location.address_line_1);
  const nb = houseNumber(b.location.address_line_1);
  // An estimated postcode is just the nearest one: it can't tell two places apart
  const pa = a.location.postcode_estimated ? '' : postcodeOf(a.location.postcode);
  const pb = b.location.postcode_estimated ? '' : postcodeOf(b.location.postcode);
  const sa = streetOf(a.location.address_line_1);
  const sb = streetOf(b.location.address_line_1);
  if (na && nb) {
    const overlap = na.from <= nb.to && nb.from <= na.to;
    if (!overlap) return pa && pa === pb ? 'postcode' : 'conflict';
    if ((sa && sa === sb) || (pa && pa === pb)) return 'same';
  }
  if (pa && pb && pa !== pb) return 'conflict';
  if (sa && sb && sa !== sb && na && nb) return 'conflict';
  // No house numbers, but the same street and postcode
  if (!na && !nb && sa && sa === sb && pa && pa === pb) return 'same';
  return 'unknown';
}

const hasAddress = (f: Facility) =>
  !!(f.location.address_line_1 || (f.location.postcode && !f.location.postcode_estimated));

function metres(a: Facility, b: Facility): number {
  const rad = Math.PI / 180;
  const dLat = (b.location.latitude - a.location.latitude) * rad;
  const dLon = (b.location.longitude - a.location.longitude) * rad;
  const h = Math.sin(dLat / 2) ** 2 +
    Math.cos(a.location.latitude * rad) * Math.cos(b.location.latitude * rad) * Math.sin(dLon / 2) ** 2;
  return 6371000 * 2 * Math.asin(Math.sqrt(h));
}

type WithFlag = Facility & { _needsNameEnrichment?: boolean };

/** A made-up name ("Pharmacy at High Street", "Public defibrillator") says nothing about identity. */
export function hasGenericName(f: Facility): boolean {
  return !!(f as WithFlag)._needsNameEnrichment ||
    /^(public defibrillator|defibrillator at )/i.test(f.name);
}

const BIG_SITES = new Set(['hospital', 'a_and_e', 'psychiatric_ward', 'care_home', 'nursing_home']);

export function isDuplicate(a: Facility, b: Facility): boolean {
  if (a.type !== b.type) return false;
  const d = metres(a, b);
  if (d > 500) return false;

  const genericA = hasGenericName(a);
  const genericB = hasGenericName(b);
  if (genericA && genericB) {
    // Two unnamed places: only near-identical positions are the same thing
    return d <= 15;
  }
  if (genericA || genericB) {
    // An unnamed listing right next to a named one of the same type is almost
    // always an incomplete second mapping of it (not for defibrillators, which cluster)
    if (a.type === 'defibrillator') return d <= 15 && namesMatch(a.name, b.name);
    return d <= 50 && compareAddresses(a, b) !== 'conflict';
  }
  if (!namesMatch(a.name, b.name)) return false;

  // Hospital sites are big: the building outline's centre can be far from a point
  if (BIG_SITES.has(a.type)) return d <= 400;

  const address = compareAddresses(a, b);
  if (address === 'conflict') return false;
  if (address === 'same') return d <= 250;
  // Same brand in the same postcode unit is almost always one place with a typo
  if (address === 'postcode') return d <= 80;
  if (d <= 40) return true;
  // A bit further apart: only when one of them has no address to compare
  return d <= 120 && (!hasAddress(a) || !hasAddress(b));
}

function completeness(f: Facility): number {
  return (f.phone ? 3 : 0) + (f.opening_hours_raw ? 3 : 0) + (f.location.address_line_1 ? 2 : 0) +
    (f.location.postcode ? 1 : 0) + (f.website ? 1 : 0) + (hasGenericName(f) ? 0 : 2) +
    (f.key_services?.length ?? 0) * 0.1;
}

function mergeInto(keep: Facility, drop: Facility): Facility {
  const loc = { ...keep.location };
  if (!loc.address_line_1 && drop.location.address_line_1) loc.address_line_1 = drop.location.address_line_1;
  if (!loc.city && drop.location.city) loc.city = drop.location.city;
  if (!loc.postcode && drop.location.postcode) loc.postcode = drop.location.postcode;
  if (loc.address_line_1 !== keep.location.address_line_1 || loc.postcode !== keep.location.postcode || loc.city !== keep.location.city) {
    loc.formatted_address = [loc.address_line_1, loc.city, loc.postcode].filter(Boolean).join(', ');
  }
  const services = [...new Set([...(keep.key_services ?? []), ...(drop.key_services ?? [])])];
  const usesDropHours = !keep.opening_hours_raw && !!drop.opening_hours_raw;
  return {
    ...keep,
    location: loc,
    phone: keep.phone || drop.phone,
    website: keep.website || drop.website,
    nhs_url: keep.nhs_url || drop.nhs_url,
    opening_hours_raw: keep.opening_hours_raw || drop.opening_hours_raw,
    is_open: usesDropHours ? drop.is_open : keep.is_open,
    key_services: services,
    distance_km: Math.min(keep.distance_km ?? Infinity, drop.distance_km ?? Infinity),
    distance_miles: Math.min(keep.distance_miles ?? Infinity, drop.distance_miles ?? Infinity),
  };
}

const CELL_LAT = 0.006; // ~670 m
const CELL_LON = 0.01; // ~560–700 m across the UK

/** Merge duplicate listings. Keeps the order of the input for the survivors. */
export function dedupeFacilities<T extends Facility>(facilities: T[]): T[] {
  const order = new Map(facilities.map((f, i) => [f, i]));
  // Most complete first, so it becomes the record others merge into
  const ranked = [...facilities].sort((a, b) => completeness(b) - completeness(a) || order.get(a)! - order.get(b)!);
  const grid = new Map<string, number[]>();
  const kept: { item: Facility; index: number }[] = [];

  for (const f of ranked) {
    const cx = Math.floor(f.location.latitude / CELL_LAT);
    const cy = Math.floor(f.location.longitude / CELL_LON);
    let match = -1;
    for (let dx = -1; dx <= 1 && match < 0; dx++) {
      for (let dy = -1; dy <= 1 && match < 0; dy++) {
        for (const k of grid.get(`${f.type}|${cx + dx}|${cy + dy}`) ?? []) {
          if (isDuplicate(kept[k].item, f)) { match = k; break; }
        }
      }
    }
    if (match >= 0) {
      kept[match].item = mergeInto(kept[match].item, f);
      kept[match].index = Math.min(kept[match].index, order.get(f)!);
    } else {
      const key = `${f.type}|${cx}|${cy}`;
      if (!grid.has(key)) grid.set(key, []);
      grid.get(key)!.push(kept.length);
      kept.push({ item: f, index: order.get(f)! });
    }
  }
  return kept.sort((a, b) => a.index - b.index).map((k) => k.item as T);
}
