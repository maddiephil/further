import { calculateDoseSupply } from './dose-supply.js';
import { isPerDoseAccessMedication, scheduledDoseAccess } from './dose-access.js';
/**
 * Further's conservative, explainable medication trip-planning rules.
 * No pharmacy stop is automatically scheduled, no insurance permission is
 * inferred, and no product is ever declared safe to carry.
 *
 * RULES FOR THE CAPSTONE PROTOTYPE:
 * 1. All injectables -> investigate pharmacy access / clinical coordination.
 * 2. Temperature-sensitive products -> pharmacy-first plan, with a proposed
 *    number of pickup opportunities based on explicit/estimated refills.
 * 3. Oral products requiring 1–2 refills -> propose ONLY that many pharmacy
 *    pickup opportunities; do not add extra stops without evidence.
 * 4. Unknown storage -> always display a verification blocker.
 *
 * Legacy records may still have refill-date reminders; new records use
 * the dose-unit inventory model in dose-supply.js. Neither result proves
 * dispensing eligibility, payment, or storage safety.
 */

const clean = (v) => String(v ?? '').trim();
const isIsoDate = (v) => {
  const date = clean(v);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const parsed = new Date(`${date}T12:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
};
const addDays = (date, days) => {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

/** The calendar is an estimate based on next refill and estimated cadence. */
export function estimatedRefillCheckpoints(medicine, trip) {
  const start = clean(trip.startDate);
  const end = clean(trip.endDate);
  const next = clean(medicine.nextRefill);
  const days = Number(medicine.refillEveryDays);
  if (!isIsoDate(start) || !isIsoDate(end) || end < start || !isIsoDate(next) ||
    !Number.isInteger(days) || days < 1 || days > 365) return null;
  let cursor = next;
  const dates = [];
  // Skip prior cycles without depending on local timezone or today's date.
  for (let i = 0; i < 365 && cursor < start; i++) cursor = addDays(cursor, days);
  for (let i = 0; i < 365 && cursor <= end; i++) {
    if (cursor >= start) dates.push(cursor);
    cursor = addDays(cursor, days);
  }
  return dates;
}

export function isInjectable(medicine, product) {
  const route = clean(product?.route || medicine.medicationRoute);
  const form = clean(product?.form || medicine.medicationForm);
  const userType = clean(medicine.form);
  return /subcutaneous|intravenous|intramuscular|injection|intrathecal/i.test(route) ||
    /inject|infusion|prefilled pen|autoinjector|syringe/i.test(form) ||
    /injectable/i.test(userType);
}

export function isInfusion(medicine, product) {
  return /intravenous|infusion/i.test(`${product?.route || medicine.medicationRoute || ''} ${product?.form || medicine.medicationForm || ''}`);
}

export function temperatureSensitivity(product) {
  if (!product) return { sensitive: false, known: false, basis: 'No exact product selected' };
  const storage = clean(product.standardStorage);
  const temp = clean(product.standardStorageTemp);
  const duration = clean(product.maxTimeRoomTemp);
  if (!storage && !temp) return { sensitive: false, known: false, basis: 'Storage requirements are not yet documented' };
  const sensitive = /refrig|frozen|freezer|cold\s*chain|strictly controlled/i.test(storage) ||
    Boolean(duration) || /\b2\s*[–-]\s*8\s*°?c/i.test(temp);
  return { sensitive, known: true, basis: sensitive ? 'Specified storage and temperature limits' : 'Recorded storage description' };
}

function validatedManualRefills(trip, medicine) {
  const raw = trip.medicationRefillNeeds?.[medicine.id];
  if (raw === undefined || raw === null || raw === '') return null;
  if (String(raw) === 'estimate') return null;
  const number = Number(raw);
  return Number.isInteger(number) && number >= 0 && number <= 24 ? number : null;
}

export function assessMedicationAccess(medicine, trip, product = null) {
  const checkpoints = estimatedRefillCheckpoints(medicine, trip);
  const manualCount = validatedManualRefills(trip, medicine);
  const supply = calculateDoseSupply(medicine, trip);
  const perDose = isPerDoseAccessMedication(medicine, product);
  const doseAccess = perDose ? scheduledDoseAccess(medicine, trip) : null;
  // Once the modern supply fields exist, do NOT substitute a 30-day refill
  // calendar for actual dose needs. Older imported records retain the old
  // optional estimate until their supply fields are completed.
  const hasSupplyFields = 'dosesPerFill' in medicine || 'dosesOnHandAtStart' in medicine;
  const pickupCount = supply.ready ? supply.pickupCount : hasSupplyFields ? null : manualCount !== null ? manualCount : checkpoints?.length ?? null;
  const accessNeedCount = doseAccess?.ready ? doseAccess.count : pickupCount;
  const countBasis = doseAccess?.ready ? 'One access checkpoint per scheduled Enbrel administration date (user-entered schedule)' : supply.ready ? 'Dose schedule + starting supply + doses per fill (user entered)' : hasSupplyFields ? 'Dose/supply details missing' : manualCount !== null ? 'Older user-entered estimate' : checkpoints !== null ? 'Older refill-date estimate' : 'Not enough information';
  const injectable = isInjectable(medicine, product);
  const infusion = isInfusion(medicine, product);
  const sensitivity = temperatureSensitivity(product);
  const oral = /oral/i.test(product?.route || medicine.medicationRoute || '') ||
    (/tablet|capsule|oral liquid|other oral/i.test(medicine.form) && !injectable);
  const unapprovedProduct = Boolean(product && !product.isApproved);
  const hasSpecificProduct = Boolean(product);

  let route = 'verify';
  let heading = 'More information needed';
  if (injectable) {
    route = 'pharmacy-first';
    heading = infusion ? 'Plan clinical-service and pharmacy access' : 'Plan pharmacy access for this injectable';
  } else if (sensitivity.sensitive) {
    route = 'pharmacy-first';
    heading = 'Temperature-sensitive: plan pharmacy access';
  } else if (oral && pickupCount !== null && pickupCount >= 1) {
    route = 'pharmacy-first';
    heading = `Plan ${pickupCount} refill pickup ${pickupCount === 1 ? 'opportunity' : 'opportunities'}`;
  } else if (oral && pickupCount === 0) {
    route = 'carry-review';
    heading = 'Investigate carrying your current supply';
  } else if (oral) {
    route = 'verify';
    heading = 'Confirm supply before choosing a strategy';
  }

  const review = [
    !hasSpecificProduct ? 'Select the exact brand/formulation to check its storage record.' : null,
    !sensitivity.known ? 'Storage requirements are not yet documented or confirmed for this formulation.' : null,
    unapprovedProduct ? 'The source record still requires final research/clinical review.' : null,
    pickupCount === null ? (supply.reason || 'Confirm supply before estimating pickup dates.') : null,
    infusion ? 'An IV infusion requires provider/infusion-service coordination, not just a pharmacy stop.' : null,
    'Confirm dispensing rules, out-of-state fills, early refills, stock, insurance, and actual storage with the relevant professionals.',
  ].filter(Boolean);

  return {
    route,
    heading,
    injectable,
    infusion,
    sensitive: sensitivity.sensitive,
    storageKnown: sensitivity.known,
    pickupCount,
    accessNeedCount,
    countBasis,
    checkpoints: doseAccess?.ready ? doseAccess.checkpoints.map(x => x.date) : supply.ready ? supply.pickupDates : hasSupplyFields ? [] : checkpoints || [],
    doseCheckpoints: doseAccess?.ready ? doseAccess.checkpoints : null,
    perDoseAccess: perDose,
    isPerDoseScheduleCalculated: Boolean(doseAccess?.ready),
    supply,
    supplyCalculated: Boolean(doseAccess?.ready || supply.ready),
    countVerified: false,
    review,
    product,
  };
}

export function stopCountLabel(assessment) {
  if (assessment.pickupCount === null) return 'Pickup count needs supply details';
  if (assessment.isPerDoseScheduleCalculated) return `${assessment.accessNeedCount} scheduled access ${assessment.accessNeedCount === 1 ? 'date' : 'dates'}`;
  return `${assessment.pickupCount} tentative refill pickup ${assessment.pickupCount === 1 ? 'opportunity' : 'opportunities'}`;
}
