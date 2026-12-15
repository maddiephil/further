import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, CalendarDays, Check, ChevronLeft, ChevronRight, Compass, MapPin } from 'lucide-react';
import { assessMedicationAccess } from '../lib/access-planning.js';
import MedicationBadge from './MedicationBadge.jsx';
import { pctTripTiming } from '../lib/trip-duration.js';
import routePoints from '../data/pct-route-points.json';
import serviceOptions from '../data/pct-candidate-services.json';
import { PCT_TRAIL_D } from '../data/pct-trail-path.js';
import { roundedHexagonPath } from '../lib/rounded-hexagon.js';
import { coordinatedPharmacyOptions } from '../lib/stop-coordination.js';
import { findPCTCandidates } from '../lib/pct-guided-options.js';
import { serviceLocationKey, uniqueAvailableCandidates, checkpointMileBounds, existingStopDateBounds, respectsChronologicalMileOrder } from '../lib/unique-access-options.js';
import '../styles/pct-guided-map.css';

// Based on the user's illustrated PCT artwork. Trail mile interpolation is a
// visual approximation, NOT a georeferenced distance-to-town calculation.
const MAP_WIDTH = 1887.13;
const MAP_HEIGHT = 2236.12;
const TRAIL_MILES = 2650;
// Shared crop used by the route map and full checkpoint map so the artwork is
// zoomed in and the trail fills the card without excess space on the right.
const MAP_CROP = { x: 70, y: 0, width: 1010, height: MAP_HEIGHT };
const MAP_IMAGE = '/pct-map-v45.svg';
const SAMPLE_START = '2027-05-01';
const SAMPLE_END = '2027-09-01';
const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
const plainDate = (date) => date && /^\d{4}-\d{2}-\d{2}$/.test(date)
  ? new Date(`${date}T12:00:00Z`).toLocaleDateString('en-US', { timeZone:'UTC', month:'short', day:'numeric', year:'numeric' })
  : 'Date not set';
const addDays = (date, days) => {
  const result = new Date(`${date}T12:00:00Z`);
  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().slice(0, 10);
};
const daysBetween = (start, end) => (Date.parse(`${end}T12:00:00Z`) - Date.parse(`${start}T12:00:00Z`)) / 86400000;
const isChain = (x) => x.type === 'pharmacy' && !!x.chain;
const optionsNear = (mile) => findPCTCandidates(serviceOptions, mile);

