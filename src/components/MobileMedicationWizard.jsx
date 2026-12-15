import { useEffect } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ShieldCheck,
} from 'lucide-react';
import '../styles/badge-page-consistency.css';
import SvgBadgePicker from './SvgBadgePicker.jsx';
import MedicationAutocomplete from './MedicationAutocomplete.jsx';
import MedicationSchedule from './MedicationSchedule.jsx';
import InsuranceProfileFields from './InsuranceProfileFields.jsx';
import MedicationFormulationSelect from './MedicationFormulationSelect.jsx';
import { matchingProducts } from '../lib/medications.js';
import { scheduleIsComplete } from '../lib/schedule.js';

/**
 * A mobile-only, one-question-at-a-time medication form.
 *
 * The values are stored by App.jsx, not in this component, so editing
 * a medication on mobile and desktop uses the same underlying data.
 * Every step can be revisited without losing the answers.
 */
const SCREENS = [
  { label: 'Name', title: 'Add medication', prompt: 'What medication do you take?' },
  { label: 'Schedule', title: 'Schedule', prompt: 'When do you take this?' },
  { label: 'Refills', title: 'Refill details', prompt: 'When is your next scheduled refill?' },
  { label: 'Insurance', title: 'Insurance & home state', prompt: 'Save your home state and insurance plan.' },
  { label: 'Badge', title: 'Design your badge', prompt: 'Choose a symbol and color for your medication.' },
];

const TYPES = ['Injectable', 'Capsule', 'Tablet', 'Oral liquid', 'Other oral', 'Topical', 'Inhaled', 'Other'];

function TextField({ id, label, hint, ...inputProps }) {
  return (
    <div className="mobile-field">
      <label htmlFor={id}>{label}</label>
      <input id={id} {...inputProps} />
      {hint && <p className="mobile-field-hint">{hint}</p>}
    </div>
  );
}

