/**
 * PCT pharmacy / mail pickup planning UI.
 * Priorities and listings are taken from the user's research audit.
 * Mapbox locations are optional, approximate town centers; the uploaded CSV
 * contains trail-mile values but no verified business GPS coordinates.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, CalendarDays, Check, ChevronLeft, ChevronRight, Info, MapPin, Search } from 'lucide-react';
import TrailMap from './TrailMap.jsx';
import { assessMedicationAccess } from '../lib/access-planning.js';

import { ACCESS_TYPES, approximatePCTMile, nearbyPCTAccess, makePCTCandidate } from '../lib/pct-access.js';
import '../styles/pct-access.css';

const readable = (value) => {
  if (!value) return 'Date not provided';
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};

/** A need-by date is generated ONLY when supply details support it. */
export function planningWindows(medicines, trip, medicationProducts) {
  const windows = [];
  for (const med of medicines) {
    const product = medicationProducts.find((item) => item.id === med.formulationId) || null;
    const assessment = assessMedicationAccess(med, trip, product);
    if (!assessment.supplyCalculated) continue;
    assessment.checkpoints.forEach((date, i) => windows.push({
      id: `supply-${med.id}-${date}-${i}`, date, medId: med.id, medName: med.name,
      kind: 'pickup', label: `${readable(date)} · ${med.name} · pickup need-by`,
    }));
  }
  return windows.sort((a, b) => a.date.localeCompare(b.date));
}

function accessText(place) {
  return ACCESS_TYPES[place.primaryType]?.label || 'Unclassified';
}

