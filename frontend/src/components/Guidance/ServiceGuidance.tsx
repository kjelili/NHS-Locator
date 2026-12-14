import { Phone, Siren, Clock, ExternalLink, Pill, Smile, ArrowRight, HeartPulse, ShieldCheck, Droplet } from 'lucide-react';

/**
 * Short, service-specific guidance shown above search results.
 * Keeps people out of A&E when another service fits, and surfaces
 * Pharmacy First and NHS dental availability.
 */
interface Props {
  services: string[];
  onSearch: (type: string) => void;
  onOpenPharmacyFirst: () => void;
}

const URGENT_TYPES = ['urgent_care', 'walk_in_centre', 'urgent_treatment_centre', 'minor_injuries'];

export default function ServiceGuidance({ services, onSearch, onOpenPharmacyFirst }: Props) {
  if (services.length === 0) return null;
  const has = (t: string) => services.includes(t);
  const showAe = has('a_and_e');
  const showUrgent = services.some((s) => URGENT_TYPES.includes(s));

  return (
    <div className="space-y-3">
      {has('defibrillator') && (
        <section aria-labelledby="aed-guidance" className="rounded-2xl border border-red-200 bg-red-50 p-4 sm:p-5">
          <h2 id="aed-guidance" className="flex items-center gap-2 font-bold text-red-900">
            <HeartPulse className="w-5 h-5" aria-hidden="true" /> Someone collapsed and not breathing normally? Call 999 first
          </h2>
          <p className="mt-1.5 text-sm text-red-900">
            Start CPR straight away. The 999 call handler can tell you where the nearest defibrillator is and give
            you the code if its cabinet is locked. You don't need training to use one: it talks you through each
            step and only gives a shock if one is needed.
          </p>
          <a href="tel:999" className="mt-3 inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-semibold px-4 py-3">
            <Phone className="w-4 h-4" aria-hidden="true" /> Call 999
          </a>
          <p className="mt-3 text-xs text-red-900/80">
            Defibrillator locations below are mapped by OpenStreetMap volunteers and may be incomplete. Some are
            inside buildings that are only open at certain times.
          </p>
        </section>
      )}

      {showAe && (
        <section aria-labelledby="ae-guidance" className="rounded-2xl border border-red-200 bg-red-50 p-4 sm:p-5">
          <h2 id="ae-guidance" className="flex items-center gap-2 font-bold text-red-900">
            <Siren className="w-5 h-5" aria-hidden="true" /> Life-threatening emergency? Call 999 now
          </h2>
          <p className="mt-1.5 text-sm text-red-900">
            Don't wait to look up a hospital if someone has chest pain, struggles to breathe, is bleeding heavily,
            is unconscious or shows signs of a stroke.
          </p>
          <div className="mt-3 flex flex-col sm:flex-row gap-2">
            <a href="tel:999" className="inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-semibold px-4 py-3">
              <Phone className="w-4 h-4" aria-hidden="true" /> Call 999
            </a>
            <button
              onClick={() => onSearch('urgent_care')}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-white border border-red-200 text-red-900 font-semibold px-4 py-3 hover:bg-red-100"
            >
              Not life-threatening? Show urgent treatment centres <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </section>
      )}

      {showUrgent && (
        <section aria-labelledby="utc-guidance" className="rounded-2xl border border-brand/20 bg-brand-mint p-4 sm:p-5">
          <h2 id="utc-guidance" className="flex items-center gap-2 font-bold text-brand-dark">
            <Clock className="w-5 h-5" aria-hidden="true" /> Urgent, but not life-threatening
          </h2>
          <p className="mt-1.5 text-sm text-slate-700">
            Urgent treatment centres, minor injuries units and walk-in centres treat problems like sprains,
            minor burns, cuts and infections, usually with a much shorter wait than A&amp;E. Urgent treatment
            centres are open at least 12 hours a day, every day. Some ask you to contact NHS 111 first so they
            can book you in.
          </p>
          <p className="mt-1.5 text-sm text-slate-700">
            Opening hours vary, and some centres ask you to call NHS 111 first. NHS 111 can tell you which one
            near you is open now, or use the{' '}
            <a className="underline" href="https://www.nhs.uk/nhs-services/urgent-and-emergency-care-services/find-urgent-and-emergency-care-services" target="_blank" rel="noopener noreferrer">NHS urgent care finder</a>.
          </p>
          <div className="mt-3 flex flex-col sm:flex-row gap-2">
            <a href="tel:111" className="inline-flex items-center justify-center gap-2 rounded-xl bg-brand hover:bg-brand-dark text-white font-semibold px-4 py-3">
              <Phone className="w-4 h-4" aria-hidden="true" /> Not sure? Call NHS 111
            </a>
            <a href="https://111.nhs.uk" target="_blank" rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-white border border-brand/20 text-brand-dark font-semibold px-4 py-3 hover:bg-white/70">
              Use 111 online <ExternalLink className="w-4 h-4" aria-hidden="true" />
            </a>
          </div>
        </section>
      )}

      {has('pharmacy') && (
        <section aria-labelledby="pf-guidance" className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 sm:p-5">
          <h2 id="pf-guidance" className="flex items-center gap-2 font-bold text-emerald-900">
            <Pill className="w-5 h-5" aria-hidden="true" /> Pharmacy First: treatment without a GP appointment
          </h2>
          <p className="mt-1.5 text-sm text-emerald-900">
            Pharmacists in England can treat sore throats, earache, sinusitis, UTIs, impetigo, infected bites and
            shingles, and prescribing pharmacies can help with more.
          </p>
          <button
            onClick={onOpenPharmacyFirst}
            className="mt-3 inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-semibold px-4 py-3"
          >
            Check if a pharmacy can treat you <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </section>
      )}

      {has('dental') && (
        <section aria-labelledby="dental-guidance" className="rounded-2xl border border-cyan-200 bg-cyan-50 p-4 sm:p-5">
          <h2 id="dental-guidance" className="flex items-center gap-2 font-bold text-cyan-900">
            <Smile className="w-5 h-5" aria-hidden="true" /> Looking for an NHS dentist?
          </h2>
          <p className="mt-1.5 text-sm text-cyan-900">
            Practices listed here aren't all taking new NHS patients. Showing which ones are, and alerting you when
            one nearby opens up, is coming to MyCareLocator. Until then, the NHS website shows each practice's
            status. For urgent dental pain, call NHS 111.
          </p>
          <div className="mt-3 flex flex-col sm:flex-row gap-2">
            <a href="https://www.nhs.uk/service-search/find-a-dentist" target="_blank" rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-cyan-700 hover:bg-cyan-800 text-white font-semibold px-4 py-3">
              Check NHS availability <ExternalLink className="w-4 h-4" aria-hidden="true" />
            </a>
            <a href="tel:111" className="inline-flex items-center justify-center gap-2 rounded-xl bg-white border border-cyan-200 text-cyan-900 font-semibold px-4 py-3">
              <Phone className="w-4 h-4" aria-hidden="true" /> Urgent dental pain: NHS 111
            </a>
          </div>
        </section>
      )}
      {has('sexual_health') && (
        <section aria-labelledby="sh-guidance" className="rounded-2xl border border-pink-200 bg-pink-50 p-4 sm:p-5">
          <h2 id="sh-guidance" className="flex items-center gap-2 font-bold text-pink-900">
            <ShieldCheck className="w-5 h-5" aria-hidden="true" /> Sexual health services are free and confidential
          </h2>
          <p className="mt-1.5 text-sm text-pink-900">
            Clinics offer STI tests and treatment, contraception and advice, and won't tell your GP without your
            permission. Pharmacies can give emergency contraception, and many areas send free STI test kits by post.
            Our map only shows some clinics, so use the official finder to see them all.
          </p>
          <div className="mt-3 flex flex-col sm:flex-row flex-wrap gap-2">
            <a href="https://www.nhs.uk/service-search/sexual-health/find-a-sexual-health-clinic" target="_blank" rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-pink-700 hover:bg-pink-800 text-white font-semibold px-4 py-3">
              Find a clinic (England) <ExternalLink className="w-4 h-4" aria-hidden="true" />
            </a>
            <a href="tel:03001237123" className="inline-flex items-center justify-center gap-2 rounded-xl bg-white border border-pink-200 text-pink-900 font-semibold px-4 py-3">
              <Phone className="w-4 h-4" aria-hidden="true" /> Sexual health helpline 0300 123 7123
            </a>
          </div>
          <p className="mt-2 text-xs text-pink-900/80">
            Scotland: <a className="underline" href="https://www.nhsinform.scot" target="_blank" rel="noopener noreferrer">NHS inform</a>.
            Wales: <a className="underline" href="https://111.wales.nhs.uk" target="_blank" rel="noopener noreferrer">NHS 111 Wales</a>.
            Northern Ireland: <a className="underline" href="https://www.nidirect.gov.uk" target="_blank" rel="noopener noreferrer">nidirect</a>.
          </p>
        </section>
      )}

      {has('blood_donation') && (
        <section aria-labelledby="blood-guidance" className="rounded-2xl border border-red-200 bg-red-50 p-4 sm:p-5">
          <h2 id="blood-guidance" className="flex items-center gap-2 font-bold text-red-900">
            <Droplet className="w-5 h-5" aria-hidden="true" /> Give blood: book an appointment first
          </h2>
          <p className="mt-1.5 text-sm text-red-900">
            Most donations happen at donor centres and at sessions held in local venues for a day or two. You need
            an appointment, and you can check whether you're able to give blood when you book. The donor centres
            below are permanent ones, so book with your nation's blood service to see sessions near you.
          </p>
          <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
            <a href="https://www.blood.co.uk" target="_blank" rel="noopener noreferrer" className="inline-flex items-center justify-center gap-2 rounded-xl bg-red-700 hover:bg-red-800 text-white font-semibold px-4 py-3">
              England: blood.co.uk <ExternalLink className="w-4 h-4" aria-hidden="true" />
            </a>
            <a href="https://www.scotblood.co.uk" target="_blank" rel="noopener noreferrer" className="inline-flex items-center justify-center gap-2 rounded-xl bg-white border border-red-200 text-red-900 font-semibold px-4 py-3">
              Scotland <ExternalLink className="w-4 h-4" aria-hidden="true" />
            </a>
            <a href="https://www.welsh-blood.org.uk" target="_blank" rel="noopener noreferrer" className="inline-flex items-center justify-center gap-2 rounded-xl bg-white border border-red-200 text-red-900 font-semibold px-4 py-3">
              Wales <ExternalLink className="w-4 h-4" aria-hidden="true" />
            </a>
            <a href="https://www.nibts.hscni.net" target="_blank" rel="noopener noreferrer" className="inline-flex items-center justify-center gap-2 rounded-xl bg-white border border-red-200 text-red-900 font-semibold px-4 py-3">
              Northern Ireland <ExternalLink className="w-4 h-4" aria-hidden="true" />
            </a>
          </div>
        </section>
      )}
    </div>
  );
}
