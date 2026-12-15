import React from 'react';
import PCTGuidedMap from './PCTGuidedMap.jsx';
import '../styles/access-wizard.css';

/**
 * One screen from medication planning directly to the actual route map.
 * The trip wizard already gathered the medication and coverage data.
 * Do not put a second overview or insurance step in front of the map.
 */
export default function AccessPlanningWizard({
  trip, medicines, products, stops, coverage, onChooseCheckpointStop,
  onReview, onBack, setTrip, initialMedicineId = '',
}) {
  const activeMed = medicines.find(m => m.id === initialMedicineId) || medicines[0];
  const product = products.find(p => p.id === activeMed?.formulationId) || null;

  return (
    <section className="access-map-direct" aria-label="Medication access map">
      {trip.trail === 'Pacific Crest Trail' ? (
        <PCTGuidedMap
          key={`${activeMed?.id || 'none'}-${trip.startTownId || trip.from}-${trip.endTownId || trip.to}`}
          initialPage="map"
          trip={trip}
          setTrip={setTrip}
          medicine={activeMed}
          medicines={medicines}
          product={product}
          stops={stops}
          coverage={coverage}
          onChoose={onChooseCheckpointStop}
          onBack={onBack}
          onReviewPlan={onReview}
        />
      ) : (
        <div className="guided-card">
          <h2>Interactive map for the PCT</h2>
          <p>The current access-location audit covers the Pacific Crest Trail.</p>
          <button type="button" className="guided-outline" onClick={onBack}>BACK</button>
        </div>
      )}
    </section>
  );
}