export default function PCTAccessPlanner({
  audit, trip, medicines, medicationProducts, plannedIds, selectedId, onSelect, compact = false, medicineFilterId = null,
  onToggleStop, onCoordinates, mappedCoordinates, onReviewPlan,
}) {
  const token = import.meta.env.VITE_MAPBOX_PUBLIC_TOKEN?.trim();
  const hasMapbox = Boolean(token?.startsWith('pk.'));
  const [search, setSearch] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [focusDate, setFocusDate] = useState('');
  const [selectedWindowId, setSelectedWindowId] = useState('');
  const [slideIndex, setSlideIndex] = useState(0);
  const [geocodeError, setGeocodeError] = useState('');
  const attemptedRef = useRef(new Set());
  const windows = useMemo(() => planningWindows(
    medicineFilterId ? medicines.filter((medicine) => medicine.id === medicineFilterId) : medicines,
    trip, medicationProducts,
  ), [medicines, trip, medicationProducts, medicineFilterId]);
  const selectedWindow = windows.find((item) => item.id === selectedWindowId) || null;
  const effectiveDate = focusDate || selectedWindow?.date || windows[0]?.date || trip.startDate || '';
  const estimatedMile = approximatePCTMile(trip, effectiveDate);
  const currentMedicationId = selectedWindow?.medId || medicineFilterId || windows[0]?.medId || null;

  // Best listed service per access point; an audited town may have pharmacy,
  // post office AND lodging, but the pharmacy takes priority at that point.
  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    const matches = audit.filter((point) => point.primaryType && (
      !query || `${point.location} ${point.state} ${point.primaryName} ${point.mile}`.toLowerCase().includes(query)
    ));
    if (showAll || query || estimatedMile === null) {
      return [...matches].sort((a, b) => a.mile - b.mile);
    }
    return nearbyPCTAccess(matches, estimatedMile, 80);
  }, [audit, search, showAll, estimatedMile]);

  const candidates = filtered.slice(0, showAll || search ? 89 : 10);
  const activeIndex = selectedId ? candidates.findIndex((point) => point.id === selectedId) : -1;
  const currentIndex = activeIndex >= 0 ? activeIndex : Math.min(slideIndex, Math.max(0, candidates.length - 1));
  const current = candidates[currentIndex] || null;

  useEffect(() => { setSlideIndex(0); }, [estimatedMile, showAll, search]);

  // Geocode only a small set of visible town names, not every pharmacy in the
  // research sheet. Geocoded positions are *not* verified business locations.
  useEffect(() => {
    if (!hasMapbox) return undefined;
    const controller = new AbortController();
    const batch = [...new Map([...candidates.slice(0, 6), ...(current ? [current] : [])].map((place) => [place.id, place])).values()].filter((place) =>
      !attemptedRef.current.has(place.id) && !mappedCoordinates[place.id] &&
      ['CA', 'OR', 'WA'].includes(place.state));
    for (const place of batch) attemptedRef.current.add(place.id);
    Promise.all(batch.map(async (place) => {
      try {
        const q = `${place.location}, ${place.state}, USA`;
        const url = `https://api.mapbox.com/search/geocode/v6/forward?q=${encodeURIComponent(q)}&country=us&types=place,locality&limit=1&access_token=${encodeURIComponent(token)}`;
        const response = await fetch(url, { signal: controller.signal });
        if (!response.ok) throw new Error(`Mapbox geocoding returned ${response.status}`);
        const data = await response.json();
        const feature = data.features?.[0];
        const coordinates = feature?.geometry?.coordinates;
        // Guard against geocoding a same-named town in the wrong state.
        const region = feature?.properties?.context?.region?.region_code?.toUpperCase()?.replace(/^US-/, '');
        if (region && region !== place.state.toUpperCase()) return;
        if (!Array.isArray(coordinates) || coordinates.length < 2) return;
        const [longitude, latitude] = coordinates;
        if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) return;
        if (!controller.signal.aborted) onCoordinates(place.id, { latitude, longitude });
      } catch (error) {
        if (error.name === 'AbortError') attemptedRef.current.delete(place.id);
        else setGeocodeError('Some area markers could not be located automatically. Use the research list to browse every stop.');
      }
    }));
    return () => controller.abort();
    // The parent onCoordinates callback uses a stable useCallback.
  }, [hasMapbox, token, candidates.map((place) => place.id).slice(0, 6).join(','), current?.id, onCoordinates]);

  const visibleMapPoints = [...new Map([...candidates.slice(0, 10), ...(current ? [current] : [])].map((place) => [place.id, place])).values()]
    .map((point) => makePCTCandidate(point, mappedCoordinates[point.id]))
    .filter((point) => point.latitude != null && point.longitude != null);

  function selectRow(point) {
    onSelect(point.id);
    setSlideIndex(Math.max(0, candidates.findIndex((item) => item.id === point.id)));
  }

  function stepCard(direction) {
    if (!candidates.length) return;
    const next = (currentIndex + direction + candidates.length) % candidates.length;
    selectRow(candidates[next]);
  }

  return (
    <section className={`pct-access-planner ${compact ? 'pct-access-planner--compact' : ''}`} aria-label="PCT medication access planning">
      <div className="pct-planner-head">
        <div>
          <span className="pct-planner-eyebrow">YOUR TRAIL PLAN · ACCESS POINTS</span>
          <h2>Where could you arrange your next pickup?</h2>
          <p>Start with pharmacies. Where none are listed, review post offices, then other mail-receiving locations.</p>
        </div>
        <span className="pct-source-chip">{audit.length} researched PCT areas</span>
      </div>
      <div className="pct-window-tools">
        <label>
          <span><CalendarDays size={16} /> Focus date</span>
          <input aria-label="Planning focus date" type="date" value={effectiveDate} onChange={(e) => { setFocusDate(e.target.value); setSelectedWindowId(''); }} />
        </label>
        <label>
          <span>Choose a medication date</span>
          <select aria-label="Medication timing" value={selectedWindowId} onChange={(e) => {
            const match = windows.find((window) => window.id === e.target.value);
            setSelectedWindowId(match?.id || '');
            setFocusDate(match?.date || trip.startDate || '');
          }}>
            <option value="">Browse from trip date</option>
            {windows.slice(0, 45).map((window) => <option value={window.id} key={window.id}>{window.label}</option>)}
          </select>
        </label>
      </div>
      <p className="pct-method-note">
        {compact
          ? estimatedMile !== null
            ? `Approximate PCT mile ${Math.round(estimatedMile)} · area based on your pace. Town markers are not exact pharmacy locations.`
            : 'Browse the research list to choose a stop. Exact trail access and detour distances are not known.'
          : estimatedMile !== null
            ? `Estimated progress near PCT mile ${Math.round(estimatedMile)} on ${readable(effectiveDate)} (pace-only, northbound from Campo). Showing listed access points within ±80 trail miles. Access-point mile values are not trailhead-to-pharmacy distances.`
            : 'For a partial or custom route, browse the research locations directly. Exact detour distances remain unknown.'}
      </p>
      <div className="pct-map-stage">
        <TrailMap
          pharmacies={visibleMapPoints}
          selectedPharmacyId={current?.id || null}
          plannedIds={plannedIds}
          onSelectPharmacy={(id) => { const found = candidates.find((point) => point.id === id); if (found) selectRow(found); }}
          focus="all"
        />
        {current && <div className="pct-map-card">
          <div className="pct-card-steps">
            <button type="button" aria-label="Previous access point" onClick={() => stepCard(-1)}><ChevronLeft size={22} /></button>
            <span>{currentIndex + 1} / {candidates.length}</span>
            <button type="button" aria-label="Next access point" onClick={() => stepCard(1)}><ChevronRight size={22} /></button>
          </div>
          <div className="pct-type-line"><span>{accessText(current)}</span><span>Trail mile {current.mile}</span></div>
          <h3>{current.location}</h3>
          <strong className="pct-name">{current.primaryName}</strong>
          {current.primaryAddress && <p>{current.primaryAddress}</p>}
          {!compact && <p className="pct-review-note">{current.reviewed ? `Audit marked Approved · ${current.reviewedAt || 'date missing'}` : 'Research pending · not yet approved'}</p>}
          <p className="pct-map-precision"><MapPin size={14} /> {mappedCoordinates[current.id]
            ? compact ? 'Approximate town location — verify the pharmacy address.' : 'Map marker is an approximate town center, NOT a confirmed pharmacy or trailhead position.'
            : compact ? 'No verified location pin yet.' : 'This research area has no confirmed coordinates yet; the listing is still available for planning.'}</p>
          <button className="pct-select-stop" type="button" onClick={() => onToggleStop(current, effectiveDate, currentMedicationId)}>
            {plannedIds.includes(current.id) ? <><Check size={17} /> In tentative plan</> : 'Select access point'}
          </button>
        </div>}
      </div>
      {geocodeError && <p className="pct-method-note" role="status">{geocodeError}</p>}
      {compact ? <details className="pct-more-results">
        <summary>Browse more access points</summary>
      <div className="pct-browse-header">
        <h3>Browse access points</h3>
        <label className="pct-access-search"><Search size={17} /><input type="search" placeholder="Search town or pharmacy" value={search} onChange={(e) => { setSearch(e.target.value); setShowAll(true); }} /></label>
      </div>
      <div className="pct-access-list" aria-label="Audited PCT access areas">
        {candidates.length === 0 ? <div className="pct-empty">No listed access points in this window. Widen the search or browse the entire audit; this does not mean no services exist.</div> :
          candidates.map((place) => <button type="button" key={place.id}
            className={`pct-access-list-row ${current?.id === place.id ? 'is-current' : ''}`}
            onClick={() => selectRow(place)}>
            <div><strong>{place.location}</strong><span>{accessText(place)} · mile {place.mile}</span></div>
            <span>{place.reviewed ? 'Reviewed' : 'Pending'} <ArrowRight size={16} /></span>
          </button>)}
      </div>
      <button className="pct-show-all" type="button" onClick={() => { setShowAll(!showAll); setSearch(''); }}>
        {showAll ? 'Return to nearby mile window' : 'Browse all PCT access points'}
      </button>
      </details> : <>
      <div className="pct-browse-header">
        <h3>Browse access points</h3>
        <label className="pct-access-search"><Search size={17} /><input type="search" placeholder="Search town or pharmacy" value={search} onChange={(e) => { setSearch(e.target.value); setShowAll(true); }} /></label>
      </div>
      <div className="pct-access-list" aria-label="Audited PCT access areas">
        {candidates.length === 0 ? <div className="pct-empty">No listed access points in this window. Widen the search or browse the entire audit; this does not mean no services exist.</div> :
          candidates.map((place) => <button type="button" key={place.id}
            className={`pct-access-list-row ${current?.id === place.id ? 'is-current' : ''}`}
            onClick={() => selectRow(place)}>
            <div><strong>{place.location}</strong><span>{accessText(place)} · mile {place.mile}</span></div>
            <span>{place.reviewed ? 'Reviewed' : 'Pending'} <ArrowRight size={16} /></span>
          </button>)}
      </div>
      <button className="pct-show-all" type="button" onClick={() => { setShowAll(!showAll); setSearch(''); }}>
        {showAll ? 'Return to nearby mile window' : 'Browse all PCT access points'}
      </button>
      </>}
      <div className="pct-safety-note"><Info size={18} /><p>
        Choosing a stop adds a <strong>planning candidate</strong>, not a confirmed prescription pickup. A post office or hostel may receive ordinary packages but might not accept prescription shipments. Verify acceptance, pharmacy shipping laws, supply, storage, opening hours, detours, and insurance with the actual providers.
      </p></div>
      {!compact && <div className="pct-footer"><span>{plannedIds.length} tentative access stop(s)</span><button type="button" className="btn btn-primary" onClick={onReviewPlan}>Review plan <ArrowRight size={16} /></button></div>}
    </section>
  );
}
