import { findPCTCandidates } from './pct-guided-options.js';

/** One town is used only once per medication plan, even if it has several services. */
export function serviceLocationKey(service) {
  if (!service) return '';
  const town = String(service.town || service.city || '').trim().toLowerCase();
  const state = String(service.state || '').trim().toLowerCase();
  return town ? `${town}|${state}` : String(service.id || '').trim().toLowerCase();
}

/** Bounds from previously selected checkpoints; choices are strictly ascending.
 * Bounds exclude the active checkpoint, which can be replaced. Stops are
 * ordered by the checkpoint sequence, not service sorting or town name.
 */
export function checkpointMileBounds(checkpoints, selections, checkpointId, services, routeBounds = {}) {
  const byId = new Map(services.map(s => [`v21-${s.id}`, s]));
  const index = checkpoints.findIndex(c => c.id === checkpointId);
  let minMile = Number.isFinite(routeBounds.minMile) ? routeBounds.minMile : -Infinity;
  let maxMile = Number.isFinite(routeBounds.maxMile) ? routeBounds.maxMile : Infinity;
  if (index < 0) return { minMile, maxMile };
  for (let i = 0; i < checkpoints.length; i++) {
    if (i === index) continue;
    const selection = selections.get(checkpoints[i].id);
    const service = selection && byId.get(selection.pharmacyId);
    if (!service || !Number.isFinite(Number(service.mile))) continue;
    const mile = Number(service.mile);
    if (i < index) minMile = Math.max(minMile, mile);
    if (i > index) maxMile = Math.min(maxMile, mile);
  }
  return { minMile, maxMile };
}

/** Strict chronological order, without allowing previously chosen towns twice.
 * Keep only the closest local cluster (25 trail miles) when viable. Only when
 * there is nothing in that window, offer at most three closest alternatives.
 * Never widen past another selected checkpoint or outside the trip.
 */
export function uniqueAvailableCandidates(services, mile, usedKeys = new Set(), {
  minMile = -Infinity, maxMile = Infinity, radius = 25, maxOptions = 6,
} = {}) {
  const target = Number(mile);
  if (!Number.isFinite(target)) return [];
  const allowed = candidate => Number.isFinite(Number(candidate.mile))
    && Number(candidate.mile) > minMile && Number(candidate.mile) < maxMile
    && !usedKeys.has(serviceLocationKey(candidate));
  const nearby = findPCTCandidates(services, target, radius).filter(allowed);
  const candidates = nearby.length ? nearby : services.filter(allowed).sort((a, b) =>
    Math.abs(Number(a.mile) - target) - Math.abs(Number(b.mile) - target)
    || Number(a.type !== 'pharmacy') - Number(b.type !== 'pharmacy')
    || Number(!a.chain) - Number(!b.chain));
  const result = [], seen = new Set();
  for (const candidate of candidates) {
    const key = serviceLocationKey(candidate);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    result.push(candidate);
    if (result.length >= (nearby.length ? maxOptions : Math.min(maxOptions, 3))) break;
  }
  return result;
}

/** Bounds from other medications too, so the combined exported itinerary
 * never moves backward between access dates. Same-day choices can coexist,
 * though duplicate towns are blocked separately.
 */
export function existingStopDateBounds(stops, checkpoint, services) {
  const byId = new Map(services.map(s => [`v21-${s.id}`, s]));
  let minMile = -Infinity, maxMile = Infinity;
  for (const stop of stops) {
    if (!stop.checkpointId || stop.checkpointId === checkpoint.id) continue;
    const service = byId.get(stop.pharmacyId);
    if (!service || !Number.isFinite(Number(service.mile))) continue;
    if (stop.date < checkpoint.date) minMile = Math.max(minMile, Number(service.mile));
    if (stop.date > checkpoint.date) maxMile = Math.min(maxMile, Number(service.mile));
  }
  return { minMile, maxMile };
}

/** Final guard for choosing/replacing a saved checkpoint. Default behavior
 * remains strictly ordered and unique; explicit coordinated pickup may reuse
 * the exact same pharmacy/date for a different medication only. */
export function respectsChronologicalMileOrder(existingStops, candidate, checkpoint, services, medId, {
  pickupDate = checkpoint?.date, allowShared = false,
} = {}) {
  if (!candidate || !Number.isFinite(Number(candidate.mile)) || !pickupDate) return false;
  for (const stop of existingStops) {
    if (!stop.checkpointId || stop.checkpointId === checkpoint.id) continue;
    const place = services.find(s => `v21-${s.id}` === stop.pharmacyId);
    if (!place || !Number.isFinite(Number(place.mile))) continue;
    const sameLocation = serviceLocationKey(candidate) === serviceLocationKey(place);
    if (sameLocation) {
      // One physical pharmacy/date can cover different medicines, but never
      // allow repeat selections for the same medicine or a distinct pickup day.
      if (!(allowShared && candidate.id === place.id && candidate.type === 'pharmacy'
        && stop.date === pickupDate && !stop.medicationIds?.includes(medId))) return false;
      continue;
    }
    if (stop.date < pickupDate && !(Number(place.mile) < Number(candidate.mile))) return false;
    if (stop.date > pickupDate && !(Number(place.mile) > Number(candidate.mile))) return false;
  }
  return true;
}
