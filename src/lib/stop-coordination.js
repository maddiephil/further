/**
 * Combine presentation of checkpoints only when the actual access location AND
 * planned collection date match. Individual medication checkpoints stay intact
 * in state, so no medication schedule is silently changed or erased.
 */
export function groupAccessStops(stops = []) {
  const groups = new Map();
  for (const stop of stops) {
    const shared = Boolean(stop.pharmacyId && stop.date);
    const key = shared ? `${stop.pharmacyId}::${stop.date}` : `individual::${stop.id}`;
    if (!groups.has(key)) {
      groups.set(key, {
        ...stop,
        stopIds: [],
        medicationIds: [],
        checkpointIds: [],
        sourceStops: [],
      });
    }
    const group = groups.get(key);
    group.stopIds.push(stop.id);
    group.sourceStops.push(stop);
    for (const id of stop.medicationIds || []) {
      if (!group.medicationIds.includes(id)) group.medicationIds.push(id);
    }
    if (stop.checkpointId && !group.checkpointIds.includes(stop.checkpointId)) {
      group.checkpointIds.push(stop.checkpointId);
    }
  }
  return [...groups.values()];
}

const dateNumber = date => /^\d{4}-\d{2}-\d{2}$/.test(String(date || ''))
  ? Date.parse(`${date}T12:00:00Z`) / 86400000 : NaN;

/**
 * Offer an existing pharmacy as a deliberate coordination choice only when:
 *  - it serves ANOTHER medication;
 *  - its pickup date is the same as, or one day before, this checkpoint;
 *  - the access-mile reference is within 15 trail miles of this checkpoint.
 * These are conservative UI heuristics, NOT verified detour distance, stock,
 * coverage, prescription transfer, or evidence that timing is medically safe.
 */
export function coordinatedPharmacyOptions({ checkpoint, medicineId, stops = [], services = [], maxMileOffset = 15, maxDaysEarlier = 1 }) {
  if (!checkpoint?.date || !Number.isFinite(Number(checkpoint.mile)) || !medicineId) return [];
  const byId = new Map(services.map(service => [`v21-${service.id}`, service]));
  const dueDay = dateNumber(checkpoint.date);
  const choices = new Map();
  for (const stop of stops) {
    if (!stop.checkpointId || stop.checkpointId === checkpoint.id || !stop.date || stop.medicationIds?.includes(medicineId)) continue;
    if (!(stop.medicationIds || []).some(id => id !== medicineId)) continue;
    const service = byId.get(stop.pharmacyId);
    if (!service || service.type !== 'pharmacy') continue;
    const earlierDays = dueDay - dateNumber(stop.date);
    const mileOffset = Math.abs(Number(service.mile) - Number(checkpoint.mile));
    if (!Number.isFinite(earlierDays) || earlierDays < 0 || earlierDays > maxDaysEarlier ||
      !Number.isFinite(mileOffset) || mileOffset > maxMileOffset) continue;
    const choice = { service, stop, earlierDays, mileOffset };
    const prior = choices.get(stop.pharmacyId);
    if (!prior || earlierDays < prior.earlierDays) choices.set(stop.pharmacyId, choice);
  }
  return [...choices.values()].sort((a, b) => a.earlierDays - b.earlierDays || a.mileOffset - b.mileOffset);
}
