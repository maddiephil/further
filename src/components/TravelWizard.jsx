/**
 * Further — guided trip setup
 *
 * One screen per decision, based on the capstone prototype:
 *   0 Choose a trail
 *   1 Select a PCT start and end location
 *   2 Choose dates and hiking pace
 *   3 Pick a medication to plan for
 *   4 Consider access planning for that medication
 *
 * All trip details live in App.jsx. Going back or switching tabs doesn't
 * discard the route/date inputs. This is planning support, not medical advice.
 */
import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft, ArrowRight, Check, ChevronUp,
  Compass, Info,
} from 'lucide-react';
import PCTRouteSelector from './PCTRouteSelector.jsx';
import MedicationBadge from './MedicationBadge.jsx';
import { assessMedicationAccess } from '../lib/access-planning.js';
import { pctTripTiming } from '../lib/trip-duration.js';
import { medicationPlanStatus } from '../lib/medication-plan-status.js';

const TRAILS = [
  {
    name: 'Pacific Crest Trail',
    start: 'Campo, California',
    end: 'Northern terminus, Washington',
    detail: 'Interactive PCT map available',
  },
  {
    name: 'Appalachian Trail',
    start: 'Springer Mountain, Georgia',
    end: 'Mount Katahdin, Maine',
    detail: 'Manual route planning for now',
  },
  {
    name: 'Custom route (manual planning)',
    start: '',
    end: '',
    detail: 'Build an itinerary on your own terms',
  },
];

const TITLES = [
  'Where are you planning to go?',
  'Your Route',
  'What’s your plan?',
  'Your Trip',
  'Medication planning',
];

function WizardField({ label, hint, htmlFor, children }) {
  return (
    <div className="travel-field">
      <label htmlFor={htmlFor}>{label}</label>
      {children}
      {hint && <p className="travel-field-hint">{hint}</p>}
    </div>
  );
}

