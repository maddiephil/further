import Papa from 'papaparse';
import { describeSchedule } from './schedule.js';
import { assessMedicationAccess } from './access-planning.js';
import { orderAccessStops } from './stop-order.js';
import { groupAccessStops } from './stop-coordination.js';
import { paceBetweenStops } from './stop-pace.js';

export function createPlanRows({ trip, medicines, stops, pharmacies, campsites, coverage = {}, medicationProducts = [] }) {
  const pharmacyById = new Map(pharmacies.map(p => [p.id, p]));
  const rows = [{ section: 'Trip', item: trip.trail, date: trip.startDate, location: `${trip.from} → ${trip.to}`, details: `Target ${trip.milesPerDay} miles/day; end ${trip.endDate || 'not provided'}`, verification: 'User-entered plan' }];
  // One personal profile for the plan, not one insurance record per medication.
  // This is included only when the user explicitly exports their plan.
  if (coverage.homeState || coverage.insuranceProvider || coverage.insurancePlan || coverage.cmsMarketplacePlanId) {
    rows.push({
      section: 'Insurance & residency (private)',
      item: coverage.insuranceProvider || 'Insurance not provided',
      date: '',
      location: coverage.homeState || 'Home state not provided',
      details: `Plan: ${coverage.insurancePlan || 'Not provided'}; public HIOS plan ID: ${coverage.cmsMarketplacePlanId || 'Not entered'}`,
      verification: 'User-entered only; insurer, pharmacy network, and refill rules must be confirmed',
    });
  }
  // Public CMS formulary observations, not patient-specific prescription benefits.
  (coverage.publicCoverageFindings || []).forEach((finding) => rows.push({
    section: 'Marketplace formulary lookup (public data)',
    item: finding.drugName || `RxCUI ${finding.rxcui}`,
    date: finding.queriedAt?.slice(0, 10) || '',
    location: `Plan ${finding.planId} · ${finding.year}`,
    details: `RxCUI ${finding.rxcui}; published formulary status: ${finding.coverage}; source ${finding.sourceUrl || 'not recorded'}`,
    verification: 'Official plan-level formulary data only. Interstate fill, stock, pharmacy network, restrictions, and early refills NOT verified.',
  }));
  // Map endpoint coordinates are separate from human-entered location names.
  // They are approximate user-selected pins, not official trail-mile markers.
  [['Start pin', trip.startPoint], ['Finish pin', trip.endPoint]].forEach(([name, point]) => {
    if (point && Number.isFinite(Number(point.latitude)) && Number.isFinite(Number(point.longitude))) {
      rows.push({
        section: 'Route pin (unverified)', item: name, date: '',
        location: `${Number(point.latitude).toFixed(5)}, ${Number(point.longitude).toFixed(5)}`,
        details: 'Approximate user-placed map pin; not snapped to official trail or route-calculated',
        verification: 'Confirm on a current, authoritative trail map',
      });
    }
  });
  medicines.forEach(m => rows.push({
    section: 'Medication (private)',
    item: m.name,
    date: m.nextRefill,
    location: '',
    details: [
      m.genericName && m.genericName.toLowerCase() !== m.name.toLowerCase() ? `Catalog generic name: ${m.genericName}` : '',
      `Form: ${m.form}`,
      `strength: ${m.strength || 'Not specified'}`,
      `schedule: ${describeSchedule(m)}`,
      m.scheduleStart ? `schedule start: ${m.scheduleStart}` : '',
      m.scheduleEnd ? `schedule end: ${m.scheduleEnd}` : '',
      m.schedulePeriods?.length ? `time of day: ${m.schedulePeriods.join(', ')}` : '',
      `refills every ${m.refillEveryDays || '?'} days (user estimate)`,
      `storage: ${m.storage || 'Not specified'}`,
      trip.medicationPlanningNotes?.[m.id] ? `hiker planning note: ${trip.medicationPlanningNotes[m.id]}` : '',
    ].filter(Boolean).join('; '),
    verification: 'User-entered schedule; review with healthcare provider',
  }));
  // Keep source-based formulation facts distinct from user-entered medication notes.
  // These are hypotheses for discussion, NOT automatically booked pharmacy stops.
  medicines.forEach((medicine) => {
    const product = medicationProducts.find((p) => p.id === medicine.formulationId) || null;
    const result = assessMedicationAccess(medicine, trip, product);
    rows.push({
      section: 'Medication planning assessment (unverified)',
      item: medicine.name,
      date: '',
      location: '',
      details: [
        `Strategy: ${result.heading}`,
        `Medication-access checkpoints based on scheduled dose dates: ${result.isPerDoseScheduleCalculated ? result.accessNeedCount : 'Not applicable'}`,
        `Estimated prescription fill batches from entered supply: ${result.supply?.ready ? result.pickupCount : 'Not calculated'}`,
        `Count basis: ${result.countBasis}`,
        `Doses per scheduled day (user): ${medicine.dosesPerScheduledDay || 'Unknown'}`,
        `Doses per fill (user): ${medicine.dosesPerFill || 'Unknown'}`,
        `Doses at trip departure (user): ${medicine.dosesOnHandAtStart === '' || medicine.dosesOnHandAtStart == null ? 'Unknown' : medicine.dosesOnHandAtStart}`,
        `Scheduled dose units across trip: ${result.supply?.ready ? result.supply.dosesNeeded : result.isPerDoseScheduleCalculated ? result.doseCheckpoints.reduce((sum, need) => sum + need.dosesOnDate, 0) : 'Not calculated'}`,
        result.supply?.ready ? `Supply need-by dates (NOT booked pickups): ${result.supply.pickupDates.join(', ')}` : '', 
        `Exact product: ${product ? [product.brandName, product.form, product.specificForm].filter(Boolean).join(' · ') : 'Not confirmed'}`,
        `Storage: ${product?.standardStorage || 'Not documented'}`,
        product?.standardStorageTemp ? `Labeled storage range (research): ${product.standardStorageTemp}` : '',
        product?.maxTimeRoomTemp ? `Labeled limited room-temp period: ${product.maxTimeRoomTemp}` : '',
        product?.specialPrecautions ? `Precautions: ${product.specialPrecautions}` : '',
        `Product review status: ${product?.reviewStatus || 'Unknown'}`,
        product?.sourceUrl ? `Source: ${product.sourceUrl}` : '',
        `Open checks: ${result.review.join(' | ')}`,
      ].filter(Boolean).join('; '),
      verification: 'Prototype rule only. Confirm with prescriber, pharmacist, and insurance; no out-of-state approval verified.',
    });
  });
  paceBetweenStops(trip, groupAccessStops(stops), pharmacies).legs.forEach(leg => rows.push({
    section: 'Pace between access stops (estimate)', item: `${leg.from} → ${leg.to}`,
    date: `${leg.fromDate} to ${leg.toDate}`, location: `${Math.round(leg.miles)} trail miles`,
    details: `${leg.days} calendar days; ${leg.requiredMilesPerDay.toFixed(1)} trail miles/day required; ${leg.fasterThanPlan ? 'above' : 'within'} selected pace of ${trip.milesPerDay} miles/day`,
    verification: 'Illustrative pace only; excludes rest days, elevation, conditions, access detours, and confirmed pickup availability',
  }));
  orderAccessStops(groupAccessStops(stops), pharmacies).forEach(stop => {
    const p = pharmacyById.get(stop.pharmacyId);
    rows.push({ section: 'Tentative access candidate', item: p?.name || 'Removed pharmacy', date: stop.date, location: p ? [p.address,p.city,p.state].filter(Boolean).join(', ') : '', details: `Type: ${p?.accessType || 'Pharmacy candidate'}; PCT audit mile: ${p?.mile ?? 'Not recorded'}; Contact / confirm service: ${stop.notes || 'Not yet confirmed'}; medication(s): ${medicines.filter(m => stop.medicationIds?.includes(m.id)).map(m => m.name).join(', ') || 'Not yet assigned'}`, verification: p ? `Source: ${p.verificationSource || 'Not recorded'}; last checked: ${p.verifiedAt || 'Unknown'}; plan network: NOT VERIFIED; map position: ${p.mapLocationPrecision || 'Not supplied'}; audit review: ${p.reviewed === false ? 'Pending' : 'Source status only'}` : 'Recheck location' });
  });
  campsites.forEach(c => rows.push({ section: 'User-placed pin (unverified)', item: c.name, date: c.date, location: `${c.latitude.toFixed(5)}, ${c.longitude.toFixed(5)}`, details: c.notes || '', verification: 'Confirm campsite and trail access independently' }));
  return rows;
}
export function downloadCSV(rows, filename='further-medication-trip-plan.csv') {
  const csv = Papa.unparse(rows, { columns: ['section','item','date','location','details','verification'], escapeFormulae: true });
  const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a'); a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}
export function printPDF() { window.print(); }
