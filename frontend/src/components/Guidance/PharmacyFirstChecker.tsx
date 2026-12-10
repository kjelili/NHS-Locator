import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Pill, CheckCircle2, AlertCircle, Phone, ExternalLink } from 'lucide-react';
import {
  PHARMACY_FIRST_CONDITIONS, PHARMACY_FIRST_SOURCE, PHARMACY_FIRST_CHECKED,
  ageRangeText, checkEligibility, type Sex,
} from '../../data/pharmacyFirst';

interface Props {
  open: boolean;
  onClose: () => void;
  /** Runs a pharmacy search near the user */
  onFindPharmacies: () => void;
}

export default function PharmacyFirstChecker({ open, onClose, onFindPharmacies }: Props) {
  const [conditionId, setConditionId] = useState('');
  const [age, setAge] = useState('');
  const [sex, setSex] = useState<Sex | ''>('');
  const [submitted, setSubmitted] = useState(false);

  const condition = PHARMACY_FIRST_CONDITIONS.find((c) => c.id === conditionId);
  const ageNum = age.trim() === '' ? NaN : Number(age);
  const needsSex = Boolean(condition?.womenOnly);
  const formError =
    !conditionId ? 'Choose a condition.'
    : !Number.isFinite(ageNum) || ageNum < 0 || ageNum > 120 ? 'Enter an age between 0 and 120.'
    : needsSex && !sex ? 'Choose female or male.'
    : null;
  const result = submitted && !formError ? checkEligibility(conditionId, ageNum, sex || undefined) : null;

  const reset = () => setSubmitted(false);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 p-0 sm:p-4"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            role="dialog" aria-modal="true" aria-labelledby="pf-title"
            className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl p-5 sm:p-6"
            initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="w-10 h-10 rounded-xl bg-brand/10 text-brand flex items-center justify-center">
                  <Pill className="w-5 h-5" aria-hidden="true" />
                </span>
                <div>
                  <h2 id="pf-title" className="text-lg font-bold text-brand-dark">Can a pharmacy treat this?</h2>
                  <p className="text-sm text-slate-600">NHS Pharmacy First, England</p>
                </div>
              </div>
              <button onClick={onClose} aria-label="Close" className="p-2 rounded-lg hover:bg-slate-100">
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>

            <form
              className="mt-5 space-y-4"
              onSubmit={(e) => { e.preventDefault(); setSubmitted(true); }}
              noValidate
            >
              <div>
                <label htmlFor="pf-condition" className="block text-sm font-semibold text-slate-800">Condition</label>
                <select
                  id="pf-condition"
                  value={conditionId}
                  onChange={(e) => { setConditionId(e.target.value); reset(); }}
                  className="mt-1.5 w-full rounded-xl border-2 border-slate-200 px-3 py-3 focus:border-brand focus:outline-none"
                >
                  <option value="">Choose a condition…</option>
                  <optgroup label="Most pharmacies">
                    {PHARMACY_FIRST_CONDITIONS.filter((c) => c.tier === 'most').map((c) => (
                      <option key={c.id} value={c.id}>{c.label}{c.hint ? ` (${c.hint})` : ''}</option>
                    ))}
                  </optgroup>
                  <optgroup label="Prescribing pharmacies only">
                    {PHARMACY_FIRST_CONDITIONS.filter((c) => c.tier === 'prescribing').map((c) => (
                      <option key={c.id} value={c.id}>{c.label}{c.hint ? ` (${c.hint})` : ''}</option>
                    ))}
                  </optgroup>
                </select>
                {condition && <p className="mt-1 text-xs text-slate-500">Covered: {ageRangeText(condition)}</p>}
              </div>

              <div className="flex gap-3">
                <div className="flex-1">
                  <label htmlFor="pf-age" className="block text-sm font-semibold text-slate-800">Age of the patient</label>
                  <input
                    id="pf-age" type="number" inputMode="numeric" min={0} max={120}
                    value={age}
                    onChange={(e) => { setAge(e.target.value); reset(); }}
                    className="mt-1.5 w-full rounded-xl border-2 border-slate-200 px-3 py-3 focus:border-brand focus:outline-none"
                  />
                </div>
                {needsSex && (
                  <fieldset className="flex-1">
                    <legend className="block text-sm font-semibold text-slate-800">Sex</legend>
                    <div className="mt-1.5 flex gap-2">
                      {(['female', 'male'] as Sex[]).map((s) => (
                        <button
                          key={s} type="button" aria-pressed={sex === s}
                          onClick={() => { setSex(s); reset(); }}
                          className={`flex-1 rounded-xl border-2 py-3 text-sm font-medium capitalize ${
                            sex === s ? 'border-brand bg-brand/10 text-brand-dark' : 'border-slate-200 text-slate-700'
                          }`}
                        >{s}</button>
                      ))}
                    </div>
                  </fieldset>
                )}
              </div>

              {submitted && formError && <p role="alert" className="text-sm font-medium text-red-600">{formError}</p>}

              <button
                type="submit"
                className="w-full rounded-2xl bg-brand hover:bg-brand-dark text-white font-semibold py-3.5 transition-colors"
              >
                Check
              </button>
            </form>

            {result && condition && (
              <div className="mt-5" aria-live="polite">
                {result.status === 'eligible' ? (
                  <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
                    <p className="flex items-center gap-2 font-semibold text-emerald-900">
                      <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                      {result.tier === 'most'
                        ? 'Yes, most pharmacies can help with this'
                        : 'Yes, at a prescribing pharmacy'}
                    </p>
                    <p className="mt-2 text-sm text-emerald-900">
                      {result.tier === 'most'
                        ? 'A pharmacist can assess you and, if needed, give NHS treatment without a GP appointment. You can just walk in, but phoning first saves a wasted trip.'
                        : 'Only pharmacies with a prescribing pharmacist offer this. Phone before you go to check they can help today.'}
                    </p>
                    <button
                      onClick={() => { onClose(); onFindPharmacies(); }}
                      className="mt-3 w-full rounded-xl bg-brand hover:bg-brand-dark text-white font-semibold py-3 transition-colors"
                    >
                      Find pharmacies near me
                    </button>
                  </div>
                ) : (
                  <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
                    <p className="flex items-center gap-2 font-semibold text-amber-900">
                      <AlertCircle className="w-5 h-5" aria-hidden="true" />
                      Not covered by Pharmacy First
                    </p>
                    <p className="mt-2 text-sm text-amber-900">
                      Pharmacy First covers {condition.label.toLowerCase()} for {ageRangeText(condition).toLowerCase()}.
                      A pharmacist can still give advice, but you may need your GP or NHS 111 for treatment.
                    </p>
                  </div>
                )}
              </div>
            )}

            <div className="mt-5 rounded-2xl bg-slate-50 p-4 text-sm text-slate-700">
              <p className="font-semibold text-slate-800">Get help now if symptoms are severe or getting worse</p>
              <div className="mt-2 flex gap-2">
                <a href="tel:111" className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-white border border-slate-200 py-2.5 font-semibold text-brand-dark">
                  <Phone className="w-4 h-4" aria-hidden="true" /> NHS 111
                </a>
                <a href="tel:999" className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-red-600 py-2.5 font-semibold text-white">
                  <Phone className="w-4 h-4" aria-hidden="true" /> 999 emergency
                </a>
              </div>
            </div>

            <p className="mt-4 text-xs text-slate-500">
              Pharmacy First is an NHS England service. Scotland, Wales and Northern Ireland run their own pharmacy
              schemes, so ask your pharmacist. This is guidance, not a diagnosis. Rules checked {PHARMACY_FIRST_CHECKED};{' '}
              <a href={PHARMACY_FIRST_SOURCE} target="_blank" rel="noopener noreferrer" className="underline inline-flex items-center gap-0.5">
                NHS source <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </a>.
            </p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
