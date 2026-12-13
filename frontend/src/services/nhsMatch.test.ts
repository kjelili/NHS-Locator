import { describe, expect, it } from 'vitest';
import { applyNHSRecord, findMatchingNHSService, geocodeServicePostcodes, nhsNamesAgree, type NHSRecord } from './nhsMatch';
import type { Facility } from '../types/facility';

const nunsMoor = {
  id: 'n', name: 'Nuns Moor Pharmacy', type: 'pharmacy', key_services: [],
  location: { latitude: 54.98062, longitude: -1.64736, address_line_1: 'Nuns Moor Road', city: 'Newcastle Upon Tyne',
    postcode: 'NE4 9AU', postcode_estimated: true, formatted_address: 'Nuns Moor Road, Newcastle Upon Tyne, NE4 9AU' },
} as Facility;
const chiltonMoor = { OrganisationName: 'CHILTON MOOR PHARMACY', Address1: 'FRONT STREET', City: 'SUNDERLAND', Postcode: 'DH4 6LP', Phone: '0191 385 0000', Latitude: 54.84245, Longitude: -1.49667 };
const realNunsMoor = { OrganisationName: 'NUNS MOOR PHARMACY', Address1: '33 NUNS MOOR ROAD', City: 'NEWCASTLE UPON TYNE', Postcode: 'NE4 9AU', Phone: '0191 273 0000', Latitude: 54.9805, Longitude: -1.6470 };

describe('NHS record matching', () => {
  it('never matches a different pharmacy that shares words (the Chilton Moor bug)', () => {
    expect(nhsNamesAgree('Nuns Moor Pharmacy', 'CHILTON MOOR PHARMACY')).toBe(false);
    expect(findMatchingNHSService(nunsMoor, [chiltonMoor])).toBeNull();
  });
  it('never matches the right name far away', () => {
    expect(findMatchingNHSService(nunsMoor, [{ ...realNunsMoor, Latitude: 54.84, Longitude: -1.49 }])).toBeNull();
  });
  it('matches the right record close by', () => {
    expect(findMatchingNHSService(nunsMoor, [chiltonMoor, realNunsMoor])).toBe(realNunsMoor);
  });
  it('matches without coordinates only on a real, identical postcode and name', () => {
    const noCoords = { ...realNunsMoor, Latitude: undefined, Longitude: undefined };
    expect(findMatchingNHSService(nunsMoor, [noCoords])).toBeNull(); // our postcode is only an estimate
    const realPc = { ...nunsMoor, location: { ...nunsMoor.location, postcode_estimated: undefined } } as Facility;
    expect(findMatchingNHSService(realPc, [noCoords])).toBe(noCoords);
  });
  it('a nearby record with a different name is not a match', () => {
    expect(findMatchingNHSService(nunsMoor, [{ ...chiltonMoor, Latitude: 54.9806, Longitude: -1.6473 }])).toBeNull();
  });
  it('unnamed listings only take a single record right beside them', () => {
    const unnamed = { ...nunsMoor, name: 'Pharmacy at Nuns Moor Road', _needsNameEnrichment: true } as Facility;
    expect(findMatchingNHSService(unnamed, [realNunsMoor])).toBe(realNunsMoor);
    expect(findMatchingNHSService(unnamed, [realNunsMoor, { ...realNunsMoor, OrganisationName: 'OTHER' }])).toBeNull();
  });
  it('agrees on legal and shortened names', () => {
    expect(nhsNamesAgree('Boots', 'BOOTS UK LIMITED')).toBe(true);
    expect(nhsNamesAgree('Denton Park Health Centre', 'DENTON PARK MEDICAL GROUP')).toBe(true);
  });
});

describe('applyNHSRecord', () => {
  it('keeps the map address, swaps an estimated postcode for the real one, fills a missing phone', () => {
    const out = applyNHSRecord(nunsMoor, { ...realNunsMoor, Postcode: 'NE4 9AX' });
    expect(out.location.address_line_1).toBe('Nuns Moor Road');
    expect(out.location.postcode).toBe('NE4 9AX');
    expect(out.location.postcode_estimated).toBeUndefined();
    expect(out.phone).toBe('0191 273 0000');
  });
  it('never overwrites a real postcode or phone', () => {
    const real = { ...nunsMoor, phone: '0191 111 1111', location: { ...nunsMoor.location, postcode_estimated: undefined } } as Facility;
    const out = applyNHSRecord(real, { ...realNunsMoor, Postcode: 'NE4 9AX' });
    expect(out.location.postcode).toBe('NE4 9AU');
    expect(out.phone).toBe('0191 111 1111');
  });
  it('fills a missing street in title case', () => {
    const bare = { ...nunsMoor, location: { latitude: 54.98, longitude: -1.64 } } as Facility;
    expect(applyNHSRecord(bare, realNunsMoor).location.formatted_address).toBe('33 Nuns Moor Road, Newcastle Upon Tyne, NE4 9AU');
  });
});

describe('geocodeServicePostcodes', () => {
  it('places records at their postcode, and survives failure', async () => {
    const recs: NHSRecord[] = [{ OrganisationName: 'A', Postcode: 'NE4 9AU' }, { OrganisationName: 'B' }];
    const out = await geocodeServicePostcodes(recs, async (pcs) => pcs.map((q) => ({ query: q, result: { latitude: 54.98, longitude: -1.647 } })));
    expect(out[0]).toMatchObject({ Latitude: 54.98, Longitude: -1.647 });
    expect(out[1].Latitude).toBeUndefined();
    expect(await geocodeServicePostcodes(recs, async () => { throw new Error('down'); })).toBe(recs);
  });
});
