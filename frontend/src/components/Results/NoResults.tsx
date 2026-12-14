import { SearchX, Phone, ExternalLink, ArrowRight } from 'lucide-react';
import type { LastSearch } from '../../hooks/useSearch';

/** Plural phrase for what was searched for, e.g. "walk-in or urgent treatment centres". */
const PHRASES: Record<string, string> = {
  urgent_care: 'walk-in or urgent treatment centres',
  walk_in_centre: 'walk-in or urgent treatment centres',
  urgent_treatment_centre: 'urgent treatment centres',
  minor_injuries: 'minor injuries units',
  a_and_e: 'A&E departments',
  pharmacy: 'pharmacies',
  gp_surgery: 'GP surgeries',
  dental: 'dentists',
  optician: 'opticians',
  hospital: 'hospitals',
  mental_health: 'mental health services',
  sexual_health: 'sexual health clinics',
  blood_donation: 'blood donor centres',
  defibrillator: 'defibrillators',
  care_home: 'care homes',
};
const URGENT = new Set(['urgent_care', 'walk_in_centre', 'urgent_treatment_centre', 'minor_injuries', 'a_and_e']);

export function searchPhrase(types: string[]): string {
  const phrases = [...new Set(types.map((t) => PHRASES[t] ?? t.replace(/_/g, ' ')))];
  if (phrases.length <= 1) return phrases[0] ?? 'services';
  return `${phrases.slice(0, -1).join(', ')} or ${phrases[phrases.length - 1]}`;
}

interface Props {
  search: LastSearch;
  onWiden: (radiusKm: number) => void;
}

/** Shown when a search finished and found nothing, even after widening. */
export default function NoResults({ search, onWiden }: Props) {
  const urgent = search.types.some((t) => URGENT.has(t));
  const what = searchPhrase(search.types);
  return (
    <section role="status" aria-live="polite" className="max-w-xl mx-auto px-4 py-10 text-center">
      <div className="w-16 h-16 rounded-full bg-slate-100 flex items-center justify-center mx-auto mb-4">
        <SearchX className="w-8 h-8 text-slate-500" aria-hidden="true" />
      </div>
      <h2 className="text-xl font-bold text-slate-800">No {what} found within {search.radiusKm} km</h2>
      <p className="mt-2 text-slate-600">
        We checked up to {search.radiusKm} km from your location. Our listings come from public map and NHS data,
        which can miss some services.
      </p>
      <div className="mt-5 flex flex-col sm:flex-row gap-2 justify-center">
        {search.radiusKm < 100 && (
          <button
            onClick={() => onWiden(100)}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand hover:bg-brand-dark text-white font-semibold px-4 py-3"
          >
            Search within 100 km <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
        {urgent && (
          <a href="tel:111" className="inline-flex items-center justify-center gap-2 rounded-xl bg-white border border-brand/30 text-brand-dark font-semibold px-4 py-3">
            <Phone className="w-4 h-4" aria-hidden="true" /> Call NHS 111
          </a>
        )}
      </div>
      {urgent && (
        <p className="mt-4 text-sm text-slate-600">
          NHS 111 can tell you which urgent care service near you is open now, or use the{' '}
          <a className="text-brand underline inline-flex items-center gap-1" target="_blank" rel="noopener noreferrer"
            href="https://www.nhs.uk/nhs-services/urgent-and-emergency-care-services/find-urgent-and-emergency-care-services">
            NHS urgent care finder <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </a>
          . In a life-threatening emergency, call <a className="font-semibold underline" href="tel:999">999</a>.
        </p>
      )}
    </section>
  );
}
