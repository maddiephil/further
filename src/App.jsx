import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight, ArrowLeft, House, Compass, Map, Pill, ClipboardList, CircleCheck, Plus, X,
  RefreshCw, Upload, FileDown, Printer, CalendarDays, Footprints, Flower2,
  ShieldCheck, Info, Tent, ExternalLink, Search, Route, Minus, Leaf, AlertTriangle
} from 'lucide-react';
import HomePage from './components/HomePage.jsx';
import HexTileTransition from './components/HexTileTransition.jsx';
import TrailMap from './components/TrailMap.jsx';
import TravelWizard from './components/TravelWizard.jsx';
import './styles/travel-wizard.css';
import MedicationBadge from './components/MedicationBadge.jsx';
import SvgBadgePicker from './components/SvgBadgePicker.jsx';
import MobileMedicationWizard from './components/MobileMedicationWizard.jsx';
import MedicationAutocomplete from './components/MedicationAutocomplete.jsx';
import MedicationSchedule from './components/MedicationSchedule.jsx';
import InsuranceProfileFields from './components/InsuranceProfileFields.jsx';
import MedicationFormulationSelect from './components/MedicationFormulationSelect.jsx';
import MedicationAccessAssessment from './components/MedicationAccessAssessment.jsx';
import PCTAccessPlanner from './components/PCTAccessPlanner.jsx';
import AccessPlanningWizard from './components/AccessPlanningWizard.jsx';
import ReviewExport from './components/ReviewExport.jsx';
import { loadPCTAudit, makePCTCandidate } from './lib/pct-access.js';
import v21Services from './data/pct-candidate-services.json';
import { respectsChronologicalMileOrder } from './lib/unique-access-options.js';
import InsuranceCoverageCheck from './components/InsuranceCoverageCheck.jsx';
import { residenceLabel } from './lib/residence.js';
import './styles/insurance-profile.css';
import { EMPTY_SCHEDULE, describeSchedule } from './lib/schedule.js';
import { BADGE_COLORS, BADGE_DEFAULTS } from './lib/badge.js';
import { loadMedicationData } from './lib/medications.js';
import { assessMedicationAccess } from './lib/access-planning.js';
import { loadPharmacies, parsePharmacies } from './lib/pharmacies.js';
import { createPlanRows, downloadCSV, printPDF } from './lib/exports.js';
import { coordinatedPharmacyOptions, groupAccessStops } from './lib/stop-coordination.js';

const STEPS = [
  { id: 'medications', label: 'Medications', icon: Pill },
  { id: 'trip', label: 'Your trip', icon: Compass },
  { id: 'review', label: 'Review & export', icon: ClipboardList },
];
const COLORS = BADGE_COLORS;
const uid = () => globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
const initialTrip = { trail: 'Pacific Crest Trail', from: 'Campo, California', to: 'Northern terminus, Washington', startDate: '', endDate: '', milesPerDay: 14, pathway: 'combination' };
const initialCoverage = { homeState: '', insuranceProvider: '', insurancePlan: '' };
const initialMed = { name: '', catalogId: '', genericName: '', formulationId:'', medicationRoute:'', medicationForm:'', specificForm:'', productBrandName:'', form: 'Other', strength: '', schedule: '', ...EMPTY_SCHEDULE, nextRefill: '', refillEveryDays: '', dosesPerFill: '', dosesOnHandAtStart: '', dosesPerScheduledDay: '', formulationUnconfirmed: false, storage: '', ...BADGE_DEFAULTS, badgeDesign: 'lantern' };

