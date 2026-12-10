import { describe, expect, it } from 'vitest';
import { mapOSMTypeToFacilityType } from './realData';

describe('mapOSMTypeToFacilityType', () => {
  it('treats only hospitals/clinics with emergency=yes as A&E', () => {
    expect(mapOSMTypeToFacilityType({ amenity: 'hospital', emergency: 'yes', name: 'Royal Victoria Infirmary' })).toBe('a_and_e');
    expect(mapOSMTypeToFacilityType({ emergency: 'yes', name: 'Mare Street' })).not.toBe('a_and_e');
  });

  it('matches UTC / MIU abbreviations as whole words only', () => {
    expect(mapOSMTypeToFacilityType({ name: 'Hexham UTC', amenity: 'clinic' })).toBe('urgent_treatment_centre');
    expect(mapOSMTypeToFacilityType({ name: 'Dutch Pharmacy', amenity: 'pharmacy' })).toBe('pharmacy');
    expect(mapOSMTypeToFacilityType({ name: 'Premium Dental Care', amenity: 'dentist' })).toBe('dental');
    expect(mapOSMTypeToFacilityType({ name: 'Alnwick Minor Injury Unit', amenity: 'clinic' })).toBe('minor_injuries');
  });
});

describe('clinics', () => {
  it('labels a generic clinic as a clinic, not a walk-in centre', () => {
    expect(mapOSMTypeToFacilityType({ amenity: 'clinic', name: 'Westgate Physiotherapy' })).toBe('clinic');
    expect(mapOSMTypeToFacilityType({ amenity: 'clinic', name: 'City Walk-in Centre' })).toBe('walk_in_centre');
  });
});

describe('mental health', () => {
  it('does not treat physiotherapy as mental health', () => {
    expect(mapOSMTypeToFacilityType({ amenity: 'clinic', name: 'Jesmond Physiotherapy' })).not.toBe('mental_health');
    expect(mapOSMTypeToFacilityType({ amenity: 'clinic', name: 'Talking Therapies Newcastle' })).toBe('mental_health');
  });
});
