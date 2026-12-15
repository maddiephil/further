import routePoints from '../data/pct-route-points.json' with { type: 'json' };
import { orderAccessStops } from './stop-order.js';

const DAY = 86400000;
const dateDays = value => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value || ''))) return NaN;
  const time = Date.parse(`${value}T12:00:00Z`);
  return Number.isFinite(time) ? time / DAY : NaN;
};
const findEndpoint = (id, name) => routePoints.find(point => point.id === id)
  || routePoints.find(point => String(name || '').toLowerCase().includes(point.name.toLowerCase()));

/** Estimates calendar-day trail pace between dated access milestones.
 * These are trail-mile references, NOT GPS distances, off-trail detours,
 * available medication stock, or confirmation of a pickup appointment.
 */
export function paceBetweenStops(trip, stops, accessLocations) {
  const locationById = new Map(accessLocations.map(location => [location.id, location]));
  const milestones = [];
  const start = findEndpoint(trip.startTownId, trip.from);
  const end = findEndpoint(trip.endTownId, trip.to);
  const startDay = dateDays(trip.startDate);
  const endDay = dateDays(trip.endDate);
  if (start && Number.isFinite(startDay)) {
    milestones.push({label:start.name, date:trip.startDate, day:startDay, mile:start.mile, kind:'start'});
  }
  // Preserve multiple locations on one day in the underlying data, but avoid
  // dividing by zero when showing estimated pace. Same-day travel is unmodeled.
  let hasSameDayStops = false;
  let validStopCount = 0;
  let priorDate = null;
  for (const stop of orderAccessStops(stops, accessLocations)) {
    const location = locationById.get(stop.pharmacyId);
    const mile = Number(location?.mile);
    const day = dateDays(stop.date);
    if (!Number.isFinite(day) || !Number.isFinite(mile) || !location || location.mile === '') continue;
    validStopCount += 1;
    if (stop.date === priorDate) { hasSameDayStops = true; continue; }
    priorDate = stop.date;
    milestones.push({label:location.city || location.town || location.name, date:stop.date, day, mile, kind:'stop', stopId:stop.id});
  }
  if (end && Number.isFinite(endDay)) {
    milestones.push({label:end.name,date:trip.endDate,day:endDay,mile:end.mile,kind:'end'});
  }
  // Avoid presenting a generic whole-route estimate as a between-stop plan.
  if (!validStopCount) return {legs:[],hasSameDayStops:false};
  const legs = [];
  for (let i=1;i<milestones.length;i++) {
    const prev=milestones[i-1], next=milestones[i];
    const days=next.day-prev.day;
    const miles=next.mile-prev.mile;
    if (days <= 0 || miles <= 0) continue;
    const requiredMilesPerDay=miles/days;
    const plannedPace=Number(trip.milesPerDay);
    legs.push({from:prev.label,to:next.label,fromDate:prev.date,toDate:next.date,
      days,miles,requiredMilesPerDay,toStopId:next.stopId || null,fromStopId:prev.stopId || null,
      fasterThanPlan:Number.isFinite(plannedPace)&&plannedPace>0&&requiredMilesPerDay>plannedPace+0.01});
  }
  return {legs,hasSameDayStops};
}
