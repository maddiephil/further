/**
 * Re-run this when you export an updated research CSV from Google Sheets:
 *   node scripts/audit-medications.mjs
 *
 * This validates structural quality, NOT clinical correctness of drug labels.
 */
import fs from 'node:fs';
import { parseMedicationData } from '../src/lib/medications.js';
const text=fs.readFileSync(new URL('../public/medications.csv',import.meta.url),'utf8');
const {products, catalog, summary}=parseMedicationData(text);
const ids=products.map((p)=>p.id);
const noSource=products.filter((p)=>!p.sourceUrl.startsWith('https://'));
const noRoute=products.filter((p)=>!p.route);
const incomplete=products.filter((p)=>!p.standardStorage);
const requiresReview=products.filter((p)=>!p.isApproved);
console.log('Further medication research audit');
console.table({
  formulations:summary.total,
  uniqueSearchNames:catalog.length,
  recordsApprovedForPlanning:summary.approved,
  noStorageClassification:incomplete.length,
  pendingFinalReview:requiresReview.length,
  missingSecureSourceUrls:noSource.length,
  missingRoutes:noRoute.length,
  missingRxCuis:products.filter((p)=>!p.rxcui).length,
});
if(new Set(ids).size!==ids.length || noSource.length || noRoute.length) {
  console.error('Structural issues identified. Review the CSV before publishing.');
  process.exitCode=1;
}
console.log('Research statuses are not patient-specific verification. Always check labels and source dates.');