function dateLabel(value) {
  if (!value) return 'Date not set';
  const [y,m,d] = value.split('-').map(Number);
  return new Date(y,m-1,d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}
function Sidebar({ active, setActive, medicines, stops }) {
  return <aside className="sidebar">
    <button type="button" className="brand further-logo-button" aria-label="Further — go to home" title="Go to home" onClick={() => setActive('home')}><img className="brand-logo-image" src="/further_type_logo_orange.svg" alt="" /></button>
    <div className="sidebar-section-title">YOUR JOURNEY</div>
    <nav aria-label="Main navigation" className="side-nav">{STEPS.map(({ id,label,icon:Icon }, idx) => <button key={id} type="button" onClick={() => setActive(id)} aria-label={label} title={label} aria-current={(active===id || (active==='access' && id==='trip')) ? 'page' : undefined} className={`side-link ${(active===id || (active==='access' && id==='trip'))?'is-active':''}`}><span className="side-link-icon"><Icon size={18}/></span><span className="side-link-label">{label}</span></button>)}</nav>
    <div className="sidebar-bottom"><div className="sidebar-stat"><span>IN THIS PLAN</span><strong>{medicines.length} medication{medicines.length!==1?'s':''}</strong><small>{groupAccessStops(stops).length} access stop{groupAccessStops(stops).length!==1?'s':''}</small></div><div className="sidebar-quote"><Leaf size={21}/><span>Make room for<br/><i>what moves you.</i></span></div></div>
  </aside>;
}
function SectionHeading({ eyebrow, title, desc, action }) { return <div className="section-heading"><div><span className="eyebrow">{eyebrow?.replace(/^\d+\s*\/\s*/, '')}</span><h1>{title}</h1>{desc && <p>{desc}</p>}</div>{action && <div>{action}</div>}</div>; }
function Field({ label, hint, children }) { return <label className="field"><span className="field-label">{label}</span>{children}{hint && <small className="field-hint">{hint}</small>}</label>; }
function StatusStrip({ icon: Icon=Info, children, kind='info' }) { return <div className={`status-strip status-strip--${kind}`}><Icon size={18} /><span>{children}</span></div>; }

export default function App() {
  const [active, setActive] = useState('home');
  // Only animate meaningful page transitions (entering the main experiences,
  // submitting a medication or trip, and going to the completed plan).
  // We wait a fraction of a second before changing pages, then remove the
  // visual overlay. Reduced-motion users navigate immediately.
  const [transitionId, setTransitionId] = useState(null);
  const transitionTimers = useRef([]);
  const transitionSequence = useRef(0);
  useEffect(() => () => {
    transitionTimers.current.forEach(clearTimeout);
  }, []);
  const navigateWithHexTiles = useCallback((action) => {
    if (typeof window === 'undefined' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      action();
      return;
    }
    transitionTimers.current.forEach(clearTimeout);
    const id = ++transitionSequence.current;
    setTransitionId(id);
    transitionTimers.current = [
      window.setTimeout(() => {
        if (id !== transitionSequence.current) return;
        action();
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      }, 520),
      window.setTimeout(() => {
        if (id === transitionSequence.current) setTransitionId(null);
      }, 870),
    ];
  }, []);

  // Switching from a long access map to Review & Export should always open at
  // the top of the review, rather than inheriting the previous page's scroll.
  useEffect(() => {
    if (active === 'review' && typeof window !== 'undefined') {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    }
  }, [active]);
  const [isNarrow, setIsNarrow] = useState(() => typeof window !== 'undefined' && window.matchMedia('(max-width: 700px)').matches);
  useEffect(() => {
    const query = window.matchMedia('(max-width: 700px)');
    const update = () => setIsNarrow(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  const [medicines, setMedicines] = useState([]);
  const [medicationCatalog, setMedicationCatalog] = useState([]);
  const [medicationProducts, setMedicationProducts] = useState([]);
  const [form, setForm] = useState(initialMed);
  // One shared profile for the whole trip, not duplicated on each medication.
  const [coverage, setCoverage] = useState(initialCoverage);
  const [editingCoverage, setEditingCoverage] = useState(false);
  const [editingMed, setEditingMed] = useState(null);
  const [mobileMedStep, setMobileMedStep] = useState(0);
  const [medicationEditorOpen, setMedicationEditorOpen] = useState(false);
  const [trip, setTrip] = useState(initialTrip);
  const [travelStep, setTravelStep] = useState(0);
  const [travelMedicationId, setTravelMedicationId] = useState(null);
  const [pharmacies, setPharmacies] = useState([]);
  const [pctAudit, setPCTAudit] = useState([]);
  const [pctAuditError, setPCTAuditError] = useState('');
  const [pctTownCoordinates, setPCTTownCoordinates] = useState({});
  const [sheetStatus, setSheetStatus] = useState('Connecting to your pharmacy source…');
  const [sheetError, setSheetError] = useState('');
  const [sheetOrigin, setSheetOrigin] = useState('Sheet');
  const [pharmacyFilter, setPharmacyFilter] = useState('');
  const [selectedPharmacyId, setSelectedPharmacyId] = useState(null);
  const [stops, setStops] = useState([]);
  const [campsites, setCampsites] = useState([]);
  const [pinMode, setPinMode] = useState(false);
  const [manualPin, setManualPin] = useState({ latitude: '', longitude: '' });
  const [pinError, setPinError] = useState('');
  const [focus, setFocus] = useState('south');
  const [exportNotice, setExportNotice] = useState(false);
  const [loadTick, setLoadTick] = useState(0);
  const uploadRef = useRef(null);
  const mapPharmacies = useMemo(() => pharmacies, [pharmacies]);
  // PCT research areas remain separate from the old coordinate-based sheet.
  // Combining only for stop selection/export avoids losing older saved stops.
  const allAccessLocations = useMemo(() => [
    ...pharmacies,
    ...pctAudit.filter(point => point.primaryType).map(point =>
      makePCTCandidate(point, pctTownCoordinates[point.id])),
    ...v21Services.map(point => ({ id: `v21-${point.id}`, name: point.name,
      city: point.town, state: point.state, address: point.address, mile: point.mile,
      accessType: point.type, networkStatus: 'Not verified', reviewed: false,
      latitude: null, longitude: null })),
  ], [pharmacies, pctAudit, pctTownCoordinates]);
  const selectedPharmacy = allAccessLocations.find(p => p.id === selectedPharmacyId);
  const plannedIds = useMemo(() => stops.map(s => s.pharmacyId), [stops]);

  useEffect(() => {
    let subscribed = true;
    loadMedicationData()
      .then((data) => { if (subscribed) { setMedicationCatalog(data.catalog); setMedicationProducts(data.products); } })
      .catch((error) => { console.warn('Medication research catalog could not be loaded:', error.message); });
    return () => { subscribed = false; };
  }, []);

  useEffect(() => {
    let activeRequest = true;
    setSheetError('');
    loadPharmacies().then(data => {
      if (!activeRequest) return;
      setPharmacies(data); setSheetOrigin('Google Sheet');
      setSheetStatus(data.length ? `${data.length} pharmacies loaded from sheet` : 'No pharmacies yet — connect your Google Sheet or import CSV');
    }).catch(e => { if (activeRequest) { setSheetStatus('No live sheet connected'); setSheetError(e.message); } });
    return () => { activeRequest = false; };
  }, [loadTick]);

  useEffect(() => {
    let activeRequest = true;
    loadPCTAudit()
      .then((audit) => { if (activeRequest) { setPCTAudit(audit); setPCTAuditError(''); } })
      .catch((error) => { if (activeRequest) setPCTAuditError(error.message); });
    return () => { activeRequest = false; };
  }, []);
  const onPCTCoordinates = useCallback((id, point) => {
    setPCTTownCoordinates((current) => current[id] ? current : { ...current, [id]: point });
  }, []);

  const filteredPharmacies = useMemo(() => pharmacies.filter(p => `${p.name} ${p.city} ${p.state} ${p.address}`.toLowerCase().includes(pharmacyFilter.toLowerCase())), [pharmacies, pharmacyFilter]);
  const reminderCandidates = useMemo(() => medicines.flatMap(m => {
    const product = medicationProducts.find(p => p.id === m.formulationId) || null;
    const assessment = assessMedicationAccess(m, trip, product);
    return assessment.supplyCalculated ? assessment.checkpoints.map(date => ({ med: m.name, date, calculated: true })) : [];
  }), [medicines, medicationProducts, trip]);
  // Clear stale date-specific picks after a schedule or trip-date edit. Manual
  // candidate selections have no checkpointId and are never removed here.
  useEffect(() => {
    if (!trip.startDate || !trip.endDate || trip.endDate < trip.startDate) return;
    const valid = new Set(medicines.flatMap(medicine => {
      const product = medicationProducts.find(p => p.id === medicine.formulationId) || null;
      const assessment = assessMedicationAccess(medicine, trip, product);
      return (assessment.doseCheckpoints || []).map(need => `${medicine.id}-${need.date}-dose${need.dose}`);
    }));
    setStops(previous => {
      const next = previous.filter(stop => !stop.checkpointId || valid.has(stop.checkpointId));
      return next.length === previous.length ? previous : next;
    });
  }, [trip.startDate, trip.endDate, medicines, medicationProducts]);

  const rows = useMemo(() => createPlanRows({ trip, medicines, stops, pharmacies: allAccessLocations, campsites, coverage, medicationProducts }), [trip, medicines, stops, allAccessLocations, campsites, coverage, medicationProducts]);
  const updateTrip = (field, value) => setTrip(prev => ({ ...prev, [field]: value }));

  const saveMed = event => {
    event.preventDefault();
    if (!form.name.trim()) return;
    const savedId = editingMed || uid();
    if (editingMed) setMedicines(prev => prev.map(m => m.id === editingMed ? { ...form, id: savedId, name: form.name.trim() } : m));
    else setMedicines(prev => [...prev, { ...form, id: savedId, name: form.name.trim() }]);
    setTravelMedicationId(savedId);
    // Keep the completed form visible until the brief transition covers the
    // navigation; do not show a blank form while the wipe is starting.
    navigateWithHexTiles(() => {
      setForm(initialMed);
      setEditingMed(null);
      setMobileMedStep(0);
      setMedicationEditorOpen(false);
      // Return to the saved-medications overview after adding or editing.
      // Route planning can still open Review & Export on completion.
      setActive('medications');
    });
  };
  const editMed = m => { setForm({ ...m }); setEditingMed(m.id); setMedicationEditorOpen(true); setMobileMedStep(0); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const startNewMedication = () => {setForm(initialMed);setEditingMed(null);setMobileMedStep(0);setMedicationEditorOpen(true);window.scrollTo({top:0,behavior:'auto'});};
  const removeMed = id => { setMedicines(prev => prev.filter(m => m.id !== id)); setStops(prev => prev.map(s => ({ ...s, medicationIds: s.medicationIds.filter(mid => mid !== id) }))); if (editingMed === id) { setEditingMed(null); setForm(initialMed); } };
  const addStop = () => {
    if (!selectedPharmacy) return;
    if (plannedIds.includes(selectedPharmacy.id)) { setStops(prev => prev.filter(s => s.pharmacyId !== selectedPharmacy.id)); return; }
    setStops(prev => [...prev, { id: uid(), pharmacyId: selectedPharmacy.id, date: '', notes: '', medicationIds: [] }]);
  };
  // A PCT audit row can represent a pharmacy, post office, or lodging option.
  // Adding one only saves a candidate; it never guarantees mail acceptance,
  // legal dispensing, insurer coverage, or available stock.
  const togglePCTStop = (area, tentativeDate, medicineId) => {
    setSelectedPharmacyId(area.id);
    setStops((previous) => previous.some((stop) => stop.pharmacyId === area.id)
      ? previous.filter((stop) => stop.pharmacyId !== area.id)
      : [...previous, {
        id: uid(), pharmacyId: area.id, date: tentativeDate || '',
        notes: `${area.primaryType === 'pharmacy' ? 'Confirm pharmacy access and stock' : 'Confirm package acceptance and legal medication shipment; not a pharmacy fill'}. Mile ${area.mile} is a trail access reference, not detour distance.`,
        medicationIds: medicineId ? [medicineId] : [],
      }]);
  };
  // Unlike a location toggle, each medication checkpoint has its own selection.
  // The same pharmacy may be chosen for more than one checkpoint without deleting prior stops.
  const chooseCheckpointStop = ({ checkpoint, option, medId, pickupDate }) => {
    setStops(previous => {
      const requested = v21Services.find(service => `v21-${service.id}` === option.id);
      if (!requested || !checkpoint || !medId) return previous;
      const others = previous.filter(stop => stop.checkpointId !== checkpoint.id);
      const coordinated = pickupDate ? coordinatedPharmacyOptions({
        checkpoint, medicineId: medId, stops: others, services: v21Services,
      }).find(choice => `v21-${choice.service.id}` === option.id && choice.stop.date === pickupDate) : null;
      // A proposed earlier pickup must be explicitly aligned with another
      // saved pharmacy stop; never shift a medication's dose/checkpoint date.
      if (pickupDate && !coordinated) return previous;
      const selectedDate = coordinated?.stop.date || checkpoint.date;
      if (!respectsChronologicalMileOrder(others, requested, checkpoint, v21Services,
          medId, { pickupDate: selectedDate, allowShared: Boolean(coordinated) })) return previous;
      return [
        ...others,
        { id: uid(), checkpointId: checkpoint.id, pharmacyId: option.id,
          date: selectedDate, needByDate: checkpoint.date,
          coordinatedWithStopId: coordinated?.stop.id || null,
          medicationIds: [medId],
          notes: `Tentative access around PCT mile ${Math.round(checkpoint.mile)}. Confirm stock, timing, insurance, and dispensing for each medication before travel.`,
        },
      ];
    });
  };
  const updateStop = (id, patch) => setStops(prev => prev.map(s => s.id === id ? { ...s, ...patch } : s));
  const addCampsite = useCallback(({ latitude, longitude }) => setCampsites(prev => [...prev, { id: uid(), name: `Custom campsite ${prev.length+1}`, latitude, longitude, date: '', notes: '' }]), []);
  const moveCampsite = useCallback((id, point) => setCampsites(prev => prev.map(c => c.id === id ? { ...c, ...point } : c)), []);
  const placeManualPin = () => {
    const latitude = Number(manualPin.latitude), longitude = Number(manualPin.longitude);
    if (manualPin.latitude.trim() === '' || manualPin.longitude.trim() === '' || !Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) {
      setPinError('Enter valid decimal latitude (−90 to 90) and longitude (−180 to 180).'); return;
    }
    addCampsite({ latitude, longitude }); setPinError(''); setManualPin({latitude:'',longitude:''});
  };
  const importCSV = async event => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const data = parsePharmacies(await file.text());
      setPharmacies(data); setSheetOrigin('Local CSV import'); setSheetError('');
      setSheetStatus(`${data.length} pharmacies imported from ${file.name}`);
      setStops(previous => previous.filter(stop => stop.pharmacyId.startsWith('pct-'))); setSelectedPharmacyId(null);
    } catch (e) { setSheetError(e.message); }
    event.target.value = '';
  };
  const proceed = () => setActive(STEPS[Math.min(STEPS.findIndex(s => s.id === active) + 1, STEPS.length-1)].id);
  const setTravelStepWithTransition = (nextStep) => {
    const resolvedStep = typeof nextStep === 'function' ? nextStep(travelStep) : nextStep;
    if (travelStep === 2 && resolvedStep === 3) {
      navigateWithHexTiles(() => setTravelStep(resolvedStep));
    } else {
      setTravelStep(resolvedStep);
    }
  };

  return <div className={`app-layout ${active === 'home' ? 'app-layout--home' : ''} ${active === 'trip' ? 'app-layout--travel' : ''} ${active === 'medications' ? 'app-layout--medications' : ''} ${active === 'trip' && travelStep >= 3 ? 'app-layout--trip-overview' : ''} ${active === 'medications' && mobileMedStep === 4 ? 'app-layout--badge-edit' : ''}`}>
    <Sidebar active={active} setActive={setActive} medicines={medicines} stops={stops} />
    <div className={`workspace ${active === 'trip' ? 'workspace--travel' : ''}`}>
      <header className="topbar"><button type="button" className="mobile-brand further-logo-button" aria-label="Further — go to home" title="Go to home" onClick={() => setActive('home')}><img className="mobile-brand-logo" src="/further_type_logo_orange.svg" alt="" /></button><div className="topbar-breadcrumbs"><span className="crumb-active">{trip.trail}</span></div></header>
      <main className="content">
        {active === 'home' && <HomePage
          trip={trip}
          medicines={medicines}
          stops={stops}
          locations={allAccessLocations}
          onNavigate={(destination) => navigateWithHexTiles(() => {
            if (destination === 'access') { setTravelStep(3); setActive('trip'); }
            else setActive(destination);
          })}
          onEditMedicine={(medicine) => { editMed(medicine); setActive('medications'); }}
        />}
        {active === 'medications' && <>
          {medicines.length > 0 && !medicationEditorOpen && <section className="medication-saved-overview" aria-label="Saved medications">
            <h1>YOUR MEDICATIONS</h1>
            <div className="medication-saved-overview__list">
              {medicines.map(medicine => <article className="medication-saved-overview__item" key={medicine.id}>
                <div className="medication-saved-overview__content">
                  <h2>{medicine.name}</h2>
                  <p>{describeSchedule(medicine)}</p>
                  <button type="button" className="further-edit-link" aria-label={`Edit ${medicine.name}`} onClick={()=>editMed(medicine)}>Edit</button>
                </div>
                <MedicationBadge medicine={medicine} large />
              </article>)}
            </div>
            <button type="button" className="medication-saved-overview__add" onClick={startNewMedication}><Plus size={20}/> ADD MEDICATION</button>
          </section>}
          {(medicines.length === 0 || medicationEditorOpen) && <>
          <div className="desktop-med-intro"><SectionHeading eyebrow="01 / THE ESSENTIALS" title="Start with what you need." desc="Add medication details so you can build a trip plan around your routine. You can always edit these later." /></div>
          <div className="mobile-med-flow">
            <MobileMedicationWizard
              form={form}
              setForm={setForm}
              step={mobileMedStep}
              setStep={setMobileMedStep}
              onSave={saveMed}
              onExit={() => {setActive('home'); window.scrollTo({top:0,behavior:'auto'});}}
              editing={Boolean(editingMed)}
              colors={COLORS}
              medicationCatalog={medicationCatalog}
              medicationProducts={medicationProducts}
              coverage={coverage}
              setCoverage={setCoverage}
            />
          </div>
          <div className="split-layout medication-overview">
            <section className="panel desktop-med-editor"><div className="panel-heading"><div className="round-icon"><Pill size={19}/></div><h2>{editingMed ? 'Edit medication' : 'Add a medication'}</h2></div>
              <form onSubmit={saveMed} className="med-form">
                <MedicationAutocomplete
                  value={form.name}
                  selectedId={form.catalogId}
                  catalog={medicationCatalog}
                  onChange={(name) => setForm((previous) => ({ ...previous, name, catalogId: '', genericName: '', formulationId: '', formulationUnconfirmed: false, medicationRoute: '', medicationForm: '', specificForm: '', productBrandName: '' }))}
                  onSelect={(entry) => setForm((previous) => ({ ...previous, name: entry.name, catalogId: entry.catalogId, genericName: entry.genericName, formulationId: '', formulationUnconfirmed: false, medicationRoute: '', medicationForm: '', specificForm: '', productBrandName: '' }))}
                />
                <Field label="Type"><select value={form.form} onChange={e=>setForm({...form,form:e.target.value})}><option>Injectable</option><option>Capsule</option><option>Tablet</option><option>Oral liquid</option><option>Other oral</option><option>Topical</option><option>Inhaled</option><option>Other</option></select></Field>
                <MedicationFormulationSelect form={form} setForm={setForm} catalog={medicationCatalog} products={medicationProducts} idPrefix="desktop-med-formulation" />
                <MedicationSchedule form={form} setForm={setForm} />
                <div className="dose-supply-desktop">
                  <h3>Supply for your trip</h3>
                  <div className="two-fields">
                    <Field label="Doses supplied per fill"><input type="number" min="1" step="1" value={form.dosesPerFill ?? ''} onChange={e => setForm({...form,dosesPerFill:e.target.value})}/></Field>
                    <Field label="Doses at departure"><input type="number" min="0" step="1" value={form.dosesOnHandAtStart ?? ''} onChange={e => setForm({...form,dosesOnHandAtStart:e.target.value})}/></Field>
                  </div>
                  <Field label="Doses per scheduled day"><input type="number" min="1" step="1" value={form.dosesPerScheduledDay ?? ''} onChange={e => setForm({...form,dosesPerScheduledDay:e.target.value})}/></Field>
                </div>
                <Field label="Next scheduled refill"><input type="date" value={form.nextRefill} onChange={e=>setForm({...form,nextRefill:e.target.value})}/></Field>
                <Field label="Refill interval (days)"><input type="number" min="1" max="365" value={form.refillEveryDays} onChange={e=>setForm({...form,refillEveryDays:e.target.value})}/></Field>
                <section className="insurance-desktop-section" aria-label="Insurance and home state">
                  <h3>Insurance & home state</h3>
                  <InsuranceProfileFields
                    profile={coverage}
                    onChange={setCoverage}
                    idPrefix="desktop-insurance"
                  />
                </section>
                <div className="badge-maker">
                  <div>
                    <span className="field-label">Your trail badge</span>
                    <p>Choose a badge design and color. Badges are visual identifiers only.</p>
                  </div>
                  <SvgBadgePicker
                    medicine={{ ...form, name: form.name || 'Medication' }}
                    setValue={(field, value) => setForm((previous) => ({ ...previous, [field]: value }))}
                    colors={COLORS}
                  />
                </div>
                <div className="form-actions">{editingMed && <button type="button" className="btn btn-ghost" onClick={()=>{setForm(initialMed);setEditingMed(null);}}>Cancel</button>}<button className="btn btn-primary" type="submit"><Plus size={17}/>{editingMed?'Save changes':'Add medication'}</button></div>
              </form>
            </section>
            <aside className="right-stack"><div className="panel"><div className="panel-heading"><div className="round-icon round-icon--peach"><ClipboardList size={19}/></div><h2>Your medication kit</h2><span className="mini-count">{medicines.length}</span></div>
              {medicines.length===0 ? <div className="empty-state"><Pill size={31} strokeWidth={1.2}/><h3>Your kit starts here.</h3><p>Add your first medication to see its badge and planning details.</p></div> : <div className="medicine-list">{medicines.map(m=><div className="medicine-item" key={m.id}><MedicationBadge medicine={m} small/><div><strong>{m.name}</strong><span>{m.form} · {describeSchedule(m)}</span><small>{m.nextRefill ? `Next refill ${dateLabel(m.nextRefill)}` : 'Refill date not set'}</small></div><button className="icon-button" onClick={()=>editMed(m)} aria-label={`Edit ${m.name}`}><span className="edit-word">Edit</span></button><button className="icon-button" onClick={()=>removeMed(m.id)} aria-label={`Remove ${m.name}`}><X size={15}/></button></div>)}</div>}
              </div><StatusStrip icon={ShieldCheck}>Your medication details stay in this browser session. Nothing is sent to Google Sheets or our servers. Reloading clears this prototype plan.</StatusStrip></aside>
          </div><div className="page-bottom medication-overview"><span>Make a plan you can share with a clinician later.</span><button className="btn btn-primary" onClick={proceed}>Plan my trip <ArrowRight size={17}/></button></div>
          </>}
        </>}
        {active === 'trip' && (
          <TravelWizard
            trip={trip}
            setTrip={setTrip}
            updateTrip={updateTrip}
            medicines={medicines}
            medicationProducts={medicationProducts}
            stops={stops}
            campsites={campsites}
            setCampsites={setCampsites}
            onAddCampsite={addCampsite}
            onMoveCampsite={moveCampsite}
            pinMode={pinMode}
            setPinMode={setPinMode}
            focus={focus}
            setFocus={setFocus}
            manualPin={manualPin}
            setManualPin={setManualPin}
            pinError={pinError}
            placeManualPin={placeManualPin}
            step={travelStep}
            setStep={setTravelStepWithTransition}
            selectedMedicineId={travelMedicationId}
            setSelectedMedicineId={setTravelMedicationId}
            onBackToMedications={() => setActive('medications')}
            onAddMedication={() => setActive('medications')}
            onOpenAccessPlanning={() => navigateWithHexTiles(() => setActive('access'))}
            onGoHome={() => setActive('home')}
            onEditMedicine={(medicine) => { editMed(medicine); setMobileMedStep(0); setActive('medications'); }}
          />
        )}
        {active === 'access' && <>
          {<div className="access-mobile-flow">
            <AccessPlanningWizard
              trip={trip} medicines={medicines} products={medicationProducts}
              initialMedicineId={travelMedicationId || ''}
              coverage={coverage} setCoverage={setCoverage}
              audit={pctAudit} auditError={pctAuditError}
              plannedIds={plannedIds} stops={stops} allLocations={allAccessLocations}
              selectedId={selectedPharmacyId} onSelect={setSelectedPharmacyId}
              onToggleStop={togglePCTStop} mappedCoordinates={pctTownCoordinates}
              onCoordinates={onPCTCoordinates}
              setTrip={setTrip} onChooseCheckpointStop={chooseCheckpointStop}
              onReview={() => navigateWithHexTiles(() => setActive('review'))}
              onEditMedicine={(medicine) => { editMed(medicine); setMobileMedStep(0); setActive('medications'); }}
              onBack={() => { setTravelStep(3); setActive('trip'); }}
            />
          </div>}
          {false && <div className="access-desktop-details">
          <SectionHeading eyebrow="03 / MAKE IT POSSIBLE" title="Find a way forward." desc="Explore possible medication-access approaches and choose pharmacy candidates to investigate before your trip." />
          <section className="insurance-interstate-panel" aria-label="Insurance and state crossings">
            <h2>Insurance & state-line checks</h2>
            <p>Crossing state lines does not automatically make a prescription fill legal, possible, or covered. Further cannot verify interstate dispensing approval from an insurer name or plan type.</p>
            <p><strong>Home state:</strong> {residenceLabel(coverage.homeState)} · <strong>Plan:</strong> {coverage.insurancePlan || 'Not specified'}</p>
            {coverage.publicCoverageFindings?.length > 0 && <div className="insurance-lookup-evidence" role="note">
              <strong>Public Marketplace formulary findings (not individual fill approvals)</strong>
              {coverage.publicCoverageFindings.map((finding) => <p key={`${finding.planId}-${finding.year}-${finding.rxcui}`}>
                {finding.drugName} · {finding.coverage} · {finding.year} · Checked {finding.queriedAt?.slice(0, 10) || 'date unknown'}
              </p>)}
            </div>}
            <ul>
              <li>Can the destination pharmacy dispense this particular prescription under applicable federal and state rules?</li>
              <li>Is that pharmacy in your exact prescription benefit network?</li>
              <li>Is this formulation covered, and does it require a prior authorization or specialty pharmacy?</li>
              <li>Will an early fill, quantity exception, or vacation override be granted for your intended date?</li>
            </ul>
            <details className="insurance-api-disclosure"><summary>Look up ACA Marketplace formulary information (optional)</summary>
              <InsuranceCoverageCheck
                profile={coverage}
                onChange={setCoverage}
                medicationName={medicines.find((m) => m.id === travelMedicationId)?.name || medicines[0]?.name || ''}
              />
            </details>
          </section>
          <div className="access-assessment-list" aria-label="Medication-specific pharmacy planning">
            {medicines.map((medicine) => <MedicationAccessAssessment
              key={medicine.id}
              medicine={medicine}
              trip={trip}
              product={medicationProducts.find((p) => p.id === medicine.formulationId) || null}
            />)}
          </div>
          <p className="muted small">The assessments above are per-medication pickup opportunities, not automatically created pharmacy stops. Several medications may be coordinated at one verified pharmacy, but only after confirmation.</p>
          <div className="pathway-options" role="group" aria-label="Medication access approach">{[
            {id:'extended',title:'Extended supply',copy:'Explore carrying additional supply with your healthcare team.'},
            {id:'pharmacies',title:'Planned refills',copy:'Investigate pharmacy access points along the trip.'},
            {id:'combination',title:'A bit of both',copy:'Combine extended supply planning with pharmacy candidates.'},
          ].map(p=><button key={p.id} type="button" className={`pathway-card ${trip.pathway===p.id?'is-chosen':''}`} onClick={()=>updateTrip('pathway',p.id)}><div className="pathway-top"><span>{p.title}</span>{trip.pathway===p.id?<CircleCheck size={20}/>:<span className="radio-ring"/>}</div><p>{p.copy}</p></button>)}</div>
          <StatusStrip icon={AlertTriangle} kind="warning">These pathways are discussion prompts, not availability or insurance guarantees. Prescription transfers, early fills, shipment, storage, and state-specific requirements must be confirmed with your pharmacist, prescriber, and insurer.</StatusStrip>
          {trip.trail === 'Pacific Crest Trail' ? (
            <>
              {pctAuditError && <p className="inline-error" role="alert">PCT audit: {pctAuditError}</p>}
              {pctAudit.length > 0 && <PCTAccessPlanner
                audit={pctAudit}
                trip={trip}
                medicines={medicines}
                medicationProducts={medicationProducts}
                selectedId={selectedPharmacyId}
                plannedIds={plannedIds}
                onSelect={setSelectedPharmacyId}
                onToggleStop={togglePCTStop}
                mappedCoordinates={pctTownCoordinates}
                onCoordinates={onPCTCoordinates}
                onReviewPlan={() => navigateWithHexTiles(() => setActive('review'))}
              />}
            </>
          ) : (
          <div className="access-layout"><section className="panel pharmacy-sidebar"><div className="panel-heading"><div className="round-icon"><Map size={18}/></div><h2>Pharmacy candidates</h2></div>
            <div className="source-toolbar"><div><small>DATABASE STATUS</small><strong>{sheetStatus}</strong><span>Source: {sheetOrigin}</span></div><button className="icon-button" title="Refresh the Google Sheet" aria-label="Refresh pharmacy sheet" onClick={()=>setLoadTick(x=>x+1)}><RefreshCw size={17}/></button></div>
            {sheetError && <p role="alert" className="inline-error">{sheetError}</p>}
            <div className="import-row"><input ref={uploadRef} type="file" accept=".csv,text/csv" hidden onChange={importCSV}/><button className="btn btn-outline btn-small" onClick={()=>uploadRef.current?.click()}><Upload size={15}/> Import CSV</button><a href="/pharmacy-sheet-template.csv" download>CSV template <FileDown size={13}/></a></div>
            <div className="search-field"><Search size={18}/><input aria-label="Search pharmacies" placeholder="Search by pharmacy, city, state…" value={pharmacyFilter} onChange={e=>setPharmacyFilter(e.target.value)}/></div>
            <div className="pharmacy-results" aria-live="polite">{filteredPharmacies.length===0 ? <div className="empty-results"><MapPinnedAlt/><strong>{pharmacies.length===0 ? 'No pharmacy locations loaded' : 'No matching pharmacies'}</strong><p>{pharmacies.length===0?'Connect your public pharmacy-only Google Sheet, or import your existing CSV.':'Try a different search term.'}</p></div> : filteredPharmacies.map(p=><button key={p.id} type="button" className={`pharmacy-result ${selectedPharmacyId===p.id?'selected':''}`} onClick={()=>setSelectedPharmacyId(p.id)}><div><strong>{p.name}</strong><span>{[p.city,p.state].filter(Boolean).join(', ') || p.address}</span><small>{p.verifiedAt ? `Record checked: ${p.verifiedAt}` : 'Not yet verified'}</small></div><ArrowRight size={18}/></button>)}</div>
          </section>
          <section className="map-panel map-panel--access"><div className="map-heading"><strong><Route size={17}/> PCT access map</strong><select aria-label="Focus map region" value={focus} onChange={e=>setFocus(e.target.value)}><option value="south">Southern California</option><option value="sierra">Sierra Nevada</option><option value="oregon">Oregon</option><option value="washington">Washington</option><option value="all">Whole trail</option></select></div><TrailMap pharmacies={mapPharmacies} campsites={campsites} selectedPharmacyId={selectedPharmacyId} plannedIds={plannedIds} onSelectPharmacy={setSelectedPharmacyId} onAddCampsite={addCampsite} onMoveCampsite={moveCampsite} pinMode={false} focus={focus}/>
            <div className="pharmacy-detail">{selectedPharmacy ? <><div><span className="eyebrow">SELECTED CANDIDATE</span><h3>{selectedPharmacy.name}</h3><p>{[selectedPharmacy.address,selectedPharmacy.city,selectedPharmacy.state].filter(Boolean).join(', ')}</p><div className="detail-badges"><span>Sheet-reported network: {selectedPharmacy.networkStatus} (not verified for your plan)</span><span>Checked: {selectedPharmacy.verifiedAt || 'Unknown'}</span></div>{selectedPharmacy.verificationSource?.startsWith('https://') && <a target="_blank" rel="noreferrer" href={selectedPharmacy.verificationSource}>View verification source <ExternalLink size={13}/></a>}</div><button className="btn btn-primary" onClick={addStop}>{plannedIds.includes(selectedPharmacy.id)?<><Minus size={16}/> Remove</>:<><Plus size={16}/> Add candidate</>}</button></> : <><div><h3>Select a pharmacy location</h3><p>Choose a pin or search result to inspect its source and include it in your tentative plan.</p></div><span className="soft-tag">Not yet selected</span></>}</div>
          </section></div>
          )}
          {reminderCandidates.length>0 && <div className="panel reminders-panel"><div className="panel-heading"><div className="round-icon round-icon--peach"><CalendarDays size={18}/></div><h2>Estimated supply checkpoints</h2></div><p>Dates when your entered supply may run out. Arrange medication before these dates; pharmacy eligibility must be confirmed.</p><div className="checkpoint-list">{reminderCandidates.slice(0,12).map((c,i)=><span className="checkpoint" key={`${c.med}-${c.date}-${i}`}><CalendarDays size={14}/>{dateLabel(c.date)} · {c.med}</span>)}</div>{reminderCandidates.length>12&&<p>And {reminderCandidates.length-12} more checkpoints.</p>}</div>}
          <div className="page-bottom"><span>{stops.length} tentative pharmacy stop{stops.length!==1?'s':''} selected.</span><button className="btn btn-primary" onClick={proceed}>Review travel plan <ArrowRight size={17}/></button></div>
          </div>}
        </>}
        {active === 'review' && <ReviewExport
          trip={trip} medicines={medicines} coverage={coverage} setCoverage={setCoverage}
          editingCoverage={editingCoverage} setEditingCoverage={setEditingCoverage}
          stops={stops} accessLocations={allAccessLocations} updateStop={updateStop}
          removeStop={(id) => setStops(previous => previous.filter(stop => stop.id !== id))}
          onEditTrip={() => {setTravelStep(1);setActive('trip');}}
          onEditMedications={() => {setMobileMedStep(0);setActive('medications');}}
          onEditAccess={() => {setTravelStep(3);setActive('trip');}}
          exportNotice={exportNotice}
          onDownloadCSV={() => { downloadCSV(rows); setExportNotice(true); }}
          onPrintPDF={() => { setExportNotice(true); setTimeout(printPDF, 50); }}
        />}

      </main>
    </div>
    {transitionId !== null && <HexTileTransition key={transitionId} />}
    <div className="print-only"><h1>Further — Medication access trip plan</h1><p>Draft created {new Date().toLocaleDateString('en-US')} · For healthcare provider / pharmacist review</p><table><thead><tr><th>Section</th><th>Item</th><th>Date</th><th>Location</th><th>Details</th><th>Verification</th></tr></thead><tbody>{rows.map((r,i)=><tr key={i}><td>{r.section}</td><td>{r.item}</td><td>{r.date}</td><td>{r.location}</td><td>{r.details}</td><td>{r.verification}</td></tr>)}</tbody></table><p>Important: This draft is not evidence of medication availability, approved refills, shipping authorization, campsite validity, or insurance coverage. Confirm all arrangements directly.</p></div>
  </div>;
}

function MapPinnedAlt() { return <Map size={28} strokeWidth={1.4} />; }