function MapImage({ route = false, local = false, path, from, to, checkpoints, current, options, currentOption,
  selected, activeId, onOpen, onActiveOption, onDragStart, onDragMove, onDragEnd, dragging, onRouteKey, mapRef }) {
  const locationForMile = useCallback((mile) => {
    if (!path) return { x:MAP_WIDTH/2, y:MAP_HEIGHT/2 };
    const p = path.getPointAtLength(path.getTotalLength() * clamp(Number(mile)/TRAIL_MILES, 0, 1));
    return {x:p.x, y:p.y};
  }, [path]);
  const ideal = current ? locationForMile(current.mile) : locationForMile((from.mile+to.mile)/2);
  // Both the raster and markers use the EXACT same SVG viewBox and trail path.
  // Service coordinates here are trail-access MILE REFERENCES from the research
  // audit, not the door locations of pharmacies away from the trail.
  const optionDots = options.map((option, i) => ({ option, i, ...locationForMile(option.mile) }));
  const uniqueOptionDots = optionDots.filter((entry, index, list) =>
    list.findIndex(other => other.option.mile === entry.option.mile) === index)
    .map(entry => ({...entry, i: optionDots.findIndex(other => other.option.mile === entry.option.mile && other.i === currentOption) >= 0
      ? currentOption : entry.i }));
  const focusedDot = optionDots.find(item => item.i === currentOption) || optionDots[0];
  const framePoints = focusedDot ? [ideal, focusedDot] : [ideal];
  const xs = framePoints.map(p=>p.x), ys = framePoints.map(p=>p.y);
  const viewWidth = local ? Math.min(MAP_WIDTH, Math.max(680, Math.max(...xs)-Math.min(...xs)+160)) : MAP_WIDTH;
  const viewHeight = local ? Math.min(MAP_HEIGHT, Math.max(440, Math.max(...ys)-Math.min(...ys)+180)) : MAP_HEIGHT;
  const left = clamp((Math.min(...xs)+Math.max(...xs)-viewWidth)/2, 0, MAP_WIDTH-viewWidth);
  const top = clamp((Math.min(...ys)+Math.max(...ys)-viewHeight)/2, 0, MAP_HEIGHT-viewHeight);
  const viewBox = local ? `${left} ${top} ${viewWidth} ${viewHeight}`
    : `${MAP_CROP.x} ${MAP_CROP.y} ${MAP_CROP.width} ${MAP_CROP.height}`;
  return <svg ref={mapRef} viewBox={viewBox} className={`guided-svg ${local ? 'guided-svg--local' : ''}`}
    role="img" aria-label={local ? 'Illustrated map showing the dose point and candidate trail-access mile markers; not pharmacy building coordinates' : route ? 'Editable PCT start and end points' : 'PCT map with numbered medication access checkpoints'}
    onPointerMove={route ? onDragMove : undefined} onPointerUp={route ? onDragEnd : undefined} onPointerCancel={route ? onDragEnd : undefined}>
    <image href={MAP_IMAGE} x="0" y="0" width={MAP_WIDTH} height={MAP_HEIGHT} preserveAspectRatio="none" />
    {local ? <>
      {/* The white dot marks the schedule point, distinct from the candidate service dots. */}
      <circle cx={ideal.x} cy={ideal.y} r="22" fill="white" stroke="#264b39" strokeWidth="3" />
      {uniqueOptionDots.map(({x,y,option,i}) => <g key={option.id} role="button" tabIndex={0}
        aria-label={`Trail access at mile ${option.mile} for ${option.town}, ${option.name}${currentOption===i?', selected':''}`}
        className="guided-local-choice"
        onClick={()=>onActiveOption(i)}
        onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onActiveOption(i);}}}>
        <path d={roundedHexagonPath(x,y,26,.18)} fill={option.mile===options[currentOption]?.mile?'#de5935':'#264b39'}
          stroke={option.mile===options[currentOption]?.mile?'white':'none'} strokeWidth="5" />
        <circle cx={x} cy={y} r="44" fill="transparent" />
      </g>)}
    </> : route ? <>
      {[{type:'start',place:from,letter:'S',color:'#de5935'}, {type:'end',place:to,letter:'E',color:'#264b39'}]
        .map(({type,place,letter,color}) => {const pt=locationForMile(place.mile);return <g key={type} role="slider" tabIndex={0} className="guided-route-handle"
          aria-label={`${type === 'start' ? 'Start':'End'} trail point`} aria-valuemin={1} aria-valuemax={TRAIL_MILES} aria-valuenow={place.mile}
          onPointerDown={event=>{event.preventDefault();event.currentTarget.setPointerCapture(event.pointerId);onDragStart(type);}}
          onPointerUp={onDragEnd} onKeyDown={event=>onRouteKey(event,type,place)}>
          <circle cx={pt.x} cy={pt.y} r="52" fill={color} stroke={dragging===type?'white':'none'} strokeWidth="6"/>
          <text x={pt.x} y={pt.y+16} fill="white" fontSize="46" textAnchor="middle" fontWeight="800" pointerEvents="none">{letter}</text>
          <circle cx={pt.x} cy={pt.y} r="65" fill="transparent" />
        </g>;})}
    </> : checkpoints.map(checkpoint=>{
      const pt=locationForMile(checkpoint.mile);
      const chosen=selected.has(checkpoint.id), focused=activeId===checkpoint.id;
      return <g key={checkpoint.id} role="button" tabIndex={0} className="guided-map-checkpoint"
        aria-label={`Stop ${checkpoint.number}, around mile ${Math.round(checkpoint.mile)}, ${chosen?'selected':'not selected'}`}
        onClick={()=>onOpen(checkpoint)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();onOpen(checkpoint);}}}>
        <path d={roundedHexagonPath(pt.x,pt.y,43,.18)} fill={chosen?'#264b39':'#de5935'} stroke={focused?'white':'none'} strokeWidth="6" />
        <text x={pt.x} y={pt.y+13} fill="white" fontSize="39" fontWeight="800" textAnchor="middle" pointerEvents="none">{checkpoint.number}</text>
        <circle cx={pt.x} cy={pt.y} r="61" fill="transparent" />
      </g>;
    })}
  </svg>;
}

