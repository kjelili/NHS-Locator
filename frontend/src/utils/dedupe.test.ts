import { describe, expect, it } from 'vitest';
import { compareAddresses, dedupeFacilities, isDuplicate, namesMatch } from './dedupe';
import type { Facility, FacilityType } from '../types/facility';

const M = 1 / 111_000; // ~1 m of latitude
let n = 0;
function fac(name: string, dNorthM: number, extra: Partial<Facility> & { line?: string; postcode?: string; type?: FacilityType; generic?: boolean } = {}): Facility {
  const { line, postcode, type = 'pharmacy', generic, ...rest } = extra;
  return {
    id: `f${n++}`, name, type, key_services: [],
    location: { latitude: 54.97 + dNorthM * M, longitude: -1.61, address_line_1: line, postcode },
    distance_km: 1 + dNorthM / 1000,
    ...(generic ? { _needsNameEnrichment: true } : {}),
    ...rest,
  } as Facility;
}
const names = (fs: Facility[]) => fs.map((f) => f.name);

describe('namesMatch', () => {
  it('ignores filler words, case, punctuation and non-Latin script', () => {
    expect(namesMatch('Boots', 'Boots Pharmacy')).toBe(true);
    expect(namesMatch('Superdrug Stores PLC', 'Superdrug')).toBe(true);
    expect(namesMatch('康泰診所 Everwell Chinese Medicine', 'Everwell Chinese Medicine')).toBe(true);
    expect(namesMatch('Elm Tree Surgery', 'Oak Tree Surgery')).toBe(false);
    expect(namesMatch('Boots', 'Superdrug')).toBe(false);
    expect(namesMatch('LloydsPharmacy Ltd', 'Lloyds')).toBe(true);
    expect(namesMatch('{my}dentist', 'mydentist')).toBe(true);
  });
});

describe('addresses', () => {
  it('treats overlapping house-number ranges on one street as the same address', () => {
    expect(compareAddresses(fac('a', 0, { line: '72 - 76 Northumberland Street' }), fac('b', 0, { line: '72-76 Northumberland St' }))).toBe('same');
  });
  it('same street and postcode without house numbers is the same address', () => {
    expect(compareAddresses(fac('a', 0, { line: 'Bounds Green Road', postcode: 'N22 8DF' }), fac('b', 0, { line: 'Bounds Green Road', postcode: 'N22 8DF' }))).toBe('same');
  });
  it('different house numbers or postcodes conflict', () => {
    expect(compareAddresses(fac('a', 0, { line: '426-427 Strand' }), fac('b', 0, { line: '105-108 Strand' }))).toBe('conflict');
    expect(compareAddresses(fac('a', 0, { postcode: 'NE1 7XF' }), fac('b', 0, { postcode: 'NE1 7XR' }))).toBe('conflict');
  });
});

