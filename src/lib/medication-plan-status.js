import { assessMedicationAccess } from './access-planning.js';

/** A medicine is planned only when every calculated dose/access checkpoint has a saved selection. */
export function medicationPlanStatus(medicine, trip, product, stops = []) {
  if (!medicine?.id || !trip?.startDate || !trip?.endDate || trip.endDate < trip.startDate) {
    return { complete: false, required: 0, selected: 0 };
  }
  const assessment = assessMedicationAccess(medicine, trip, product);
  const needs = assessment.doseCheckpoints?.length
    ? assessment.doseCheckpoints
    : (assessment.supplyCalculated ? (assessment.checkpoints || []).map(date => ({ date, dose: 1 })) : []);
  const selectedIds = new Set(stops.filter(stop => stop.pharmacyId && stop.medicationIds?.includes(medicine.id))
    .map(stop => stop.checkpointId));
  const checkpointIds = needs.map(need => `${medicine.id}-${need.date}-dose${need.dose}`);
  const selected = checkpointIds.filter(id => selectedIds.has(id)).length;
  return { complete: checkpointIds.length > 0 && selected === checkpointIds.length, required: checkpointIds.length, selected };
}
