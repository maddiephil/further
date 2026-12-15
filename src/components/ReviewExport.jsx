import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, FileDown, Printer } from 'lucide-react';
import MedicationBadge from './MedicationBadge.jsx';
import InsuranceProfileFields from './InsuranceProfileFields.jsx';
import { describeSchedule } from '../lib/schedule.js';
import { residenceLabel } from '../lib/residence.js';
import { orderAccessStops, hasBacktrackingStops } from '../lib/stop-order.js';
import { paceBetweenStops } from '../lib/stop-pace.js';
import { groupAccessStops } from '../lib/stop-coordination.js';

const prettyDate = date => {
  if (!date) return 'Date not entered';
  const parts = date.split('-').map(Number);
  return parts.length === 3 ? new Date(parts[0], parts[1] - 1, parts[2]).toLocaleDateString('en-US', {month:'short',day:'numeric',year:'numeric'}) : date;
};

/** Pace is a planning average from scheduled dates and audited trail-mile
 * references; never treat it as a guaranteed arrival or medication pickup. */
export default function ReviewExport({
  trip, medicines, coverage, setCoverage, editingCoverage, setEditingCoverage,
  stops, accessLocations, updateStop, removeStop,
  onEditTrip, onEditMedications, onEditAccess,
  onDownloadCSV, onPrintPDF, exportNotice,
}) {
  // Each medication retains its own checkpoint in state. Shared pickup cards
  // are a presentation grouping only; neither schedule nor safety data merges.
  const groupedStops = groupAccessStops(stops);
  const orderedStops = orderAccessStops(groupedStops, accessLocations);
  const hasReverseRoute = hasBacktrackingStops(groupedStops, accessLocations);
  const pacePlan = paceBetweenStops(trip, groupedStops, accessLocations);
  const paceByStopId = new Map(pacePlan.legs.filter(leg=>leg.toStopId).map(leg=>[leg.toStopId,leg]));
  const plannedPace = Number(trip.milesPerDay) || null;
  const [expandedStopIds, setExpandedStopIds] = useState(() => new Set());
  const toggleStop = (id) => setExpandedStopIds(previous => {
    const next = new Set(previous);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });
  const medDisclosureRef = useRef(null);
  const insuranceDisclosureRef = useRef(null);
  // Print/PDF exports should include collapsed information even when a user
  // left the two optional panels closed in the interactive page.
  useEffect(() => {
    let previouslyOpen = [];
    const beforePrint = () => {
      previouslyOpen = [medDisclosureRef.current, insuranceDisclosureRef.current]
        .filter(Boolean).map(node => ({ node, open: node.open }));
      previouslyOpen.forEach(({ node }) => { node.open = true; });
    };
    const afterPrint = () => previouslyOpen.forEach(({ node, open }) => { node.open = open; });
    window.addEventListener('beforeprint', beforePrint);
    window.addEventListener('afterprint', afterPrint);
    return () => { window.removeEventListener('beforeprint', beforePrint); window.removeEventListener('afterprint', afterPrint); };
  }, []);
  return <section className="review-export" aria-label="Review and export plan">
    <header className="review-export__intro">
      <h1>REVIEW &amp; EXPORT</h1>
      <p>Please review your route and medication access plan before sharing with your doctor.</p>
    </header>
    <div className="review-export__actions">
      <button type="button" className="review-export__outline" disabled={hasReverseRoute} onClick={onDownloadCSV}><FileDown aria-hidden="true" size={21}/> SPREADSHEET / CSV</button>
      <button type="button" className="review-export__primary" disabled={hasReverseRoute} onClick={onPrintPDF}><Printer aria-hidden="true" size={21}/> PRINT / PDF</button>
    </div>
    {hasReverseRoute && <p role="alert" className="review-export__notice">An existing access plan contains a stop that goes backward along the trail. Revisit Your Trip and update your selections before exporting.</p>}
    {exportNotice && <p role="status" className="review-export__notice">Your plan contains sensitive medication details. Review the downloaded file before sharing it.</p>}

    <article className="review-export__card">
      <div className="review-export__card-heading"><h2>Your journey</h2><button type="button" className="further-edit-link" onClick={onEditTrip} aria-label="Edit journey">Edit</button></div>
      <div className="review-export__journey">
        <div className="review-export__journey-row"><span>START</span><div className="review-export__journey-value"><strong>{trip.from || 'Not set'}</strong><time dateTime={trip.startDate || undefined}>{prettyDate(trip.startDate)}</time></div></div>
        <div className="review-export__journey-row"><span>FINISH</span><div className="review-export__journey-value"><strong>{trip.to || 'Not set'}</strong><time dateTime={trip.endDate || undefined}>{prettyDate(trip.endDate)}</time></div></div>
      </div>
      <p className="review-export__metric"><strong>{trip.milesPerDay || '—'}</strong> miles/day planned <span aria-hidden="true">·</span> <strong>{groupedStops.length}</strong> access stops</p>
    </article>

    <article className="review-export__card review-export__access-pace" aria-label="Access Stops and Pace">
      <div className="review-export__card-heading"><h2>Access Stops and Pace</h2><button type="button" className="further-edit-link" onClick={onEditAccess} aria-label="Edit access stops and pace">Edit</button></div>
      <p className="review-export__pace-intro">Your required daily pace is the average miles you need to hike each day to reach a stop on time. {plannedPace ? `Your target is ${plannedPace} miles/day.` : 'Set an estimated daily mileage in Your Trip to compare your pace.'} These estimates exclude rest days, detours, and trail conditions.</p>
      {orderedStops.length ? <div className="review-export__stops">{orderedStops.map((stop,index)=>{
        const place = accessLocations.find(location => location.id === stop.pharmacyId);
        const locationLabel = [place?.city || place?.town || place?.name,
          Number.isFinite(Number(place?.mile)) && place?.mile != null && place?.mile !== '' ? `mile ${place.mile}` : null]
          .filter(Boolean).join(' · ');
        const serviceName = String(place?.name || '')
          .replace(/\s+\d{3,6}\s+(?=[^,]{0,45}(?:St(?:reet)?|Rd|Road|Highway|Hwy|Ave|Avenue|Boulevard|Blvd|Dr|Drive|Ln|Lane|Way)\b)/i, '').trim()
          .replace(/^(?:pharmacy|service) listed\s*[—-]+\s*name not recorded$/i, '');
        const stopMedicines = medicines.filter(m => stop.medicationIds?.includes(m.id));
        const medicationNames = stopMedicines.map(m => m.name).join(', ') || 'Medication not assigned';
        const leg = paceByStopId.get(stop.id);
        const paceLabel = leg ? `${leg.requiredMilesPerDay.toFixed(1)} miles/day needed${leg.fasterThanPlan?' · Above planned pace':''}` : 'Pace not available for this stop';
        const expanded = expandedStopIds.has(stop.id);
        const contentId = `review-export-stop-details-${index}`;
        return <article className="review-export__stop" key={stop.id}>
          <div className="review-export__stop-preview">
            <div className="review-export__stop-badges" aria-label={`Medication: ${medicationNames}`}>
              {stopMedicines.map(m => <MedicationBadge key={m.id} medicine={m} small />)}
            </div>
            <span className="review-export__stop-summary">
              <strong>Stop {index+1} · {locationLabel || 'Access point'}</strong>
              <span>{[serviceName, prettyDate(stop.date)].filter(Boolean).join(' · ')}</span>
              {stop.stopIds.length > 1 && <span className="review-export__shared-note">Shared pickup · {stopMedicines.length} medications</span>}
              <b className={`review-export__stop-pace ${leg?.fasterThanPlan?'is-above-plan':''}`}>{paceLabel}</b>
            </span>
          </div>
          <div id={contentId} className="review-export__stop-content" hidden={!expanded}>
            {leg && <div className="review-export__pace-detail">
              <strong>{leg.from} → {leg.to}</strong>
              <span>{Math.round(leg.miles)} trail miles over {leg.days} calendar {leg.days===1?'day':'days'}</span>
              <span>Average needed: <b className={leg.fasterThanPlan?'is-above-plan':''}>{leg.requiredMilesPerDay.toFixed(1)} miles/day</b>{plannedPace ? ` · Planned: ${plannedPace} miles/day` : ''}</span>
            </div>}
            <p><strong>Medication:</strong> {medicationNames}</p>
            {serviceName && <p><strong>Service:</strong> {serviceName}</p>}
            {(place?.address || place?.street || place?.city || place?.state) && <p><strong>Address:</strong> {[place?.address || place?.street,place?.city,place?.state].filter(Boolean).join(', ')}</p>}
            {stop.sourceStops.some(source => source.needByDate && source.needByDate !== source.date) &&
              <p className="review-export__shared-note">A planned pickup date differs from a medication's scheduled need date. Confirm supply, timing, and feasibility with the pharmacy and clinician.</p>}
            <label>Planned pickup date<input type="date" value={stop.date || ''}
              onChange={event => stop.stopIds.forEach(id => updateStop(id, {date:event.target.value}))}/></label>
            <label>Questions for your pharmacy<input type="text" value={stop.notes || ''} placeholder="Things to confirm before travel"
              onChange={event => stop.stopIds.forEach(id => updateStop(id, {notes:event.target.value}))}/></label>
            {stop.stopIds.length > 1 ? <div className="review-export__shared-management">
              <p className="review-export__shared-note">Remove one medication from this shared pickup without removing the others:</p>
              {stop.sourceStops.map(source => <button key={source.id} type="button" className="review-export__remove-medication"
                onClick={() => removeStop(source.id)}>Remove {medicines.filter(m => source.medicationIds?.includes(m.id)).map(m => m.name).join(', ') || 'selection'}</button>)}
            </div> : <button type="button" className="review-export__remove" onClick={()=>removeStop(stop.id)}>Remove stop</button>}
          </div>
          <button type="button" className="review-export__stop-toggle"
            aria-expanded={expanded} aria-controls={contentId} onClick={() => toggleStop(stop.id)}>
            {expanded ? 'LESS DETAILS' : 'VIEW DETAILS'} <ChevronDown aria-hidden="true" size={21} />
          </button>
        </article>;
      })}</div> : <p>No access stops selected yet.</p>}
      {pacePlan.hasSameDayStops && <p className="review-export__pace-note">Multiple stops share one date. The distance between those same-day stops is not included in these averages.</p>}
      <button type="button" className="review-export__outline review-export__add" onClick={onEditAccess}>EXPLORE ACCESS MAP</button>
    </article>

    <details ref={medDisclosureRef} className="review-export__card review-export__disclosure">
      <summary><h2>MEDICATION</h2></summary>
      <div className="review-export__disclosure-body">
        <button type="button" className="review-export__edit-inline further-edit-link" onClick={onEditMedications} aria-label="Edit medications">Edit</button>
        {medicines.length ? <div className="review-export__med-list">{medicines.map(medicine => <div key={medicine.id} className="review-export__medicine">
          <MedicationBadge medicine={medicine} small/>
          <div><strong>{medicine.name}</strong><p>{medicine.form} · {describeSchedule(medicine)}</p>{medicine.nextRefill && <p>Refill {prettyDate(medicine.nextRefill)}</p>}</div>
        </div>)}</div> : <p>Add a medication to include it in your plan.</p>}
      </div>
    </details>
    <details ref={insuranceDisclosureRef} className="review-export__card review-export__disclosure" open={editingCoverage || undefined}>
      <summary><h2>INSURANCE &amp; HOME STATE</h2></summary>
      <div className="review-export__disclosure-body">
        <button type="button" className="review-export__edit-inline further-edit-link" onClick={()=>setEditingCoverage(value=>!value)} aria-label={editingCoverage ? 'Done editing insurance' : 'Edit insurance'}>{editingCoverage?'Done':'Edit'}</button>
        {editingCoverage ? <InsuranceProfileFields profile={coverage} onChange={setCoverage} idPrefix="review-export-insurance"/> : <dl className="review-export__facts">
          <div><dt>Home state</dt><dd>{residenceLabel(coverage.homeState)}</dd></div>
          <div><dt>Insurance company</dt><dd>{coverage.insuranceProvider || 'Not entered'}</dd></div>
          <div><dt>Plan name</dt><dd>{coverage.insurancePlan || 'Not entered'}</dd></div>
        </dl>}
      </div>
    </details>
  </section>;
}
