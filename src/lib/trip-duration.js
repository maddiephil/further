/** Date-only route-duration comparison, no clinical assumptions. */
import routePoints from '../data/pct-route-points.json' with { type: 'json' };

const dateIsValid = value => /^\d{4}-\d{2}-\d{2}$/.test(value || '') &&
  !Number.isNaN(Date.parse(`${value}T12:00:00Z`)) &&
  new Date(`${value}T12:00:00Z`).toISOString().slice(0,10) === value;

export function addUtcDays(date, days) {
  if (!dateIsValid(date) || !Number.isInteger(days)) return '';
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0,10);
}

export function pctTripTiming(trip = {}) {
  if (trip.trail && trip.trail !== 'Pacific Crest Trail') return null;
  const find = (id, label, fallback) => routePoints.find(x=>x.id === id) ||
    routePoints.find(x=>(label || '').toLowerCase().includes(x.name.toLowerCase())) || fallback;
  const start = find(trip.startTownId,trip.from,routePoints[0]);
  const end = find(trip.endTownId,trip.to,routePoints[routePoints.length-1]);
  const pace = Number(trip.milesPerDay);
  if (!Number.isFinite(pace) || pace <= 0) return null;
  const hikingDays = Math.ceil(Math.abs(end.mile-start.mile)/pace);
  const suggestedEndDate = dateIsValid(trip.startDate) && hikingDays>0 ? addUtcDays(trip.startDate,hikingDays-1) : '';
  const calendarDays = dateIsValid(trip.startDate) && dateIsValid(trip.endDate) && trip.endDate>=trip.startDate
    ? Math.round((Date.parse(`${trip.endDate}T12:00:00Z`)-Date.parse(`${trip.startDate}T12:00:00Z`))/86400000)+1 : null;
  return { hikingDays, calendarDays, suggestedEndDate,
    mismatch: calendarDays !== null && calendarDays !== hikingDays };
}
