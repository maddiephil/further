/** Shared utilities for researcher-reviewed CSV data. No dependencies needed. */
import { readCsvObjects } from '../src/lib/csv-reader.js';
export { readCsvObjects };
export function quoteCsv(value) {
  const s = String(value ?? '');
  return /[",\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
}
export function toCsv(rows, headers) {
  return [headers.join(','), ...rows.map(row => headers.map(h => quoteCsv(row[h])).join(','))].join('\n') + '\n';
}
export function validDate(v) {
  if (!/^\d{4}-\d\d-\d\d$/.test(String(v || ''))) return false;
  return !Number.isNaN(Date.parse(`${v}T00:00:00Z`));
}
export function ensureHeaders(headers, required) {
  const missing = required.filter(x=>!headers.includes(x));
  if (missing.length) throw Error(`CSV is missing required columns: ${missing.join(', ')}`);
}
