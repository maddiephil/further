/**
 * Further: dose-unit inventory for trip planning, NOT dosage advice.
 *
 * Each scheduled day consumes the user-entered number of dose units.
 * A fill adds the user-entered units supplied per dispensing event.
 * Dates are NEED-BY checkpoints, not approval, stock confirmation, or
 * instructions to fill on a dose date. A pickup may need to happen earlier.
 */
import { getScheduleType, scheduleIsComplete, scheduledOnDate } from './schedule.js';

const validDate = (iso) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || '')) return false;
  const date = new Date(`${iso}T12:00:00Z`);
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === iso;
};
const countValue = (value, zeroAllowed = false) => {
  if (value === '' || value === null || value === undefined) return null;
  const n = Number(value);
  return Number.isSafeInteger(n) && n >= (zeroAllowed ? 0 : 1) && n <= 10000 ? n : null;
};
const plusDays = (date, days) => {
  const result = new Date(`${date}T12:00:00Z`);
  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().slice(0, 10);
};

export function calculateDoseSupply(medicine = {}, trip = {}) {
  const dosesPerFill = countValue(medicine.dosesPerFill);
  const dosesOnHand = countValue(medicine.dosesOnHandAtStart, true);
  const dosesPerDay = countValue(medicine.dosesPerScheduledDay);
  const start = trip.startDate;
  const end = trip.endDate;
  const schedule = getScheduleType(medicine);

  if (!validDate(start) || !validDate(end) || end < start) {
    return { ready: false, reason: 'Add a trip start and finish date.' };
  }
  if (!schedule || schedule === 'asNeeded' || !scheduleIsComplete(medicine)) {
    return { ready: false, reason: 'Confirm a repeating schedule; as-needed doses cannot be predicted.' };
  }
  if (dosesPerFill === null || dosesOnHand === null || dosesPerDay === null) {
    return { ready: false, reason: 'Enter doses per fill, doses at departure, and doses per scheduled day.' };
  }

  const length = Math.round((Date.parse(`${end}T12:00:00Z`) - Date.parse(`${start}T12:00:00Z`)) / 86400000) + 1;
  if (length > 550) return { ready: false, reason: 'Trip exceeds the supported planning window (550 days).' };

  let inventory = dosesOnHand;
  let dosesNeeded = 0;
  let scheduledDays = 0;
  const pickupDates = [];
  const pickupEvents = [];
  for (let day = 0; day < length; day += 1) {
    const iso = plusDays(start, day);
    const [year, month, date] = iso.split('-').map(Number);
    if (!scheduledOnDate(medicine, new Date(year, month - 1, date))) continue;
    scheduledDays += 1;
    dosesNeeded += dosesPerDay;
    const fillsNeededOnDate = inventory < dosesPerDay
      ? Math.ceil((dosesPerDay - inventory) / dosesPerFill) : 0;
    inventory += fillsNeededOnDate * dosesPerFill;
    if (fillsNeededOnDate) {
      pickupDates.push(iso);
      pickupEvents.push({ date: iso, fills: fillsNeededOnDate });
    }
    inventory -= dosesPerDay;
  }
  const pickupCount = pickupEvents.reduce((n, event) => n + event.fills, 0);
  return {
    ready: true,
    dosesNeeded,
    scheduledDays,
    dosesPerDay,
    dosesPerFill,
    dosesOnHand,
    pickupCount,
    pickupDates,
    pickupEvents,
    remainingDoses: inventory,
    reason: 'Based on user-entered supply and recurring schedule; confirm dispensing rules and plan pickups BEFORE these dates.',
  };
}
