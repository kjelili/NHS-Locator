import { describe, expect, it } from 'vitest';
import { mapOSMTypeToFacilityType, splitDefibrillators, isDrugstoreOnly } from './realData';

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

describe('defibrillators', () => {
  it('classifies a standalone emergency=defibrillator', () => {
    expect(mapOSMTypeToFacilityType({ emergency: 'defibrillator' })).toBe('defibrillator');
  });
  it('does not treat a pharmacy without one as a defibrillator', () => {
    expect(mapOSMTypeToFacilityType({ amenity: 'pharmacy', name: 'Boots' })).toBe('pharmacy');
  });
});

describe('pharmacy with a defibrillator', () => {
  it('stays a pharmacy and is listed again as a defibrillator', () => {
    const tags: Record<string, string> = { emergency: 'defibrillator', amenity: 'pharmacy', name: 'Boots', access: 'yes' };
    expect(mapOSMTypeToFacilityType(tags)).toBe('pharmacy');
    const out = splitDefibrillators([{ id: 1, tags }]);
    expect(out).toHaveLength(2);
    expect(mapOSMTypeToFacilityType(out[1].tags!)).toBe('defibrillator');
    expect(out[1].tags!['defibrillator:location']).toBe('At Boots');
  });
  it('a defibrillator on a pub is just a defibrillator', () => {
    const tags = { emergency: 'defibrillator', amenity: 'pub', name: 'The Crown' };
    expect(mapOSMTypeToFacilityType(tags)).toBe('defibrillator');
    expect(splitDefibrillators([{ tags }])).toHaveLength(1);
  });
});

describe('sexual health and blood donation', () => {
  it('finds sexual health clinics by tag or name, including ones tagged as clinics', () => {
    expect(mapOSMTypeToFacilityType({ amenity: 'clinic', name: 'New Croft Centre', 'healthcare:speciality': 'sexual_health' })).toBe('sexual_health');
    expect(mapOSMTypeToFacilityType({ amenity: 'clinic', name: 'Sexual Health Clinic' })).toBe('sexual_health');
    expect(mapOSMTypeToFacilityType({ healthcare: 'clinic', name: 'GUM Clinic' })).toBe('sexual_health');
    expect(mapOSMTypeToFacilityType({ amenity: 'clinic', name: 'Family Planning Centre' })).toBe('sexual_health');
  });
  it("doesn't relabel pharmacies or GPs that mention contraception", () => {
    expect(mapOSMTypeToFacilityType({ amenity: 'pharmacy', name: 'Contraception & Travel Pharmacy' })).toBe('pharmacy');
    expect(mapOSMTypeToFacilityType({ amenity: 'doctors', name: 'Family Planning Surgery' })).not.toBe('sexual_health');
  });
  it('finds blood donor centres, not transplant units', () => {
    expect(mapOSMTypeToFacilityType({ healthcare: 'blood_donation', name: 'Newcastle Donor Centre' })).toBe('blood_donation');
    expect(mapOSMTypeToFacilityType({ amenity: 'clinic', name: 'Blood Donor Centre' })).toBe('blood_donation');
    expect(mapOSMTypeToFacilityType({ amenity: 'hospital', name: 'Freeman Hospital Transplant Unit' })).not.toBe('blood_donation');
  });
});

describe('tags win over brand names; no false GPs; drugstores', () => {
  it('Boots Opticians is an optician, not a pharmacy', () => {
    expect(mapOSMTypeToFacilityType({ shop: 'optician', name: 'Boots Opticians', brand: 'Boots Opticians' })).toBe('optician');
    expect(mapOSMTypeToFacilityType({ shop: 'optician', healthcare: 'pharmacy', name: 'Boots Opticians' })).toBe('optician');
    expect(mapOSMTypeToFacilityType({ amenity: 'pharmacy', name: 'Boots' })).toBe('pharmacy');
  });
  it('alternative medicine, physio and podiatry are clinics, not GP surgeries', () => {
    expect(mapOSMTypeToFacilityType({ healthcare: 'alternative', name: 'Everwell Chinese Medicine' })).toBe('clinic');
    expect(mapOSMTypeToFacilityType({ healthcare: 'physiotherapist', name: 'Jesmond Health Centre Physio' })).toBe('clinic');
    expect(mapOSMTypeToFacilityType({ healthcare: 'podiatrist', name: 'Foot Surgery Ltd' })).toBe('clinic');
    expect(mapOSMTypeToFacilityType({ amenity: 'doctors', name: 'Elm Surgery' })).toBe('gp_surgery');
    expect(mapOSMTypeToFacilityType({ healthcare: 'centre', name: 'Molineux Health Centre' })).toBe('gp_surgery');
  });
  it('drugstores without a pharmacy are left out', () => {
    expect(isDrugstoreOnly({ shop: 'chemist', name: 'Savers' })).toBe(true);
    expect(isDrugstoreOnly({ shop: 'chemist', name: 'Superdrug' })).toBe(true);
    expect(isDrugstoreOnly({ shop: 'chemist', name: 'Superdrug', dispensing: 'yes' })).toBe(false);
    expect(isDrugstoreOnly({ shop: 'chemist', name: 'Boots' })).toBe(false);
    expect(isDrugstoreOnly({ shop: 'chemist', name: 'Pharmacy Express' })).toBe(false);
    expect(isDrugstoreOnly({ amenity: 'pharmacy', name: 'Superdrug' })).toBe(false);
  });
});

describe('urgent care units at hospitals', () => {
  it('a UTC or MIU named after its hospital is the unit, not the hospital', () => {
    expect(mapOSMTypeToFacilityType({ healthcare: 'urgent_care', name: 'Royal Victoria Infirmary Urgent Treatment Centre' })).toBe('urgent_treatment_centre');
    expect(mapOSMTypeToFacilityType({ amenity: 'clinic', name: 'Freeman Hospital Minor Injuries Unit' })).toBe('minor_injuries');
    expect(mapOSMTypeToFacilityType({ healthcare: 'urgent_care', name: 'Newham NHS Urgent Care Centre' })).toBe('urgent_care');
  });
  it('the hospital itself stays a hospital', () => {
    expect(mapOSMTypeToFacilityType({ amenity: 'hospital', name: 'Royal Victoria Infirmary' })).toBe('hospital');
    expect(mapOSMTypeToFacilityType({ amenity: 'hospital', name: 'Hexham General Hospital Minor Injuries' })).toBe('hospital');
  });
  it('walk-in words only count as a whole phrase', () => {
    expect(mapOSMTypeToFacilityType({ amenity: 'clinic', name: 'Walkington Clinic' })).not.toBe('walk_in_centre');
  });
});