export default function MobileMedicationWizard({
  form,
  setForm,
  step,
  setStep,
  onSave,
  onExit,
  editing,
  colors,
  medicationCatalog = [],
  medicationProducts = [],
  coverage,
  setCoverage,
}) {
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [step]);
  const currentScreen = SCREENS[step];
  const firstStep = step === 0;
  const lastStep = step === SCREENS.length - 1;
  const matchedName = medicationCatalog.find((entry) => entry.name.toLowerCase() === form.name.trim().toLowerCase());
  const matchedCatalogId = form.catalogId || matchedName?.catalogId || '';
  const hasFormulations = matchingProducts(medicationCatalog, medicationProducts, matchedCatalogId).length > 0;
  const canContinue = firstStep ? (form.name.trim().length > 0 && (!hasFormulations || Boolean(form.formulationId || form.formulationUnconfirmed)))
    : step === 1 ? scheduleIsComplete(form)
    : step === 3 ? Boolean(coverage?.homeState && coverage?.insuranceProvider?.trim() && coverage?.insurancePlan?.trim()) : true;

  const setValue = (field, value) => {
    setForm((previous) => ({ ...previous, [field]: value }));
  };

  const editSection = (target) => {
    setStep(target);
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'auto' });
  };

  function goBack() {
    if (firstStep) onExit?.();
    else setStep((previous) => previous - 1);
  }

  function handleSubmit(event) {
    event.preventDefault();
    if (!canContinue) return;
    if (lastStep) {
      onSave(event);
    } else {
      setStep((previous) => previous + 1);
    }
  }

  return (
    <section className={`mobile-med-wizard ${step === 4 ? 'mobile-med-wizard--badge' : ''}`} aria-label="Medication setup">
      <form onSubmit={handleSubmit}>
        <header className="wizard-header">
          <div
            className="wizard-progress"
            role="progressbar"
            aria-label="Medication setup progress"
            aria-valuemin={1}
            aria-valuemax={SCREENS.length}
            aria-valuenow={step + 1}
          >
            <span style={{ width: `${((step + 1) / SCREENS.length) * 100}%` }} />
          </div>
          <h2 id="wizard-title">
            {editing && firstStep ? 'Edit medication' : step === 3
              ? <>Insurance &amp;{' '}<span className="wizard-title-next-line">home state</span></>
              : currentScreen.title}
          </h2>
          {currentScreen.prompt && <p>{currentScreen.prompt}</p>}
        </header>

        <div className="wizard-panel" aria-labelledby="wizard-title">
          {step === 0 && (
            <div className="wizard-name-formulation">
              <MedicationAutocomplete
              value={form.name}
              selectedId={form.catalogId}
              catalog={medicationCatalog}
              onChange={(name) => setForm((previous) => ({ ...previous, name, catalogId: '', genericName: '', formulationId: '', formulationUnconfirmed: false, medicationRoute: '', medicationForm: '', specificForm: '', productBrandName: '' }))}
              onSelect={(entry) => setForm((previous) => ({ ...previous, name: entry.name, catalogId: entry.catalogId, genericName: entry.genericName, formulationId: '', formulationUnconfirmed: false, medicationRoute: '', medicationForm: '', specificForm: '', productBrandName: '' }))}
              showHint={false}
            />
              {hasFormulations && (
                <>
                  <MedicationFormulationSelect
                    form={form} setForm={setForm}
                    catalog={medicationCatalog} products={medicationProducts}
                    nameIdOverride={matchedCatalogId}
                    idPrefix="mobile-med-formulation" compact
                  />
                  <label className="med-formulation-skip">
                    <input type="checkbox"
                      checked={Boolean(form.formulationUnconfirmed)}
                      onChange={(event) => setForm((previous) => ({
                        ...previous,
                        formulationUnconfirmed: event.target.checked,
                        form: event.target.checked ? 'Other' : previous.form,
                        formulationId: event.target.checked ? '' : previous.formulationId,
                        medicationRoute: event.target.checked ? '' : previous.medicationRoute,
                        medicationForm: event.target.checked ? '' : previous.medicationForm,
                        specificForm: event.target.checked ? '' : previous.specificForm,
                      }))}
                    />
                    <span>My exact formulation isn't listed</span>
                  </label>
                </>
              )}
              {(!hasFormulations || form.formulationUnconfirmed) && (
                <details className="wizard-fallback-type" open={!form.form}>
                  <summary>My medication type isn't listed</summary>
                  <div className="wizard-fallback-type__grid" role="group" aria-label="How do you take your medication?">
                    {TYPES.map(type => <button key={type} type="button"
                      className={`wizard-choice ${form.form === type ? 'is-selected' : ''}`}
                      onClick={() => setValue('form', type)} aria-pressed={form.form === type}>
                      {type}{form.form === type && <Check size={17} aria-hidden="true" />}
                    </button>)}
                  </div>
                </details>
              )}
            </div>
          )}

          {step === 1 && (
            <div className="wizard-fields">
              <MedicationSchedule form={form} setForm={setForm} />
            </div>
          )}

          {step === 2 && (
            <div className="wizard-fields">
              <TextField id="mobile-doses-per-fill" type="number" inputMode="numeric"
                min="1" step="1" label="Doses per fill"
                placeholder="e.g. 1, 2, or 4" value={form.dosesPerFill ?? ''}
                onChange={(e) => setValue('dosesPerFill', e.target.value)} />
              <TextField id="mobile-doses-start" type="number" inputMode="numeric"
                min="0" step="1" label="Doses at departure"
                placeholder="e.g. 4" value={form.dosesOnHandAtStart ?? ''}
                onChange={(e) => setValue('dosesOnHandAtStart', e.target.value)} />
              <TextField id="mobile-doses-per-day" type="number" inputMode="numeric"
                min="1" step="1" label="Doses on scheduled day"
                placeholder="e.g. 1" value={form.dosesPerScheduledDay ?? ''}
                onChange={(e) => setValue('dosesPerScheduledDay', e.target.value)} />
              <details className="dose-supply-advanced"><summary>Optional refill timing details</summary>
              <TextField
                id="mobile-med-refill-date"
                type="date"
                label="Next scheduled refill date"
                value={form.nextRefill}
                onChange={(event) => setValue('nextRefill', event.target.value)}
              />
              <TextField
                id="mobile-med-refill-frequency"
                type="number"
                inputMode="numeric"
                min="1"
                max="365"
                label="Approximate days between refills"
                value={form.refillEveryDays}
                onChange={(event) => setValue('refillEveryDays', event.target.value)}
              />
              </details>
            </div>
          )}

          {step === 3 && (
            <div className="wizard-fields">
              <InsuranceProfileFields
                profile={coverage}
                onChange={setCoverage}
                idPrefix="mobile-insurance"
                compact
              />
            </div>
          )}

          {step === 4 && (
            <div className="wizard-badge-builder">
              <SvgBadgePicker
                medicine={{ ...form, name: form.name || 'Medication' }}
                setValue={setValue}
                colors={colors}
              />
            </div>
          )}
        </div>

        <footer className="wizard-actions">
          {!firstStep && <button type="button" className="wizard-back" onClick={goBack}>
            BACK
          </button>}
          <button type="submit" className="wizard-next" data-submit={lastStep ? "true" : "false"} disabled={!canContinue}>
            {lastStep ? (editing ? 'SAVE CHANGES' : 'ADD MEDICATION') : 'NEXT'}
          </button>
        </footer>
      </form>
    </section>
  );
}
