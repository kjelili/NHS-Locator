/**
 * NHS Pharmacy First (England): conditions a pharmacist can assess and treat
 * without a GP appointment, with the public age/sex limits.
 *
 * Source: nhs.uk "Think Pharmacy First" (https://www.nhs.uk/thinkpharmacyfirst)
 * and NHS England's Pharmacy First page. Checked December 2026.
 * Prescribing-only conditions were added from 29 October 2026 and are offered
 * only by pharmacies with an approved prescribing pharmacist.
 *
 * Review these whenever NHS England updates the service specification.
 */

export const PHARMACY_FIRST_SOURCE = 'https://www.nhs.uk/thinkpharmacyfirst';
export const PHARMACY_FIRST_CHECKED = 'December 2026';

export type PharmacyTier = 'most' | 'prescribing';

export interface PharmacyFirstCondition {
  id: string;
  label: string;
  /** Plain-English hint shown under the label */
  hint?: string;
  minAge: number;
  maxAge?: number; // inclusive
  womenOnly?: boolean;
  tier: PharmacyTier;
}

export const PHARMACY_FIRST_CONDITIONS: PharmacyFirstCondition[] = [
  // Most pharmacies (the original seven pathways)
  { id: 'sore_throat', label: 'Sore throat', minAge: 5, tier: 'most' },
  { id: 'earache', label: 'Earache', hint: 'Middle ear infection', minAge: 1, maxAge: 17, tier: 'most' },
  { id: 'sinusitis', label: 'Sinusitis', hint: 'Blocked, painful sinuses', minAge: 12, tier: 'most' },
  { id: 'uti', label: 'Urinary tract infection (UTI)', hint: 'Cystitis', minAge: 16, maxAge: 64, womenOnly: true, tier: 'most' },
  { id: 'impetigo', label: 'Impetigo', hint: 'Crusty skin sores', minAge: 1, tier: 'most' },
  { id: 'insect_bite', label: 'Infected insect bite', minAge: 1, tier: 'most' },
  { id: 'shingles', label: 'Shingles', hint: 'Painful rash on one side', minAge: 18, tier: 'most' },
  // Prescribing pharmacies only
  { id: 'acne', label: 'Acne', minAge: 12, tier: 'prescribing' },
  { id: 'outer_ear', label: 'Outer ear infection', hint: "Swimmer's ear", minAge: 18, tier: 'prescribing' },
  { id: 'hay_fever', label: 'Hay fever (children)', minAge: 3, maxAge: 11, tier: 'prescribing' },
  { id: 'migraine', label: 'Migraine', minAge: 18, tier: 'prescribing' },
  { id: 'scabies', label: 'Scabies', minAge: 1, tier: 'prescribing' },
  { id: 'skin_infection', label: 'Other mild skin infections', minAge: 12, tier: 'prescribing' },
];

export type Sex = 'female' | 'male';

export type EligibilityResult =
  | { status: 'eligible'; tier: PharmacyTier }
  | { status: 'not_eligible'; reason: 'age' | 'sex' };

export function ageRangeText(c: PharmacyFirstCondition): string {
  const who = c.womenOnly ? 'Women' : 'Ages';
  if (c.maxAge !== undefined) return `${who} ${c.minAge} to ${c.maxAge}`;
  return c.womenOnly ? `Women ${c.minAge} and over` : `Age ${c.minAge} and over`;
}

/** Whether Pharmacy First covers this person for this condition. */
export function checkEligibility(conditionId: string, age: number, sex?: Sex): EligibilityResult | null {
  const c = PHARMACY_FIRST_CONDITIONS.find((x) => x.id === conditionId);
  if (!c || !Number.isFinite(age) || age < 0) return null;
  if (c.womenOnly && sex !== 'female') return { status: 'not_eligible', reason: 'sex' };
  if (age < c.minAge || (c.maxAge !== undefined && age > c.maxAge)) {
    return { status: 'not_eligible', reason: 'age' };
  }
  return { status: 'eligible', tier: c.tier };
}
