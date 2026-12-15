import { useId, useState } from 'react';
import {
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Moon,
  Sun,
  Sunrise,
} from 'lucide-react';
import {
  SCHEDULE_OPTIONS,
  WEEKDAYS,
  getScheduleType,
  updateMedicationSchedule,
  scheduledOnDate,
} from '../lib/schedule.js';
import '../styles/medication-schedule.css';

/**
 * Compact medication schedule editor, shared by mobile and desktop.
 *
 * 1. The schedule-type options stay collapsed until the user opens them.
 * 2. The chosen type reveals only the relevant weekly/monthly picker.
 * 3. Morning / Evening / Night are user-selected planning labels,
 *    not exact-time reminders or medical dosing recommendations.
 */
const COMPACT_FREQUENCY_LABELS = {
  daily: 'Daily',
  weekly: 'Weekly',
  monthly: 'Monthly',
  interval: 'Every few days',
  cycle: 'Cyclical schedule',
  asNeeded: 'As needed',
};

const TIME_PERIODS = [
  { value: 'morning', label: 'Morning', Icon: Sunrise },
  { value: 'evening', label: 'Evening', Icon: Sun },
  { value: 'night', label: 'Night', Icon: Moon },
];

export default function MedicationSchedule({ form, setForm }) {
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [monthOffset, setMonthOffset] = useState(0);
  const optionsId = useId();

  const type = getScheduleType(form);
  const today = new Date();
  const displayedMonth = new Date(today.getFullYear(), today.getMonth() + monthOffset, 1);

  const update = (patch) => {
    setForm((previous) => updateMedicationSchedule(previous, patch));
  };

  const chooseType = (nextType) => {
    // The v4 exact-time controls are intentionally retired in this design.
    update({ scheduleType: nextType, scheduleTimes: [] });
    setOptionsOpen(false);
    setMonthOffset(0);
  };

  const toggleNumber = (field, number) => {
    const selected = form[field] || [];
    const updated = selected.includes(number)
      ? selected.filter((value) => value !== number)
      : [...selected, number].sort((a, b) => a - b);
    update({ [field]: updated });
  };

  const setWeeklyDay = (weekday) => update({ scheduleDays: [weekday] });

  const togglePeriod = (period) => {
    const selected = form.schedulePeriods || [];
    update({
      scheduleTimes: [],
      schedulePeriods: selected.includes(period)
        ? selected.filter((value) => value !== period)
        : [...selected, period],
    });
  };

  const daysInMonth = new Date(
    displayedMonth.getFullYear(),
    displayedMonth.getMonth() + 1,
    0,
  ).getDate();

  const leadingBlanks = displayedMonth.getDay();
  const monthCells = [
    ...Array.from({ length: leadingBlanks }, (_, i) => ({ key: `blank-${i}`, blank: true })),
    ...Array.from({ length: daysInMonth }, (_, i) => ({
      key: i + 1,
      number: i + 1,
      date: new Date(displayedMonth.getFullYear(), displayedMonth.getMonth(), i + 1),
    })),
  ];

  const isMonthPicker = type === 'monthly';
  const hasMonthlyPreview = ['monthly', 'interval', 'cycle'].includes(type);
  const requiresStartDate = ['interval', 'cycle'].includes(type);

  return (
    <div className="med-schedule">
      {/* The single, compact schedule field from the original Figma screen. */}
      <div className="med-schedule__frequency">
        <button
          type="button"
          className={`med-schedule__trigger ${optionsOpen ? 'is-open' : ''}`}
          aria-label={`Schedule frequency: ${COMPACT_FREQUENCY_LABELS[type] || 'Not selected'}. Change schedule`}
          aria-expanded={optionsOpen}
          aria-controls={optionsOpen ? optionsId : undefined}
          onClick={() => setOptionsOpen((open) => !open)}
        >
          <span>{COMPACT_FREQUENCY_LABELS[type] || 'Choose a schedule'}</span>
          <ChevronDown size={20} aria-hidden="true" />
        </button>

        {optionsOpen && (
          <div id={optionsId} className="med-schedule__options" aria-label="Schedule options">
            {SCHEDULE_OPTIONS.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                className={`med-schedule__option ${type === value ? 'is-selected' : ''}`}
                aria-pressed={type === value}
                onClick={() => chooseType(value)}
              >
                <span>
                  <strong>{label}</strong>
                </span>
                {type === value && <Check size={18} aria-hidden="true" />}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Weekly selection: a simple row of seven selectable weekday tiles. */}
      {type === 'weekly' && (
        <section className="med-schedule__detail" aria-label="Choose recurring weekdays">
          <p className="med-schedule__caption">Select one day for your weekly medication schedule</p>
          {(form.scheduleDays || []).length > 1 && (
            <p className="med-schedule__schedule-warning" role="status">Your saved schedule includes multiple days each week. Please choose one day below if you take this medication once weekly. Do not change your prescribed schedule without consulting your care team.</p>
          )}
          <div className="med-schedule__week" role="radiogroup" aria-label="Weekly medication day">
            {WEEKDAYS.map(({ value, short, narrow }) => {
              const selected = (form.scheduleDays || []).includes(value);
              return (
                <button
                  key={value}
                  type="button"
                  className={`med-schedule__weekday ${selected ? 'is-selected' : ''}`}
                  aria-label={short}
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setWeeklyDay(value)}
                >
                  {narrow}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Interval and cyclical schedules require a user-entered pattern. */}
      {type === 'interval' && (
        <section className="med-schedule__detail" aria-label="Every few days settings">
          <label className="med-schedule__field med-schedule__interval">
            Repeat every
            <span className="med-schedule__inline-number">
              <input
                type="number"
                inputMode="numeric"
                min="1"
                max="365"
                step="1"
                value={form.scheduleIntervalDays || ''}
                onChange={(event) => update({ scheduleIntervalDays: event.target.value })}
                placeholder="3"
              />
              days
            </span>
          </label>
        </section>
      )}

      {type === 'cycle' && (
        <section className="med-schedule__detail" aria-label="Cyclical schedule settings">
          <div className="med-schedule__cycle-grid">
            <label className="med-schedule__field">
              Days taking medication
              <input
                type="number"
                inputMode="numeric"
                min="1"
                max="365"
                step="1"
                value={form.scheduleCycleOnDays || ''}
                onChange={(event) => update({ scheduleCycleOnDays: event.target.value })}
                placeholder="e.g. 21"
              />
            </label>
            <label className="med-schedule__field">
              Days paused
              <input
                type="number"
                inputMode="numeric"
                min="1"
                max="365"
                step="1"
                value={form.scheduleCycleOffDays || ''}
                onChange={(event) => update({ scheduleCycleOffDays: event.target.value })}
                placeholder="e.g. 7"
              />
            </label>
          </div>
        </section>
      )}

      {/* Month calendar: selectable dates for monthly schedules, visual preview for patterns. */}
      {hasMonthlyPreview && (
        <section className="med-schedule__calendar" aria-label={isMonthPicker ? 'Select recurring monthly dates' : 'Monthly schedule preview'}>
          <div className="med-schedule__calendar-heading">
            <strong><CalendarDays size={16} aria-hidden="true" /> {displayedMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</strong>
            <div>
              <button type="button" aria-label="Previous month" onClick={() => setMonthOffset((month) => month - 1)}><ChevronLeft size={18} /></button>
              <button type="button" aria-label="Next month" onClick={() => setMonthOffset((month) => month + 1)}><ChevronRight size={18} /></button>
            </div>
          </div>
          <div className="med-schedule__calendar-grid med-schedule__calendar-weekdays" aria-hidden="true">
            {WEEKDAYS.map((day) => <span key={day.value}>{day.narrow}</span>)}
          </div>
          <div className="med-schedule__calendar-grid">
            {monthCells.map((cell) => {
              if (cell.blank) return <span key={cell.key} aria-hidden="true" />;
              const selected = isMonthPicker
                ? (form.scheduleMonthDays || []).includes(cell.number)
                : scheduledOnDate(form, cell.date);

              if (isMonthPicker) {
                return (
                  <button
                    key={cell.key}
                    type="button"
                    className={`med-schedule__calendar-day ${selected ? 'is-selected' : ''}`}
                    aria-pressed={selected}
                    aria-label={`${cell.number} of every month`}
                    onClick={() => toggleNumber('scheduleMonthDays', cell.number)}
                  >
                    <span className="med-schedule__calendar-date">{cell.number}</span>
                  </button>
                );
              }

              return (
                <span
                  key={cell.key}
                  className={`med-schedule__calendar-day is-preview ${selected ? 'is-selected' : ''}`}
                  aria-label={`${cell.date.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}: ${selected ? 'scheduled' : 'not scheduled'}`}
                >
                  <span className="med-schedule__calendar-date">{cell.number}</span>
                </span>
              );
            })}
          </div>
        </section>
      )}

      {/* These simple dayparts replace v4's exact time-of-day inputs. */}
      {type && (
        <section className="med-schedule__dayparts" aria-label="Time of day">
          <span className="med-schedule__section-label">When during the day? <small>(optional)</small></span>
          <div className="med-schedule__daypart-row" role="group" aria-label="Time of day choices">
            {TIME_PERIODS.map(({ value, label, Icon }) => {
              const selected = (form.schedulePeriods || []).includes(value);
              return (
                <button
                  key={value}
                  type="button"
                  className={`med-schedule__daypart ${selected ? 'is-selected' : ''}`}
                  aria-label={label}
                  aria-pressed={selected}
                  onClick={() => togglePeriod(value)}
                >
                  <Icon size={25} strokeWidth={1.7} aria-hidden="true" />
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Duration remains beneath the compact schedule editor. */}
      {type && type !== 'asNeeded' && (
        <section className="med-schedule__duration" aria-label="Medication schedule duration">
          <span className="med-schedule__section-label">Duration</span>
          <div className="med-schedule__date-grid">
            <label className="med-schedule__field">
              Start date {requiresStartDate ? '(required)' : '(optional)'}
              <input
                type="date"
                value={form.scheduleStart || ''}
                onChange={(event) => update({ scheduleStart: event.target.value })}
              />
            </label>
            <label className="med-schedule__field">
              End date (optional)
              <input
                type="date"
                min={form.scheduleStart || undefined}
                value={form.scheduleEnd || ''}
                onChange={(event) => update({ scheduleEnd: event.target.value })}
              />
            </label>
          </div>
          {form.scheduleStart && form.scheduleEnd && form.scheduleEnd < form.scheduleStart && (
            <p className="med-schedule__error" role="alert">End date must be on or after the start date.</p>
          )}
        </section>
      )}
    </div>
  );
}
