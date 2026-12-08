import { describe, expect, it } from 'vitest';
import { namesLikelyMatch, phoneSearchUrl } from './googlePhones';
import type { Facility } from '../types/facility';

describe('namesLikelyMatch', () => {
  it('accepts names sharing a distinctive word', () => {
    expect(namesLikelyMatch('Heaton Dental Clinic', 'Heaton Dental Clinic Ltd')).toBe(true);
    expect(namesLikelyMatch('mydentist, Shields Road', 'mydentist Heaton')).toBe(true);
  });

  it('rejects names with no distinctive word in common', () => {
    expect(namesLikelyMatch('Heaton Dental Clinic', 'Smile Studio Newcastle')).toBe(false);
  });

  it('falls back to distance-only for generic names', () => {
    expect(namesLikelyMatch('Dental Practice', 'Anything Dental Care')).toBe(true);
  });
});

describe('phoneSearchUrl', () => {
  it('searches by name and postcode', () => {
    const f = { name: 'Heaton Dental Clinic', location: { postcode: 'NE6 5QX' } } as unknown as Facility;
    expect(phoneSearchUrl(f)).toBe(
      'https://www.google.com/search?q=Heaton%20Dental%20Clinic%20NE6%205QX%20phone%20number'
    );
  });
});
