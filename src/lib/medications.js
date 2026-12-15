/**
 * Further medication catalog and product-specific storage data.
 *
 * A name is NOT a product. One brand/generic name may correspond to several
 * distinct formulations. Never infer storage, dosage, or interchangeability
 * from a name alone. The user's original spreadsheet is served unchanged.
 *
 * Statuses such as STORAGE_LABEL_EXTRACTED are research states, not clinical
 * approval. In this version all 222 uploaded records still need final review.
 */
import { readCsvObjects } from './csv-reader.js';

const NEW_COLUMNS = ['id', 'parent_id', 'generic_name', 'brand_name', 'medication_form',
  'route', 'standard_storage', 'review_status', 'source_url'];
const LEGACY_COLUMNS = ['id', 'generic_name', 'brand_name', 'source_url',
  'verified_by', 'verified_at', 'status'];

const trim = (value) => String(value ?? '').trim();
const normalized = (value) => trim(value).normalize('NFKC').toLocaleLowerCase('en-US');

function parseRows(text) {
  return readCsvObjects(text);
}

function parseProduct(row) {
  return {
    id: trim(row.id),
    parentId: trim(row.parent_id),
    genericName: trim(row.generic_name),
    brandName: trim(row.brand_name),
    activeIngredients: trim(row.active_ingredients),
    form: trim(row.medication_form),
    specificForm: trim(row.specific_form),
    route: trim(row.route),
    rxcui: trim(row.rxcui),
    standardStorage: trim(row.standard_storage),
    standardStorageTemp: trim(row.standard_storage_temp),
    roomTempAllowed: trim(row.room_temp_allowed),
    roomTempRange: trim(row.room_temp_range),
    maxTimeRoomTemp: trim(row.max_time_room_temp),
    specialPrecautions: trim(row.special_precautions),
    expiration: trim(row.expiration),
    sourceUrl: trim(row.source_url),
    formEvidence: trim(row.form_evidence),
    storageEvidence: trim(row.storage_evidence),
    reviewStatus: trim(row.review_status),
    // Explicit final approval is separate from label extraction or form research.
    isApproved: ['APPROVED', 'CLINICALLY_REVIEWED'].includes(trim(row.review_status).toUpperCase()),
  };
}

function addNameEntry(names, label, type, product) {
  const name = trim(label);
  if (!name) return;
  const key = normalized(name);
  const entry = names.get(key) || {
    name,
    nameType: type,
    genericName: product.genericName,
    catalogId: `name:${key}`,
    productIds: [],
    // Never describe a pending product name as clinician-verified.
    isVerified: false,
  };
  if (!entry.productIds.includes(product.id)) entry.productIds.push(product.id);
  entry.isVerified = entry.isVerified || product.isApproved;
  names.set(key, entry);
}

function legacyDate(value) {
  const valueText = trim(value);
  const mm = valueText.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/);
  const iso = mm
    ? `${mm[3].length === 2 ? '20' + mm[3] : mm[3]}-${mm[1].padStart(2, '0')}-${mm[2].padStart(2, '0')}`
    : valueText;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '';
  const d = new Date(`${iso}T12:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === iso ? iso : '';
}

/**
 * Returns both autocomplete choices and formulation records.
 * Supports the new 21-column schema and the previous approved name catalog.
 */
export function parseMedicationData(text) {
  const { headers, rows } = parseRows(text);
  if (NEW_COLUMNS.every((field) => headers.includes(field))) {
    const seenIds = new Set();
    const products = [];
    const names = new Map();
    for (const row of rows) {
      const product = parseProduct(row);
      if (!product.id || seenIds.has(product.id) || (!product.genericName && !product.brandName)) continue;
      seenIds.add(product.id);
      products.push(product);
      addNameEntry(names, product.genericName, 'generic', product);
      addNameEntry(names, product.brandName, 'brand', product);
    }
    return {
      products,
      catalog: [...names.values()].sort((a, b) => a.name.localeCompare(b.name)),
      summary: {
        total: products.length,
        approved: products.filter((p) => p.isApproved).length,
        storageUnclassified: products.filter((p) => !p.standardStorage).length,
      },
    };
  }
  // Keep older approved-only catalogs loadable for existing installations.
  if (LEGACY_COLUMNS.every((field) => headers.includes(field))) {
    const seen = new Set();
    const names = new Map();
    const products = [];
    for (const row of rows) {
      const id = trim(row.id);
      const url = trim(row.source_url);
      let valid = false;
      try { valid = new URL(url).protocol === 'https:'; } catch { /* invalid URL */ }
      if (trim(row.status).toLowerCase() !== 'approved' || !valid ||
        !legacyDate(row.verified_at) || !trim(row.verified_by) || seen.has(id) || !id) continue;
      seen.add(id);
      const product = parseProduct({ ...row, review_status: 'APPROVED', medication_form: trim(row.form_notes) });
      products.push(product);
      for (const name of trim(row.generic_name).split(';')) addNameEntry(names, name, 'generic', product);
      for (const name of trim(row.brand_name).split(';')) addNameEntry(names, name, 'brand', product);
    }
    return { catalog: [...names.values()], products, summary: {total: products.length, approved: products.length, storageUnclassified: products.length} };
  }
  const missing = NEW_COLUMNS.filter((field) => !headers.includes(field));
  throw Error(`Unsupported medication CSV schema. Missing: ${missing.join(', ')}`);
}

export const parseMedicationCatalog = (text) => parseMedicationData(text).catalog;
export async function loadMedicationData() {
  const response = await fetch('/medications.csv', { cache: 'no-store' });
  if (!response.ok) throw Error(`Medication data could not load (${response.status})`);
  return parseMedicationData(await response.text());
}
export async function loadMedicationCatalog() {
  return (await loadMedicationData()).catalog;
}

export function searchMedicationCatalog(catalog, query, maximumResults = 7) {
  const q = normalized(query);
  if (q.length < 2) return [];
  return catalog
    .map((entry) => {
      const n = normalized(entry.name);
      return {entry, score:n===q?0:n.startsWith(q)?1:n.includes(q)?2:3};
    })
    .filter((x) => x.score < 3)
    .sort((a,b) => a.score-b.score || a.entry.name.localeCompare(b.entry.name))
    .slice(0,maximumResults)
    .map((x) => x.entry);
}

/** Useful for both mobile and desktop. No product is selected automatically. */
export function matchingProducts(catalog, products, nameId) {
  const entry = catalog.find((item) => item.catalogId === nameId);
  if (!entry) return [];
  const ids = new Set(entry.productIds);
  return products.filter((product) => ids.has(product.id));
}

export function generalMedicationType(product) {
  if (/subcutaneous|intravenous|intramuscular|injection/i.test(`${product.route} ${product.form}`)) return 'Injectable';
  if (/topical/i.test(product.route)) return 'Topical';
  if (/inhalation|intranasal/i.test(product.route)) return 'Inhaled';
  if (/capsule/i.test(product.form)) return 'Capsule';
  if (/oral solution|oral suspension|liquid|syrup/i.test(product.form)) return 'Oral liquid';
  if (/tablet/i.test(product.form)) return 'Tablet';
  if (/oral/i.test(product.route)) return 'Other oral';
  return 'Other';
}

export function selectMedicationProduct(previous, product) {
  return {
    ...previous,
    formulationId: product.id,
    formulationUnconfirmed: false,
    productBrandName: product.brandName,
    medicationRoute: product.route,
    medicationForm: product.form,
    specificForm: product.specificForm,
    activeIngredients: product.activeIngredients,
    form: generalMedicationType(product),
  };
}
