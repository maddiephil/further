/**
 * PCT access-point research audit.
 *
 * The uploaded research sheet is the source of truth for listed services;
 * none of these rows verifies prescription availability, coverage, shipping,
 * business hours, or proximity from an actual trailhead.
 *
 * We deliberately keep all research rows, including incomplete/unreviewed
 * ones. The app identifies their review status explicitly.
 */
import { readCsvObjects } from './csv-reader.js';

export const PCT_AUDIT_PATH = '/pct-access-audit.csv';
export const PCT_APPROX_LENGTH_MILES = 2650; // Approximate for UI only, not a measured route.
export const ACCESS_TYPES = {
  pharmacy: { label: 'Pharmacy', priority: 1 },
  post_office: { label: 'Post office', priority: 2 },
  mail_host: { label: 'Lodging / mail pickup', priority: 3 },
};

const clean = (v) => String(v ?? '').trim();
const yes = (v) => /^yes\b/i.test(clean(v));

// The last three columns in the source are deliberately unnamed. Name them
// locally for the parser without modifying the researcher's original CSV.
function addResearchHeaders(text) {
  const content = String(text ?? '').replace(/^\uFEFF/, '');
  const newline = content.indexOf('\n');
  if (newline === -1) throw new Error('PCT audit is missing data rows.');
  const header = content.slice(0, newline).replace(/\r$/, '');
  const columns = header.split(',');
  if (columns.length !== 14 || columns.slice(11).some((col) => col.trim() !== '')) {
    throw new Error('PCT audit column structure changed; please review the import mapping.');
  }
  columns.splice(11, 3, 'Review Status', 'Review Date', 'Additional Source');
  return `${columns.join(',')}\n${content.slice(newline + 1)}`;
}

function firstNamed(input, fallback) {
  return clean(input) || fallback;
}

export function parsePCTAudit(csvText) {
  const { headers, rows } = readCsvObjects(addResearchHeaders(csvText));
  if (!headers.includes('Mile') || !headers.includes('Location') || !headers.includes('Pharmacy On-Site?')) {
    throw new Error('The PCT audit is missing its required Mile, Location, or Pharmacy columns.');
  }

  return rows.map((row, index) => {
    const mile = Number(clean(row.Mile));
    const location = clean(row.Location);
    const state = clean(row.State);
    if (!Number.isFinite(mile) || mile < 0 || !location) {
      throw new Error(`PCT audit line ${index + 2}: invalid trail mile or location.`);
    }
    const pharmacy = yes(row['Pharmacy On-Site?']);
    const postOffice = yes(row['Post Office On-Site?']);
    const mailHost = yes(row['Lodge/ Hostel/ Place to Mail Boxes?']);
    // No guessed pharmacies/post offices. Uncertain, "likely" and "unknown"
    // are not promoted to confirmed locations.
    const primaryType = pharmacy ? 'pharmacy' : postOffice ? 'post_office' : mailHost ? 'mail_host' : null;
    const primaryName = primaryType === 'pharmacy'
      ? firstNamed(row['Pharmacy Name / Type'], `Pharmacy reported in ${location} (name unrecorded)`)
      : primaryType === 'post_office'
        ? `Post office — ${location}`
        : primaryType === 'mail_host'
          ? firstNamed(row['Lodge/Hostel/Place to Mail Boxes Address']?.split('\n')[0], `Mail pickup — ${location}`)
          : '';
    const primaryAddress = primaryType === 'pharmacy'
      ? clean(row['Pharmacy Address'])
      : primaryType === 'post_office'
        ? clean(row['Post Office Address'])
        : primaryType === 'mail_host'
          ? clean(row['Lodge/Hostel/Place to Mail Boxes Address'])
          : '';
    return {
      id: `pct-${String(index + 2).padStart(3, '0')}`,
      mile,
      location,
      state,
      primaryType,
      primaryName,
      primaryAddress,
      pharmacyReported: pharmacy,
      postOfficeReported: postOffice,
      mailHostReported: mailHost,
      pharmacyNames: clean(row['Pharmacy Name / Type']),
      postOfficeAddress: clean(row['Post Office Address']),
      mailHostAddress: clean(row['Lodge/Hostel/Place to Mail Boxes Address']),
      notes: clean(row['Notes / Verification Status']),
      reviewStatus: clean(row['Review Status']),
      reviewedAt: clean(row['Review Date']),
      sourceUrl: clean(row['Additional Source']),
      reviewed: clean(row['Review Status']).toLowerCase() === 'approved',
      // No lat/lon are supplied in this audit. See optional Mapbox city lookup.
      latitude: null,
      longitude: null,
    };
  });
}

export async function loadPCTAudit() {
  const response = await fetch(PCT_AUDIT_PATH, { cache: 'no-store' });
  if (!response.ok) throw new Error(`PCT audit CSV was not found (${response.status}).`);
  return parsePCTAudit(await response.text());
}

/** Show the best *listed* location type at each audited PCT access point. */
export function availablePCTAccessPoints(rows) {
  return rows.filter((row) => Boolean(row.primaryType));
}

/**
 * Used to browse candidate stops around an estimated trail mile.
 * Ranking is by service priority within a search window, then distance.
 * Mile differences are NOT physical distance from the trail to a business.
 */
export function nearbyPCTAccess(rows, mile, radius = 80) {
  if (!Number.isFinite(mile)) return availablePCTAccessPoints(rows).sort((a, b) => a.mile - b.mile);
  return availablePCTAccessPoints(rows)
    .filter((row) => Math.abs(row.mile - mile) <= radius)
    .sort((a, b) =>
      ACCESS_TYPES[a.primaryType].priority - ACCESS_TYPES[b.primaryType].priority ||
      Math.abs(a.mile - mile) - Math.abs(b.mile - mile) || a.mile - b.mile);
}

/**
 * Approximate progress ONLY for the full northbound PCT itinerary.
 * A custom/partial/southbound start cannot be tied to mile zero without
 * an actual mile-marker route model. No estimate is shown in that case.
 */
export function approximatePCTMile(trip, isoDate) {
  if (trip.trail !== 'Pacific Crest Trail' || !trip.startDate || !isoDate) return null;
  if (trip.startPoint || trip.endPoint || !/campo/i.test(trip.from || '') ||
      !/northern terminus/i.test(trip.to || '')) return null;
  const start = Date.parse(`${trip.startDate}T12:00:00Z`);
  const target = Date.parse(`${isoDate}T12:00:00Z`);
  const pace = Number(trip.milesPerDay);
  if (!Number.isFinite(start) || !Number.isFinite(target) || !Number.isFinite(pace) || pace <= 0) return null;
  const elapsed = Math.floor((target - start) / 86400000);
  if (elapsed < 0) return null;
  return Math.min(PCT_APPROX_LENGTH_MILES, elapsed * pace);
}

export function makePCTCandidate(row, coordinates = null) {
  return {
    id: row.id,
    name: row.primaryName,
    address: row.primaryAddress,
    city: row.location,
    state: row.state,
    latitude: coordinates?.latitude ?? null,
    longitude: coordinates?.longitude ?? null,
    mapLocationPrecision: coordinates ? 'approximate town center (Mapbox)' : 'not located on map',
    mile: row.mile,
    accessType: row.primaryType,
    networkStatus: 'Unknown — plan-specific check required',
    verifiedAt: row.reviewedAt,
    verificationSource: row.sourceUrl,
    reviewed: row.reviewed,
    notes: row.notes,
  };
}