/** Full interactive implementation of the approved v21 flow, wired to App state. */
export default function PCTGuidedMap({trip, setTrip, medicine, medicines = [], product, stops=[], onChoose, onBack, onReviewPlan, coverage, initialPage = 'overview'}) {
  const [page, setPage] = useState(initialPage);
  const [isExample, setIsExample] = useState(false);
  const [exampleSelections, setExampleSelections] = useState(new Map());
  const [activeId, setActiveId] = useState('');
  const [cardIndex, setCardIndex] = useState(0);
  const [notice, setNotice] = useState('');
  const [showCompletionPrompt, setShowCompletionPrompt] = useState(false);
  const [showMapHelp, setShowMapHelp] = useState(initialPage === 'map');
  const mapHelpSeen = useRef(initialPage === 'map');
  const [focusedCheckpointId, setFocusedCheckpointId] = useState('');
  const [dragging, setDragging] = useState(null);
  const mapRef = useRef(null);
  const topRef = useRef(null);
  const [startId, setStartId] = useState(() => routePoints.find(p=>trip.from?.toLowerCase().includes(p.name.toLowerCase()))?.id || routePoints[0].id);
  const [endId, setEndId] = useState(() => routePoints.find(p=>trip.to?.toLowerCase().includes(p.name.toLowerCase()))?.id || routePoints[routePoints.length-1].id);
  const [pace, setPace] = useState(Number(trip.milesPerDay) || 17);
  const [startDate, setStartDate] = useState(trip.startDate || '');
  const [endDate, setEndDate] = useState(trip.endDate || '');
  const trailPath = useMemo(() => {
    if (typeof document === 'undefined') return null;
    const path = document.createElementNS('http://www.w3.org/2000/svg','path');
    path.setAttribute('d',PCT_TRAIL_D);
    return path;
  },[]);
  const from = routePoints.find(p=>p.id===startId) || routePoints[0];
  const to = routePoints.find(p=>p.id===endId) || routePoints[routePoints.length-1];
  const low = Math.min(from.mile,to.mile), high=Math.max(from.mile,to.mile);
  const direction = from.mile <= to.mile ? 1 : -1;
  const routeDays = Math.ceil((high-low) / Math.max(1,pace));
  const timing = pctTripTiming({...trip,startTownId:from.id,endTownId:to.id,startDate,endDate,milesPerDay:pace});
  const syncLocalEnd = () => timing?.suggestedEndDate && setEndDate(timing.suggestedEndDate);
  const assessment = medicine ? assessMedicationAccess(medicine,{...trip,startDate,endDate},product) : null;
  const weeklyNeedsReview = medicine?.scheduleType === 'weekly' && (medicine.scheduleDays || []).length !== 1;
  const calculatedDates = assessment?.supplyCalculated ? assessment.checkpoints : [];
  const doseCheckpointData = assessment?.doseCheckpoints;
  const effectiveStart = startDate || SAMPLE_START;
  const exampleDates = useMemo(()=>Array.from({length:14},(_,i)=>addDays(effectiveStart,14+i*8)),[effectiveStart]);
  const checkpointInputs = isExample ? exampleDates.map(date => ({date, dose: 1}))
    : doseCheckpointData || calculatedDates.map(date => ({date, dose: 1}));
  const checkpoints = useMemo(() => checkpointInputs.map(({date,dose},index)=>{
    const elapsed=Math.round(daysBetween(isExample ? effectiveStart : startDate,date));
    const totalDays = daysBetween(isExample ? effectiveStart : startDate, isExample ? addDays(effectiveStart, Math.max(1, routeDays)) : endDate);
    // Distribute checkpoint dates along the selected trail segment. Using the
    // fixed walking-pace slider here previously truncated four-month schedules.
    const progress = totalDays > 0 ? clamp(elapsed / totalDays, 0, 1) : 0;
    return {id:`${isExample?'example':medicine?.id||'med'}-${date}-dose${dose}`,date,dose,number:index+1,
      mile:from.mile+direction*(high-low)*progress,elapsed};
  }).filter(x=>Number.isFinite(x.mile) && x.elapsed>=0 && x.mile>=low-0.01 && x.mile<=high+0.01)
    .map((x,index)=>({...x,number:index+1})),[JSON.stringify(checkpointInputs),startDate,endDate,effectiveStart,isExample,medicine?.id,from.mile,to.mile,pace,low,high,routeDays]);
  const selected = useMemo(()=>isExample ? exampleSelections : new Map(stops
    .filter(s=>s.checkpointId && s.medicationIds?.includes(medicine?.id))
    .map(s=>[s.checkpointId,s])),[isExample,exampleSelections,stops,medicine?.id]);
  const complete = checkpoints.filter(checkpoint=>selected.has(checkpoint.id)).length;
  const finished = checkpoints.length>0 && complete===checkpoints.length;
  const focusIndex = Math.max(0, checkpoints.findIndex(c => c.id === focusedCheckpointId));
  const focusedCheckpoint = checkpoints[focusIndex] || checkpoints[0];
  const current = checkpoints.find(x=>x.id===activeId) || checkpoints[0];
  // Offer an explicitly coordinated pharmacy only if the other medicine has
  // already selected that pharmacy within a conservative date/mile window.
  // This never changes the medication's original scheduled need date.
  const coordinationFor = (need) => isExample ? [] : coordinatedPharmacyOptions({
    checkpoint: need, medicineId: medicine?.id, stops, services: serviceOptions,
  });
  const availableOptionsFor = (need) => {
    if (!need) return [];
    const usedKeys = new Set((isExample ? [...exampleSelections.values()] : stops)
      .filter(stop => stop.checkpointId && stop.checkpointId !== need.id)
      .map(stop => serviceOptions.find(service => `v21-${service.id}` === stop.pharmacyId))
      .filter(Boolean).map(serviceLocationKey));
    const ownBounds = checkpointMileBounds(checkpoints, selected, need.id, serviceOptions,
      { minMile: low - 0.01, maxMile: high + 0.01 });
    const dateBounds = existingStopDateBounds(isExample ? [...exampleSelections.values()] : stops,
      need, serviceOptions);
    const bounded = { minMile: Math.max(ownBounds.minMile ?? -Infinity, dateBounds.minMile ?? -Infinity),
      maxMile: Math.min(ownBounds.maxMile ?? Infinity, dateBounds.maxMile ?? Infinity) };
    const newOptions = uniqueAvailableCandidates(serviceOptions, need.mile, usedKeys, bounded);
    const coordinated = coordinationFor(need)
      .filter(choice => respectsChronologicalMileOrder(
        (isExample ? [...exampleSelections.values()] : stops).filter(stop => stop.checkpointId !== need.id),
        choice.service, need, serviceOptions, medicine?.id,
        { pickupDate: choice.stop.date, allowShared: true }))
      .map(choice => choice.service);
    const seen = new Set();
    return [...coordinated, ...newOptions].filter(service => {
      if (seen.has(service.id)) return false;
      seen.add(service.id);
      return true;
    });
  };
  const options = availableOptionsFor(current);
  const currentOption = options.length ? options[((cardIndex%options.length)+options.length)%options.length] : null;
  const hasChain=options.some(isChain);
  const chosen = current && selected.get(current.id);
  const selectedOption = chosen ? serviceOptions.find(x=>`v21-${x.id}`===chosen.pharmacyId) : null;
  const focusedSavedStop = focusedCheckpoint ? selected.get(focusedCheckpoint.id) : null;
  const focusedSharedMedicines = focusedSavedStop ? medicines.filter(med =>
    stops.some(stop => stop.pharmacyId === focusedSavedStop.pharmacyId &&
      stop.date === focusedSavedStop.date && stop.medicationIds?.includes(med.id))) : [];

  const navigate = (next) => {
    if (next === 'map' && !mapHelpSeen.current) {
      setShowMapHelp(true);
      mapHelpSeen.current = true;
    }
    setPage(next);
    topRef.current?.scrollIntoView?.({behavior:'auto',block:'start'});
  };
  const locationForMile = (mile) => {
    if (!trailPath) return {x:MAP_WIDTH/2,y:MAP_HEIGHT/2};
    const p=trailPath.getPointAtLength(trailPath.getTotalLength()*clamp(mile/TRAIL_MILES,0,1));return {x:p.x,y:p.y};
  };
  const updateRange = (kind,id) => {
    const target=routePoints.find(p=>p.id===id);
    if(!target) return;
    const other=kind==='start'?to:from;
    if(target.mile===other.mile)return;
    if(kind==='start')setStartId(id);else setEndId(id);
  };
  const onRouteKey = (event,kind,point) => {
    if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(event.key))return;
    event.preventDefault();
    const index=routePoints.findIndex(p=>p.id===point.id);
    const step = event.key==='ArrowDown'||event.key==='ArrowRight' ? 1 : -1;
    updateRange(kind,routePoints[clamp(index+step,0,routePoints.length-1)].id);
  };
  const onDragMove = (event) => {
    if(!dragging || !mapRef.current)return;
    const svg=mapRef.current;
    const matrix=svg.getScreenCTM();if(!matrix)return;
    const pt=svg.createSVGPoint();pt.x=event.clientX;pt.y=event.clientY;
    const mapped=pt.matrixTransform(matrix.inverse());
    const nearest=routePoints.reduce((best,p)=>{
      const q=locationForMile(p.mile);const distance=(q.x-mapped.x)**2+(q.y-mapped.y)**2;
      return !best||distance<best.distance?{id:p.id,distance}:best;
    },null);
    if(nearest)updateRange(dragging,nearest.id);
  };
  const saveRoute = () => {setTrip(previous=>({...previous,trail:'Pacific Crest Trail',
    from:`${from.name}, ${from.state}`,to:`${to.name}, ${to.state}`,
    startTownId:from.id,endTownId:to.id,startPoint:null,endPoint:null,
    milesPerDay:pace,startDate,endDate}));navigate('overview');};
  const openCheckpoint = (need) => {
    setNotice('');
    setFocusedCheckpointId(need.id);
    setActiveId(need.id);
    const saved=selected.get(need.id);
    const candidates = availableOptionsFor(need);
    setCardIndex(Math.max(0,candidates.findIndex(x=>`v21-${x.id}`===saved?.pharmacyId)));
    navigate('detail');
  };
  const choose = () => {
    if(!current || !currentOption)return;
    const coordinated = coordinationFor(current).find(choice => choice.service.id === currentOption.id);
    const pickupDate = coordinated?.stop.date || current.date;
    const canSelect = respectsChronologicalMileOrder(
      (isExample ? [...exampleSelections.values()] : stops).filter(stop => stop.checkpointId !== current.id),
      currentOption, current, serviceOptions, medicine?.id,
      { pickupDate, allowShared: Boolean(coordinated) });
    if (!canSelect) {
    setNotice('Choose a location farther north than the previous stop and south of your next selected stop.');
      return;
    }
    const selection={checkpointId:current.id,pharmacyId:`v21-${currentOption.id}`};
    if(isExample)setExampleSelections(previous=>new Map(previous).set(current.id,selection));
    else onChoose({checkpoint:current,option:{...currentOption,id:`v21-${currentOption.id}`},
      medId:medicine?.id, pickupDate:coordinated?.stop.date});
    setNotice(coordinated
      ? `${currentOption.town} coordinated with another medication pickup. Confirm both medications with the pharmacy.`
      : `${currentOption.town} added to your draft`);
    const nextNeed = checkpoints.find(need => need.id !== current.id && !selected.has(need.id));
    if (nextNeed) {
      // Keep the current scroll position and local detail context; the map and
      // option card simply show the next unselected medication checkpoint.
      setFocusedCheckpointId(nextNeed.id);
      setActiveId(nextNeed.id);
      setCardIndex(0);
      setNotice(`${currentOption.town} selected. Now choosing stop ${nextNeed.number} of ${checkpoints.length}, near mile ${Math.round(nextNeed.mile)}.`);
      setPage('detail');
    } else {
      setShowCompletionPrompt(true);
    }
  };
  const mapProps={path:trailPath,from,to,checkpoints,current,options,
    currentOption:options.length ? ((cardIndex % options.length) + options.length) % options.length : 0,
    selected,activeId: page==='map' ? focusedCheckpoint?.id : activeId,
    onOpen:openCheckpoint,onActiveOption:setCardIndex,onDragStart:setDragging,onDragMove,
    onDragEnd:()=>setDragging(null),dragging,onRouteKey};

  return <div className={`guided-planner guided-planner--${page}`} ref={topRef}>
    {page==='overview' && <>
      <h2>Medication access</h2>
      <section className="guided-card"><div className="guided-card-header"><button type="button" className="further-edit-link" onClick={()=>navigate('route')} aria-label="Edit trip route">Edit</button></div>
        <h3>Pacific Crest Trail</h3>
        <p><CalendarDays size={18}/>{plainDate(startDate)} – {plainDate(endDate)}</p>
        <p><MapPin size={18}/>{from.name} → {to.name}</p>
        <p><Compass size={18}/>{pace} miles/day · {Math.round(high-low)} trail miles</p>
      </section>
      <section className="guided-card"><div className="guided-card-header"><span>MEDICATION ACCESS</span></div>
        <h3>{medicine?.name || 'Enbrel (example)'}</h3>
        {checkpoints.length ? <p>{checkpoints.length} estimated access dates</p> : <p>Add your schedule and supply to estimate access stops.</p>}
        {complete>0 && <p>{complete} of {checkpoints.length} stops chosen</p>}
        {!checkpoints.length && <button type="button" className="guided-outline" onClick={()=>setIsExample(true)}>Preview example medication stops</button>}
        {isExample && <p className="guided-disclaimer">Example only. Not saved to your actual medication plan.</p>}
        {finished && <button type="button" className="guided-primary" onClick={onReviewPlan}>REVIEW &amp; EXPORT</button>}
      </section>
      <details className="guided-details"><summary>Why pharmacy access?</summary>
        <p>Medication storage and refill timing may require planned pickups. Authorized prescriptions may also be mailed to eligible post-office pickup arrangements.</p>
      </details>
      <button className="guided-primary" type="button" disabled={!checkpoints.length} onClick={()=>navigate('map')}>Explore access regions</button>
      <button className="guided-text-btn" type="button" onClick={onBack}>Back to Access Planning</button>
    </>}
    {page==='route' && <>
      <h2>Choose your route</h2><p className="guided-sub">Choose towns or drag S and E along the trail.</p>
      <section className="guided-card guided-route-editor">
        <div className="guided-two-fields"><label>Start point<select value={startId} aria-label="Start point" onChange={e=>updateRange('start',e.target.value)}>
          {routePoints.map(p=><option key={p.id} value={p.id}>{p.name} · mile {p.mile}</option>)}</select></label>
          <label>End point<select value={endId} aria-label="End point" onChange={e=>updateRange('end',e.target.value)}>
          {routePoints.map(p=><option key={p.id} value={p.id}>{p.name} · mile {p.mile}</option>)}</select></label></div>
        <strong className="guided-route-summary" aria-live="polite">{from.name} → {to.name}</strong>
        <p>{Math.round(high-low)} trail miles · about {routeDays} hiking days</p>
        {timing?.mismatch && <div className="guided-duration-warning" role="status"><strong>CHECK YOUR DATES</strong>
          <p>Your selected dates span {timing.calendarDays} days, not {routeDays}. This planner counts scheduled medication dates across the full selected date range.</p>
          <button type="button" className="guided-outline" onClick={syncLocalEnd}>MATCH DATES TO ROUTE</button>
        </div>}
        <div className="guided-two-fields"><label>Start date<input type="date" value={startDate} onChange={e=>setStartDate(e.target.value)}/></label>
          <label>End date<input type="date" value={endDate} onChange={e=>setEndDate(e.target.value)}/></label></div>
        <label>Walking pace: <strong>{pace} miles/day</strong><input type="range" min="5" max="30" value={pace} onChange={e=>setPace(Number(e.target.value))}/></label>
        <div className="guided-map-frame guided-map-frame--route"><MapImage {...mapProps} route mapRef={mapRef}/></div>
        <p className="guided-disclaimer">Drag the handles to snap to listed PCT mile references.</p>
      </section>
      <div className="guided-map-footer">
        <button type="button" className="guided-outline" onClick={()=>navigate('overview')}>BACK</button>
        <button type="button" className="guided-primary" onClick={saveRoute}>NEXT</button>
      </div>
    </>}
    {page==='map' && <>
      <h2>Trail access map</h2>
      <p className="guided-progress" role="status">{finished ? 'ALL STOPS SELECTED — READY TO REVIEW' : `${complete} of ${checkpoints.length} stops selected`}</p>
      {timing?.mismatch && <div className="guided-duration-warning" role="status"><strong>CHECK YOUR DATES</strong>
        <p>Your dates allow {timing.calendarDays} days; your estimated hike takes {routeDays}. Stops follow your chosen dates.</p>
        <button type="button" className="guided-outline" onClick={()=>{syncLocalEnd();setTrip(previous=>({...previous,endDate:timing.suggestedEndDate}));}}>MATCH FINISH DATE TO ROUTE</button>
      </div>}
      {notice && <p className="guided-success" role="status"><Check size={18}/>{notice}</p>}
      {!checkpoints.length && <div className="guided-card"><p>{weeklyNeedsReview ? 'Your weekly schedule needs exactly one selected weekday. Review the medication schedule to plan one access date per week.' : 'To estimate access stops, add your dosage schedule and supply details.'}</p><button type="button" className="guided-outline" onClick={()=>setIsExample(true)}>PREVIEW EXAMPLE MAP</button></div>}
      <div className="guided-desktop-map-layout">
      <div className="guided-map-side">
      {focusedCheckpoint && <div className="guided-stop-picker" aria-label="Choose a checkpoint">
        <button type="button" className="guided-stop-picker__arrow" aria-label="Previous checkpoint"
          onClick={()=>setFocusedCheckpointId(checkpoints[(focusIndex-1+checkpoints.length)%checkpoints.length].id)}>‹</button>
        <div className="guided-stop-picker__info" aria-live="polite">
          <strong>STOP {focusIndex+1} OF {checkpoints.length}</strong>
          <span>Mile {Math.round(focusedCheckpoint.mile)} · {selected.has(focusedCheckpoint.id)?'Selected ✓':'Needs an option'}</span>
        </div>
        <button type="button" className="guided-stop-picker__arrow" aria-label="Next checkpoint"
          onClick={()=>setFocusedCheckpointId(checkpoints[(focusIndex+1)%checkpoints.length].id)}>›</button>
        <select className="guided-stop-picker__jump" aria-label="Jump to a medication checkpoint" value={focusedCheckpoint.id}
          onChange={e=>setFocusedCheckpointId(e.target.value)}>
          {checkpoints.map((need,index)=><option key={need.id} value={need.id}>
            Stop {index+1} · mile {Math.round(need.mile)} {selected.has(need.id)?'✓':''}
          </option>)}
        </select>
        <button type="button" className="guided-primary guided-stop-picker__open" onClick={()=>openCheckpoint(focusedCheckpoint)}>{selected.has(focusedCheckpoint.id)?'CHANGE SELECTION':'VIEW OPTIONS'}</button>
        {focusedSharedMedicines.length > 1 && <div className="guided-stop-picker__shared" aria-label="Medications sharing this pharmacy stop">
          <span>Coordinated pharmacy pickup</span>
          <div className="guided-stop-picker__shared-badges">
            {focusedSharedMedicines.map(med => <MedicationBadge key={med.id} medicine={med} small />)}
          </div>
          <small>{focusedSharedMedicines.map(med => med.name).join(' + ')}</small>
        </div>}
      </div>}
      </div>
      <div className="guided-map-frame guided-map-frame--full"><MapImage {...mapProps}/></div>
      </div>
      <div className="guided-map-footer">
        <button type="button" className="guided-outline" onClick={initialPage === 'map' ? onBack : ()=>navigate('overview')}>BACK</button>
        <button type="button" className="guided-primary guided-next-button" disabled={!finished} onClick={onReviewPlan}>REVIEW &amp; EXPORT</button>
      </div>
    </>}
    {page==='detail' && current && <>
      <div className="guided-detail-top"><h2>Medication near mile {Math.round(current.mile)}</h2>
        <div className="guided-legend" aria-label="Map key"><span className="guided-legend-dot" aria-hidden="true"/> Ideal Medication Point</div>
      </div>
      <p className={`guided-leg-notice${notice ? '' : ' guided-leg-notice--empty'}`}
        role="status" aria-live="polite">{notice || ' '}</p>
      <div className="guided-desktop-detail-layout">
      <div className="guided-map-frame guided-map-frame--local"><MapImage {...mapProps} local/></div>
      <div className="guided-detail-info">
      {currentOption ? <section className="guided-card guided-option-card">
        <div className="guided-option-nav"><span>Option {((cardIndex % options.length) + options.length) % options.length + 1} of {options.length}</span><div>
          <button type="button" aria-label="Previous option" disabled={options.length <= 1}
            onClick={()=>setCardIndex(index=>(index-1+options.length)%options.length)}><ChevronLeft size={24}/></button>
          <button type="button" aria-label="Next option" disabled={options.length <= 1}
            onClick={()=>setCardIndex(index=>(index+1)%options.length)}><ChevronRight size={24}/></button>
        </div></div>
        <h3>{currentOption.town}</h3>
        {currentOption.name && !/^(?:pharmacy|service) listed\s*[—-]+\s*name not recorded$/i.test(currentOption.name.trim()) &&
          <p>{currentOption.name}</p>}
        <div className="guided-distance">Trail access at mile {currentOption.mile}</div>
        <span className={`guided-option-kind ${hasChain && !isChain(currentOption)?'is-alternate':''}`}>
          {currentOption.type==='pharmacy' ? (currentOption.chain?'Chain pharmacy':'Independent pharmacy') : currentOption.type==='post_office'?'Post office pickup':'Mail pickup'}
        </span>
        {coordinationFor(current).find(choice => choice.service.id === currentOption.id) && (() => {
          const match = coordinationFor(current).find(choice => choice.service.id === currentOption.id);
          return <div className="guided-coordinate-suggestion" role="note">
            <strong>ALIGN WITH AN EXISTING PHARMACY STOP</strong>
            <span>This pharmacy is already selected for another medication on {plainDate(match.stop.date)}.</span>
            {match.earlierDays > 0 && <span>This would plan pickup {match.earlierDays} day earlier than this medication's scheduled need; the medication schedule stays unchanged.</span>}
            <small>Shared pickup is tentative. Confirm both prescriptions, supply timing, insurance, stock and practical detour distance with the pharmacy and care team.</small>
          </div>;
        })()}
        {/* Formulary coverage does not establish a specific pharmacy's network status.
            Do not display speculative pharmacy-specific insurance recommendations. */}

      </section> : <div className="guided-card">No forward access point is available with your current selections. Change a nearby stop or adjust your route.</div>}
      </div>
      </div>
      <div className="guided-map-footer guided-detail-actions">
        <button type="button" className="guided-outline" onClick={()=>{setNotice('');navigate('map');}}>FULL MAP</button>
        <button type="button" className="guided-primary" disabled={!currentOption} onClick={choose}
          aria-label={coordinationFor(current).some(choice => choice.service.id === currentOption?.id)
            ? 'Align this medication with the existing pharmacy stop' : 'Select this stop and continue to the next medication checkpoint'}>
          {coordinationFor(current).some(choice => choice.service.id === currentOption?.id)
            ? 'ALIGN PICKUP HERE' : 'SELECT'}
        </button>
      </div>
    </>}
    {showCompletionPrompt && <div className="guided-help-backdrop" onClick={()=>setShowCompletionPrompt(false)}>
      <section className="guided-help-dialog" role="dialog" aria-modal="true" aria-labelledby="guided-finished-title"
        onClick={event=>event.stopPropagation()} onKeyDown={event=>{if(event.key==='Escape')setShowCompletionPrompt(false);}}>
        <h3 className="further-popup-heading" id="guided-finished-title" style={{fontFamily:'dunbar-tall, "Further Dunbar Local Extra Bold", "Arial Black", sans-serif',fontWeight:800}}>ALL STOPS SELECTED</h3>
        <p>You can review your plan now, or change your selected locations on the full map.</p>
        <div className="guided-completion-actions">
          <button type="button" className="guided-outline" onClick={()=>{setShowCompletionPrompt(false);setNotice('');navigate('map');}}>BACK</button>
          <button type="button" className="guided-primary" autoFocus onClick={()=>{setShowCompletionPrompt(false);onReviewPlan();}}>NEXT</button>
        </div>
      </section>
    </div>}
    {page === 'map' && showMapHelp && <div className="guided-help-backdrop" onClick={()=>setShowMapHelp(false)}>
      <section className="guided-help-dialog" role="dialog" aria-modal="true" aria-labelledby="guided-help-title" onClick={e=>e.stopPropagation()} onKeyDown={e=>{if(e.key==='Escape')setShowMapHelp(false);}}>
        <h3 className="further-popup-heading" id="guided-help-title" style={{fontFamily:'dunbar-tall, "Further Dunbar Local Extra Bold", "Arial Black", sans-serif',fontWeight:800}}>PLAN YOUR MEDICATION STOPS</h3>
        <p>Use the arrows to move between scheduled doses. Tap <strong>VIEW OPTIONS</strong> or a numbered map dot to choose a location for each stop.</p>
        <button type="button" className="guided-primary" autoFocus onClick={()=>setShowMapHelp(false)}>GOT IT</button>
      </section>
    </div>}
  </div>;
}