describe('isDuplicate', () => {
  it('merges a shop point and its building a few metres apart', () => {
    expect(isDuplicate(fac('Boots', 0), fac('Boots', 4, { line: '107-115 Long Acre' }))).toBe(true);
  });
  it('merges the same address even when the pins are 73 m apart', () => {
    expect(isDuplicate(fac('Superdrug Stores PLC', 0, { line: '72 - 76 Northumberland Street' }),
      fac('Superdrug', 73, { line: '72-76 Northumberland Street' }))).toBe(true);
  });
  it('keeps real chain branches apart (Boots on the Strand)', () => {
    expect(isDuplicate(fac('Boots', 0, { line: '426-427 Strand', postcode: 'WC2R 0QE' }),
      fac('Boots', 165, { line: 'Strand', postcode: 'WC2N 5HS' }))).toBe(false);
    expect(isDuplicate(fac('Boots', 0, { line: '426-427 Strand' }), fac('Boots', 256, { line: '105-108 Strand' }))).toBe(false);
  });
  it('same name and postcode with mismatched house numbers, close together, is one place', () => {
    expect(isDuplicate(fac('{my}dentist', 0, { type: 'dental', line: '37 Heaton Road', postcode: 'NE6 1SB' }),
      fac('mydentist', 72, { type: 'dental', line: '34 Heaton Road', postcode: 'NE6 1SB' }))).toBe(true);
    expect(isDuplicate(fac('mydentist', 0, { type: 'dental', line: '37 Heaton Road', postcode: 'NE6 1SB' }),
      fac('mydentist', 150, { type: 'dental', line: '120 Heaton Road', postcode: 'NE6 1SB' }))).toBe(false);
  });
  it('keeps two different practices in one health centre', () => {
    expect(isDuplicate(fac('Elm Surgery', 0, { type: 'gp_surgery' }), fac('Oak Surgery', 5, { type: 'gp_surgery' }))).toBe(false);
  });
  it('never merges different types', () => {
    expect(isDuplicate(fac('Boots', 0), fac('Boots Opticians', 3, { type: 'optician' }))).toBe(false);
  });
  it('unnamed places only merge when practically on top of each other', () => {
    expect(isDuplicate(fac('Public defibrillator', 0, { type: 'defibrillator' }), fac('Public defibrillator', 7, { type: 'defibrillator' }))).toBe(true);
    expect(isDuplicate(fac('Public defibrillator', 0, { type: 'defibrillator' }), fac('Public defibrillator', 60, { type: 'defibrillator' }))).toBe(false);
    expect(isDuplicate(fac('Pharmacy at High Street', 0, { generic: true }), fac('Pharmacy at High Street', 40, { generic: true }))).toBe(false);
  });
  it('an unnamed listing beside a named one of the same type merges into it', () => {
    expect(isDuplicate(fac('Gateshead Pharmacy', 0, { line: 'Prince Consort Road' }),
      fac('Pharmacy at Prince Consort Road', 30, { generic: true, line: 'Prince Consort Road' }))).toBe(true);
    expect(isDuplicate(fac('Gateshead Pharmacy', 0), fac('Pharmacy at Bewick Road', 120, { generic: true }))).toBe(false);
  });
  it('hospital sites merge across a wider area', () => {
    expect(isDuplicate(fac('Royal Victoria Infirmary', 0, { type: 'hospital' }), fac('Royal Victoria Infirmary', 300, { type: 'hospital' }))).toBe(true);
  });
});

describe('dedupeFacilities', () => {
  it('keeps the most complete record and fills gaps from the duplicate', () => {
    const a = fac('Boots', 0, { phone: '0191 232 9844' });
    const b = fac('Boots Pharmacy', 10, { opening_hours_raw: 'Mo-Sa 08:00-20:00', line: '1 Eldon Square', postcode: 'NE1 7XF' });
    const out = dedupeFacilities([a, b, fac('Well Pharmacy', 2000)]);
    expect(out).toHaveLength(2);
    expect(out[0].phone).toBe('0191 232 9844');
    expect(out[0].opening_hours_raw).toBe('Mo-Sa 08:00-20:00');
    expect(out[0].location.postcode).toBe('NE1 7XF');
    expect(out[0].distance_km).toBe(1);
  });
  it('collapses a triple listing and keeps distance order', () => {
    const out = dedupeFacilities([fac('Lloyds', 0), fac('Rowlands', 500), fac('Lloyds Pharmacy', 8), fac('LloydsPharmacy Ltd', 15)]);
    expect(names(out)).toEqual(['Lloyds', 'Rowlands']);
  });
});

describe('estimated postcodes', () => {
  it("an estimated postcode can't split a real duplicate", () => {
    const a = fac('Boots', 0, { postcode: 'NE1 7XF' });
    const b = fac('Boots', 30, { postcode: 'NE1 7XR' });
    b.location.postcode_estimated = true;
    expect(isDuplicate(a, b)).toBe(true);
  });
});
