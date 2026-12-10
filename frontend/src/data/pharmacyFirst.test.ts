import { describe, expect, it } from 'vitest';
import { ageRangeText, checkEligibility, PHARMACY_FIRST_CONDITIONS } from './pharmacyFirst';

describe('Pharmacy First eligibility', () => {
  it('lists the 7 core and 6 prescribing-only conditions', () => {
    expect(PHARMACY_FIRST_CONDITIONS.filter((c) => c.tier === 'most')).toHaveLength(7);
    expect(PHARMACY_FIRST_CONDITIONS.filter((c) => c.tier === 'prescribing')).toHaveLength(6);
  });

  it('applies age limits at the boundaries', () => {
    expect(checkEligibility('sore_throat', 5)).toEqual({ status: 'eligible', tier: 'most' });
    expect(checkEligibility('sore_throat', 4)).toEqual({ status: 'not_eligible', reason: 'age' });
    expect(checkEligibility('earache', 17)).toEqual({ status: 'eligible', tier: 'most' });
    expect(checkEligibility('earache', 18)).toEqual({ status: 'not_eligible', reason: 'age' });
    expect(checkEligibility('shingles', 17)).toEqual({ status: 'not_eligible', reason: 'age' });
  });

  it('limits UTI to women aged 16 to 64', () => {
    expect(checkEligibility('uti', 30, 'female')).toEqual({ status: 'eligible', tier: 'most' });
    expect(checkEligibility('uti', 30, 'male')).toEqual({ status: 'not_eligible', reason: 'sex' });
    expect(checkEligibility('uti', 65, 'female')).toEqual({ status: 'not_eligible', reason: 'age' });
  });

  it('marks prescribing-only conditions', () => {
    expect(checkEligibility('migraine', 30)).toEqual({ status: 'eligible', tier: 'prescribing' });
    expect(checkEligibility('hay_fever', 12)).toEqual({ status: 'not_eligible', reason: 'age' });
  });

  it('rejects unknown conditions and invalid ages', () => {
    expect(checkEligibility('nope', 30)).toBeNull();
    expect(checkEligibility('sore_throat', NaN)).toBeNull();
  });

  it('describes age ranges in plain English', () => {
    const uti = PHARMACY_FIRST_CONDITIONS.find((c) => c.id === 'uti')!;
    expect(ageRangeText(uti)).toBe('Women 16 to 64');
  });
});
