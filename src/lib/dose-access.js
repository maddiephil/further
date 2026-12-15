/**
 * Scheduled medication ACCESS checkpoints — not prescriptions or dispensing events.
 *
 * A checkpoint is one scheduled administration DATE, not one dose unit.
 * Multiple units on one date must never multiply pharmacy stops. The dates
 * come from the user-entered regimen, not the number of units per fill.
 * This is an illustrative access plan, not confirmation of a legal refill.
 */
import { scheduleIsComplete, scheduledOnDate, getScheduleType } from './schedule.js';

export function isPerDoseAccessMedication(medicine = {}, product = null) {
  return /\b(enbrel|etanercept)\b/i.test([medicine.name, medicine.genericName, product?.name, product?.genericName].filter(Boolean).join(' '));
}

export function scheduledDoseAccess(medicine = {}, trip = {}) {
  const start = trip.startDate, end = trip.endDate;
  const valid = value => /^\d{4}-\d{2}-\d{2}$/.test(value || '') &&
    !Number.isNaN(Date.parse(value + 'T12:00:00Z')) &&
    new Date(value + 'T12:00:00Z').toISOString().slice(0, 10) === value;
  if (!valid(start) || !valid(end) || end < start) return { ready: false, checkpoints: [], reason: 'Enter a valid start and finish date.' };
  const days = Math.round((Date.parse(end + 'T12:00:00Z') - Date.parse(start + 'T12:00:00Z')) / 86400000) + 1;
  if (days > 550) return { ready: false, checkpoints: [], reason: 'The trip exceeds the 550-day scheduling window.' };
  const kind = getScheduleType(medicine);
  if (!kind || kind === 'asNeeded' || !scheduleIsComplete(medicine))
    return { ready: false, checkpoints: [], reason: 'Confirm a repeating medication schedule first.' };
  const raw = medicine.dosesPerScheduledDay;
  const count = raw === '' || raw == null ? 1 : Number(raw);
  if (!Number.isSafeInteger(count) || count < 1 || count > 100)
    return { ready: false, checkpoints: [], reason: 'Enter a valid number of doses on each scheduled day.' };
  const checkpoints = [];
  for (let offset=0; offset<days; offset++) {
    const date = new Date(start + 'T12:00:00Z');
    date.setUTCDate(date.getUTCDate() + offset);
    const iso = date.toISOString().slice(0,10);
    const localDay = new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
    if (!scheduledOnDate(medicine, localDay)) continue;
    // Group all units required on this calendar day into one access point.
    // Retain dose:1 in the identifier so prior dose1 choices stay linked.
    checkpoints.push({ date: iso, dose: 1, dosesOnDate: count });
  }
  return { ready: true, checkpoints, count: checkpoints.length, scheduleDays: checkpoints.length,
    doseUnits: checkpoints.length * count,
    reason: 'One access checkpoint per scheduled date, regardless of dose units on that date. Verify all medication logistics separately.' };
}