export default function TravelWizard({
  trip,
  setTrip,
  updateTrip,
  medicines,
  medicationProducts = [],
  stops = [],
  step,
  setStep,
  selectedMedicineId,
  setSelectedMedicineId,
  onBackToMedications,
  onAddMedication,
  onOpenAccessPlanning,
  onEditMedicine,
  onGoHome,
}) {
  const headingRef = useRef(null);
  const [showExistingPlan, setShowExistingPlan] = useState(false);
  const chosenMedicine = medicines.find((med) => med.id === selectedMedicineId);
  const chosenProduct = medicationProducts.find((item) => item.id === chosenMedicine?.formulationId) || null;
  const assessment = chosenMedicine ? assessMedicationAccess(chosenMedicine, trip, chosenProduct) : null;
  const isPCT = trip.trail === 'Pacific Crest Trail';
  const isDateInvalid = Boolean(trip.startDate && trip.endDate && trip.endDate < trip.startDate);
  const tripTiming = pctTripTiming(trip);
  const syncFinishToRoute = () => tripTiming?.suggestedEndDate && updateTrip('endDate',tripTiming.suggestedEndDate);
  const changeStartDate = (date) => setTrip(previous => {
    const timing = pctTripTiming({...previous,startDate:date});
    return {...previous,startDate:date,endDate:previous.endDate || timing?.suggestedEndDate || ''};
  });
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [step]);

  function chooseTrail(trail) {
    const defaults = TRAILS.find((option) => option.name === trail);
    setTrip((current) => {
      if (current.trail === trail) return { ...current, trailConfirmed: true };
      return {
        ...current,
        trail,
        trailConfirmed: true,
        from: defaults?.start ?? '',
        to: defaults?.end ?? '',
        startPoint: null,
        endPoint: null,
      };
    });
  }

  function back() {
    if (step === 0) onBackToMedications();
    else setStep((previous) => previous - 1);
  }

  function next() {
    if (step === 0) setTrip(current => ({ ...current, trailConfirmed: true }));
    if (step === 1 && (!trip.from.trim() || !trip.to.trim())) return;
    if (step === 2 && (!trip.startDate || !trip.endDate || isDateInvalid)) return;
    setStep((previous) => Math.min(4, previous + 1));
  }

  function selectMedication(id) {
    setSelectedMedicineId(id);
    setShowExistingPlan(false);
    onOpenAccessPlanning();
  }

  function saveMedicinePlanNote(text) {
    setTrip((current) => ({
      ...current,
      medicationPlanningNotes: {
        ...(current.medicationPlanningNotes || {}),
        [chosenMedicine.id]: text,
      },
    }));
  }

  const savedPlanNote = chosenMedicine
    ? trip.medicationPlanningNotes?.[chosenMedicine.id] || ''
    : '';

  return (
    <div className={`travel-wizard travel-wizard--step-${step}`}>
      <div className="travel-wizard-topbar">
        <button type="button" className="travel-home-logo further-logo-button"
          aria-label="Further — go to home" title="Go to home" onClick={onGoHome}>
          <img src="/further_type_logo_orange.svg" alt="" />
        </button>
        {step > 0 && <button className="travel-back" type="button" onClick={back}
          aria-label="Previous trip step">
          <span>BACK</span>
        </button>}
      </div>

      <div className="travel-progress-rail" aria-hidden="true">
        <span style={{ width: `${Math.min(100, ((step + 1) / 4) * 100)}%` }} />
      </div>

      <h1 className="travel-title" ref={headingRef} tabIndex={-1}>
        {step === 4 && chosenMedicine ? `${chosenMedicine.name} planning` : TITLES[step]}
      </h1>

      {/* 1 — Choose a trail */}
      {step === 0 && (
        <div className="travel-page travel-page--trail">
          <div className="travel-trail-choices" role="group" aria-label="Choose a trail">
            {TRAILS.map((option) => (
              <button
                key={option.name}
                className={`travel-trail-choice ${trip.trail === option.name ? 'is-selected' : ''}`}
                type="button"
                aria-pressed={trip.trail === option.name}
                disabled={option.name !== 'Pacific Crest Trail'}
                onClick={() => chooseTrail(option.name)}
              >
                <span>
                  <strong>{option.name === 'Custom route (manual planning)' ? 'Custom route…' : option.name}</strong>
                  {option.name === 'Pacific Crest Trail' && <small>{option.detail}</small>}
                </span>
                {trip.trail === option.name && <Check size={19} />}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 2 — Edit the route and add optional pins */}
      {step === 1 && (
        <div className="travel-page travel-page--route">
          {isPCT ? <PCTRouteSelector trip={trip} setTrip={setTrip} /> :
            <div className="travel-map-unavailable"><Compass size={30}/><strong>Map coming later</strong>
              <p>The interactive trail selector currently covers the Pacific Crest Trail. You can enter a custom route below.</p>
            </div>}

          {!isPCT && <div className="travel-route-fields">
            <WizardField label="Start" htmlFor="trip-start-location">
              <input id="trip-start-location" value={trip.from} placeholder="Starting location"
                onChange={(e) => updateTrip('from', e.target.value)} />
            </WizardField>
            <WizardField label="End" htmlFor="trip-end-location">
              <input id="trip-end-location" value={trip.to} placeholder="Destination"
                onChange={(e) => updateTrip('to', e.target.value)} />
            </WizardField>
          </div>}
        </div>
      )}

      {/* 3 — Dates and pace */}
      {step === 2 && (
        <div className="travel-page travel-page--timing">
          <WizardField label="When are you starting?" htmlFor="trip-start-date">
            <input id="trip-start-date" type="date" required value={trip.startDate}
              onChange={(e) => changeStartDate(e.target.value)} />
          </WizardField>
          <WizardField label="When do you plan to finish?" htmlFor="trip-end-date">
            <input id="trip-end-date" type="date" required value={trip.endDate}
              min={trip.startDate || undefined} onChange={(e) => updateTrip('endDate', e.target.value)} />
          </WizardField>
          {isDateInvalid && <p className="travel-validation" role="alert">Your finish date can't be before the start date.</p>}
          <div className="travel-pace-field">
            <label htmlFor="travel-pace">Estimated mileage per day?</label>
            <strong>{trip.milesPerDay} miles/day</strong>
            <input id="travel-pace" type="range" min="5" max="30" step="1"
              value={trip.milesPerDay}
              style={{ '--pace-progress': `${Math.max(0, Math.min(100, ((Number(trip.milesPerDay) || 5) - 5) / 25 * 100))}%` }}
              onChange={(e) => updateTrip('milesPerDay', Number(e.target.value))} />
          </div>
          {tripTiming?.mismatch && !isDateInvalid && (
            <div className="travel-duration-warning" role="status">
              <strong>CHECK YOUR DATES</strong>
              <p>At your pace, the hike takes about {tripTiming.hikingDays} hiking days. Your dates allow {tripTiming.calendarDays} days, including any breaks. Medication stops use your selected dates.</p>
              <button type="button" className="travel-secondary-button" onClick={syncFinishToRoute}>MATCH DATES TO HIKING PACE</button>
            </div>
          )}
        </div>
      )}

      {/* 4 — Select a medication to work on */}
      {step === 3 && (
        <div className="travel-page travel-page--medications">
          <section className="travel-trip-overview" aria-label="Trip overview">
            <div className="travel-trip-overview__top">
              <strong>{trip.trail}</strong>
              <button type="button" className="further-edit-link" onClick={() => setStep(1)} aria-label="Edit trip route">Edit</button>
            </div>
            <p>{trip.from} → {trip.to}</p>
            <p>{trip.startDate || 'Start date needed'} – {trip.endDate || 'End date needed'}</p>
            <p>{trip.milesPerDay} miles/day</p>
          </section>
          <div className="travel-medication-list">
            {medicines.length ? medicines.map((medicine) => {
              const product = medicationProducts.find(item => item.id === medicine.formulationId) || null;
              const status = medicationPlanStatus(medicine, trip, product, stops);
              return <div className={`travel-medication-item ${status.complete ? 'is-planned' : 'needs-planning'}`} key={medicine.id}>
                {!status.complete && <span className="travel-medication-status">ROUTE PLANNING NEEDED</span>}
                <button type="button" className="travel-medication-row"
                  onClick={() => selectMedication(medicine.id)}
                  aria-label={`${medicine.name} access — ${status.complete ? 'route planned' : 'route planning needed'}`}>
                  <span><strong>{medicine.name} Access</strong>
                    {status.complete && <small>Route planned</small>}
                  </span>
                  <MedicationBadge medicine={medicine} small />
                </button>
              </div>;
            }) : (
              <div className="travel-empty-medication">
                <div className="travel-empty-medication__heading">
                  <Info size={23} aria-hidden="true" />
                  <strong>No medications in your kit yet</strong>
                </div>
                <p>Add medications before planning how to access them on the trail.</p>
                <button type="button" className="travel-secondary-button" onClick={onAddMedication}>Add medications</button>
              </div>
            )}
          </div>
          
        </div>
      )}

      {/* One medication-specific planning page, then directly into the map. */}
      {step === 4 && (
        <div className="travel-page travel-page--medicine-plan">
          {chosenMedicine ? (
            <>
              <div className="travel-plan-hero">
                <MedicationBadge medicine={chosenMedicine} large />
                <strong>{chosenMedicine.name}</strong>
              </div>
              {tripTiming?.mismatch && (
                <div className="travel-duration-warning" role="status">
                  <strong>CHECK YOUR DATES</strong>
                  <p>Your dates allow {tripTiming.calendarDays} days; your estimated hike takes {tripTiming.hikingDays}. Stops follow your chosen dates.</p>
                  <button type="button" className="travel-secondary-button" onClick={syncFinishToRoute}>MATCH DATES TO HIKING PACE</button>
                </div>
              )}
              <p className="travel-medicine-lead">
                {assessment?.perDoseAccess
                  ? 'Enbrel is normally refrigerated at 36–46°F (2–8°C), so plan reliable temperature-controlled access for each scheduled injection on your hike.'
                  : 'Check the storage requirements for this formulation and plan safe access to each scheduled dose throughout your hike.'}
              </p>
              <div className="travel-access-cards">
                <section className="travel-access-card travel-access-card--main">
                  <div className="travel-plan-med-row"><div><strong>{chosenMedicine.name}</strong><span>{[chosenMedicine.medicationForm, chosenMedicine.specificForm].filter(Boolean).join(' · ') || chosenMedicine.form}</span></div></div>
                  <details className="travel-plan-why"><summary>Why pharmacy access?</summary><p>On an extended hike, temperature-sensitive medication may need coordinated access near each dose date; dispensing, refrigeration, and pharmacy eligibility must be confirmed separately.</p></details>
                  <p className="travel-access-count">{assessment?.supplyCalculated ? `${assessment.checkpoints.length} scheduled medication access ${assessment.checkpoints.length === 1 ? 'date' : 'dates'}` : 'Complete the medication schedule to estimate access needs.'}</p>
                  <details className="travel-plan-inline-details"><summary>Edit supply &amp; formulation</summary><button type="button" className="travel-secondary-button" onClick={() => onEditMedicine(chosenMedicine)}>EDIT MEDICATION</button></details>
                  <button type="button" className="travel-secondary-button travel-plan-primary" onClick={onOpenAccessPlanning}>
                    PLAN ACCESS
                  </button>
                </section>
                <section className="travel-access-card">
                  <h2>{assessment?.perDoseAccess ? 'ALREADY HAVE A DOSE-ACCESS PLAN?' : 'ALREADY HAVE A PLAN FOR CARRYING YOUR MEDICATION?'}</h2>
                  <button type="button" className="travel-secondary-button"
                    aria-expanded={showExistingPlan} onClick={() => setShowExistingPlan((value) => !value)}>
                    {showExistingPlan ? 'CLOSE' : 'EXPLORE'}
                  </button>
                  {showExistingPlan && (
                    <div className="travel-plan-notes">
                      <WizardField label="Your existing plan (optional)" htmlFor="existing-travel-plan">
                        <textarea id="existing-travel-plan" rows={3} value={savedPlanNote}
                          placeholder="Questions for your pharmacist or care team"
                          onChange={(e) => saveMedicinePlanNote(e.target.value)} />
                      </WizardField>
                      <button type="button" className="travel-secondary-button" onClick={onOpenAccessPlanning}>
                        PLAN ACCESS
                      </button>
                    </div>
                  )}
                </section>
              </div>
            </>
          ) : (
            <div className="travel-empty-medication">
              <p>Choose a medication to start planning.</p>
              <button className="travel-secondary-button" onClick={() => setStep(3)}>CHOOSE MEDICATION</button>
            </div>
          )}
        </div>
      )}

      {/* Only steps 1–3 have conventional Next buttons. The medication
          steps use direct choices, matching the user's original prototype. */}
      {step < 3 && (
        <div className="travel-bottom-actions">
          {step > 0 && <button type="button" className="travel-secondary-button travel-bottom-back" onClick={back}>BACK</button>}
          <button type="button" className="travel-next" onClick={next}
            disabled={(step === 1 && (!trip.from.trim() || !trip.to.trim())) || (step === 2 && (!trip.startDate || !trip.endDate || isDateInvalid))}>
            NEXT
          </button>
        </div>
      )}

    </div>
  );
}
