import { describe, expect, it } from 'vitest';
import { applyNHSRecord, enrichFromODS, findMatchingNHSService, geocodeServicePostcodes, nhsNamesAgree, parseOrgDetail, postcodeSector, type NHSRecord } from './nhsMatch';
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
  it('adds the house number on the same street, swaps an estimated postcode, fills a missing phone', () => {
    const out = applyNHSRecord(nunsMoor, { ...realNunsMoor, Postcode: 'NE4 9AX' });
    expect(out.location.address_line_1).toBe('33 Nuns Moor Road');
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
  it('never takes a house number from a different street, or replaces one we have', () => {
    expect(applyNHSRecord(nunsMoor, { ...realNunsMoor, Address1: '12 FENHAM HALL DRIVE' }).location.address_line_1).toBe('Nuns Moor Road');
    const numbered = { ...nunsMoor, location: { ...nunsMoor.location, address_line_1: '31 Nuns Moor Road' } } as Facility;
    expect(applyNHSRecord(numbered, realNunsMoor).location.address_line_1).toBe('31 Nuns Moor Road');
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

describe('postcode sectors', () => {
  it('turns full postcodes into sectors and rejects partial ones', () => {
    expect(postcodeSector('NE4 9QB')).toBe('NE4 9');
    expect(postcodeSector('sw1a2aa')).toBe('SW1A 2');
    expect(postcodeSector('NE4')).toBeNull();
  });
});

describe('enrichFromODS (West Road, NE4 9QB)', () => {
  const store: Record<string, string> = {};
  (globalThis as { localStorage?: unknown }).localStorage = {
    getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v; },
  };
  const at = (name: string, lat: number, lon: number) => ({
    id: name, name, type: 'pharmacy', key_services: [],
    location: { latitude: lat, longitude: lon, address_line_1: 'West Road', city: 'Newcastle Upon Tyne', postcode: 'NE4 9QB', postcode_estimated: true },
  }) as Facility;
  const westRoad = at('West Road Pharmacy', 54.97614, -1.65587);
  const westEnd = at('West End Pharmacy', 54.97625, -1.65647);
  const detail = (name: string, line: string, tel: string) => ({ Organisation: { Name: name,
    GeoLoc: { Location: { AddrLn1: line, Town: 'NEWCASTLE UPON TYNE', PostCode: 'NE4 9QB' } }, Contacts: { Contact: [{ type: 'tel', value: tel }] } } });
  const urls: string[] = [];
  const fetchJson = async (url: string) => {
    urls.push(url);
    if (url.includes('?PostCode=NE4%209')) return { Organisations: [
      { OrgId: 'FF671', Name: 'WEST END PHARMACY' }, { OrgId: 'FXK64', Name: 'WEST ROAD PHARMACY' },
      { OrgId: 'FCF54', Name: 'NUNS MOOR PHARMACY' }, { OrgId: 'FKG92', Name: 'LONNEN PHARMACY' }] };
    if (url.endsWith('/FXK64')) return detail('WEST ROAD PHARMACY', '140 WEST ROAD', '01912 733304');
    if (url.endsWith('/FF671')) return detail('WEST END PHARMACY', '168 WEST ROAD', '0191 273 5589');
    return null;
  };
  const geocode = async (pcs: string[]) => pcs.map((q) => ({ query: q, result: { latitude: 54.9762, longitude: -1.6561 } }));

  it('gives each pharmacy its own house number and phone', async () => {
    const out = await enrichFromODS([westRoad, westEnd], fetchJson, geocode);
    expect(out[0].location.formatted_address).toBe('140 West Road, Newcastle Upon Tyne, NE4 9QB');
    expect(out[0].phone).toBe('01912 733304');
    expect(out[1].location.formatted_address).toBe('168 West Road, Newcastle Upon Tyne, NE4 9QB');
    expect(out[1].phone).toBe('0191 273 5589');
    expect(out[0].location.postcode_estimated).toBeUndefined();
  });
  it('only fetches full records whose names match a listing, with one sector query', () => {
    expect(urls.filter((u) => u.includes('?PostCode=')).length).toBe(1);
    expect(urls.some((u) => u.endsWith('/FCF54') || u.endsWith('/FKG92'))).toBe(false);
  });
  it('reads the documented ORD detail format', () => {
    expect(parseOrgDetail(detail('WEST ROAD PHARMACY', '140 WEST ROAD', '01912 733304'))).toMatchObject({ Address1: '140 WEST ROAD', Postcode: 'NE4 9QB', Phone: '01912 733304' });
    expect(parseOrgDetail(null)).toBeNull();
  });
  it('leaves listings alone when the NHS directory is unreachable', async () => {
    const out = await enrichFromODS([westRoad], async () => null, geocode);
    expect(out[0]).toBe(westRoad);
  });
});
