/**
 * Further — medication schedule helpers
 *
 * Schedule values are USER ENTERED. Nothing here suggests a medically
 * appropriate regimen, authorizes a refill, or creates notifications.
 */

export const SCHEDULE_OPTIONS = [
  { value: 'daily', label: 'Every day', description: 'On each day' },
  { value: 'weekly', label: 'Specific days of the week', description: 'For example, every Monday' },
  { value: 'monthly', label: 'Specific dates each month', description: 'For example, the 1st and 15th' },
  { value: 'interval', label: 'Every few days', description: 'For example, every 3 days' },
  { value: 'cycle', label: 'On a cyclical schedule', description: 'A repeated on/off pattern' },
  { value: 'asNeeded', label: 'As needed', description: 'No repeating schedule' },
];

// JavaScript Date.getDay() uses Sunday = 0.
export const WEEKDAYS = [
  { value: 0, short: 'Sun', narrow: 'S' },
  { value: 1, short: 'Mon', narrow: 'M' },
  { value: 2, short: 'Tue', narrow: 'T' },
  { value: 3, short: 'Wed', narrow: 'W' },
  { value: 4, short: 'Thu', narrow: 'T' },
  { value: 5, short: 'Fri', narrow: 'F' },
  { value: 6, short: 'Sat', narrow: 'S' },
];

export const EMPTY_SCHEDULE = {
  scheduleType: '',
  scheduleDays: [],
  scheduleMonthDays: [],
  scheduleIntervalDays: '',
  scheduleCycleOnDays: '',
  scheduleCycleOffDays: '',
  scheduleStart: '',
  scheduleEnd: '',
  scheduleTimes: [], // Legacy v4 field; no longer exposed in the UI.
  schedulePeriods: [], // Morning, evening, and/or night.
};

export function getScheduleType(form) {
  if (form.scheduleType) return form.scheduleType;
  // Support records saved before this scheduling feature existed.
  const legacy = (form.schedule || '').toLowerCase();
  if (legacy === 'daily') return 'daily';
  if (legacy === 'weekly') return 'weekly';
  if (legacy === 'monthly' || legacy === 'twice monthly') return 'monthly';
  if (legacy === 'as prescribed' || legacy === 'as needed') return 'asNeeded';
  return '';
}

export function describeSchedule(form) {
  const type = getScheduleType(form);
  if (type === 'daily') return 'Every day';
  if (type === 'weekly') {
    const days = [...new Set(form.scheduleDays || [])].sort((a, b) => a - b);
    return days.length ? `Every ${days.map((d) => WEEKDAYS[d]?.short || '?').join(', ')}` : 'Specific weekdays (not selected)';
  }
  if (type === 'monthly') {
    const days = [...new Set(form.scheduleMonthDays || [])].sort((a, b) => a - b);
    return days.length ? `Monthly on days ${days.join(', ')}` : 'Specific monthly dates (not selected)';
  }
  if (type === 'interval') return Number(form.scheduleIntervalDays) >= 1 ? `Every ${form.scheduleIntervalDays} day(s)` : 'Every few days (not set)';
  if (type === 'cycle') {
    const on = Number(form.scheduleCycleOnDays);
    const off = Number(form.scheduleCycleOffDays);
    return on >= 1 && off >= 1 ? `${on} day(s) on, ${off} day(s) off` : 'Cyclical schedule (not set)';
  }
  if (type === 'asNeeded') return 'As needed';
  return 'Not set';
}

export function updateMedicationSchedule(previous, patch) {
  const next = { ...previous, ...patch };
  return { ...next, schedule: describeSchedule(next) };
}

function localDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return null;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  return date;
}

function dayDiff(a, b) {
  // UTC date-only arithmetic avoids daylight-saving issues.
  const utc = (d) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  return Math.round((utc(a) - utc(b)) / 86400000);
}

/** Preview whether a date falls on the schedule. Never calculates dosages. */
export function scheduledOnDate(form, date) {
  if (form.scheduleEnd && date > localDate(form.scheduleEnd)) return false;
  const start = localDate(form.scheduleStart);
  if (start && date < start) return false;
  const type = getScheduleType(form);
  if (type === 'daily') return true;
  if (type === 'weekly') return (form.scheduleDays || []).includes(date.getDay());
  if (type === 'monthly') return (form.scheduleMonthDays || []).includes(date.getDate());
  if (type === 'asNeeded') return false;
  if (!start) return false;
  const elapsed = dayDiff(date, start);
  if (type === 'interval') {
    const interval = Number(form.scheduleIntervalDays);
    return Number.isInteger(interval) && interval >= 1 && elapsed % interval === 0;
  }
  if (type === 'cycle') {
    const on = Number(form.scheduleCycleOnDays);
    const off = Number(form.scheduleCycleOffDays);
    const cycle = on + off;
    return Number.isInteger(on) && Number.isInteger(off) && on >= 1 && off >= 1 && elapsed % cycle < on;
  }
  return false;
}

export function scheduleIsComplete(form) {
  const type = getScheduleType(form);
  if (!type) return false;
  if (form.scheduleStart && !localDate(form.scheduleStart)) return false;
  if (form.scheduleEnd && (!localDate(form.scheduleEnd) || (form.scheduleStart && form.scheduleEnd < form.scheduleStart))) return false;
  // The Weekly option means one recurring day; saved older multi-day
  // selections must be reviewed rather than silently dropping doses.
  if (type === 'weekly') return [...new Set(form.scheduleDays || [])].length === 1;
  if (type === 'monthly') return (form.scheduleMonthDays || []).length > 0;
  if (type === 'interval') return Number.isInteger(Number(form.scheduleIntervalDays)) && Number(form.scheduleIntervalDays) >= 1 && Number(form.scheduleIntervalDays) <= 365 && Boolean(localDate(form.scheduleStart));
  if (type === 'cycle') return Number.isInteger(Number(form.scheduleCycleOnDays)) && Number(form.scheduleCycleOnDays) >= 1 && Number(form.scheduleCycleOnDays) <= 365 && Number.isInteger(Number(form.scheduleCycleOffDays)) && Number(form.scheduleCycleOffDays) >= 1 && Number(form.scheduleCycleOffDays) <= 365 && Boolean(localDate(form.scheduleStart));
  return true;
}
