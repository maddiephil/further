/** Present actual chosen access stops in trail/date order, not click order. */
export function orderAccessStops(stops, locations) {
  const byId = new Map(locations.map(place => [place.id, place]));
  return [...stops].sort((a,b) => String(a.date || '').localeCompare(String(b.date || ''))
    || (Number(byId.get(a.pharmacyId)?.mile ?? Infinity) - Number(byId.get(b.pharmacyId)?.mile ?? Infinity)));
}
/** Detect a saved plan from an older version that heads south between doses.
 * Comparable only when both stops have recorded mile references.
 */
export function hasBacktrackingStops(stops, locations) {
  const byId = new Map(locations.map(place => [place.id, place]));
  let previousDate = null;
  let maxPreviousMile = -Infinity;
  let maxCurrentMile = -Infinity;
  for (const stop of orderAccessStops(stops, locations)) {
    const mile = Number(byId.get(stop.pharmacyId)?.mile);
    if (!Number.isFinite(mile) || !stop.date) continue;
    if (previousDate !== null && stop.date !== previousDate) {
      maxPreviousMile = Math.max(maxPreviousMile, maxCurrentMile);
      maxCurrentMile = -Infinity;
    }
    if (mile <= maxPreviousMile) return true;
    maxCurrentMile = Math.max(maxCurrentMile, mile);
    previousDate = stop.date;
  }
  return false;
}
