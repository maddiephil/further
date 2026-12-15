/**
 * Builds the existing access-map JSON from the editable PCT services CSV.
 * Audit status means the researcher reviewed an entry, NOT that a pharmacy
 * is open, in-network, has medication in stock, or agrees to hold shipments.
 * Run after reviewing edits: npm run data:build
 */
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { readCsvObjects, ensureHeaders } from './data-csv-utils.mjs';
const inputPath = fileURLToPath(new URL('../data/pct-services.csv', import.meta.url));
const outputPath = fileURLToPath(new URL('../src/data/pct-candidate-services.json', import.meta.url));
const required = ['id','mile','town','state','type','name','address','chain','source_note','research_review_status','research_reviewed_at','source_url'];
export function compileServices(text) {
  const {headers,rows} = readCsvObjects(text);
  ensureHeaders(headers,required);
  if (!rows.length) throw Error('Refusing to replace the access map with an empty CSV');
  const ids = new Set();
  return rows.map((r,index) => {
    const line=index+2;
    const id=r.id.trim(); const mile=Number(r.mile);
    if (!id || ids.has(id)) throw Error(`Row ${line}: blank or duplicate service ID ${id}`);
    ids.add(id);
    if (!Number.isFinite(mile) || mile<0 || mile>2700) throw Error(`Row ${line}: invalid PCT trail mile`);
    if (!r.town.trim() || !r.state.match(/^[A-Za-z]{2}$/) || !r.name.trim()) throw Error(`Row ${line}: missing town, state or service name`);
    if (!['pharmacy','post_office','mail_host'].includes(r.type)) throw Error(`Row ${line}: unsupported service type ${r.type}`);
    if (!['yes','no'].includes(r.chain.trim().toLowerCase())) throw Error(`Row ${line}: chain must be yes/no`);
    if (!['research_approved','needs_review'].includes(r.research_review_status.trim())) throw Error(`Row ${line}: research_review_status must be research_approved or needs_review`);
    if (r.source_url && !/^https:\/\//.test(r.source_url)) throw Error(`Row ${line}: source_url must be HTTPS`);
    const loc = {};
    if (r.latitude?.trim() || r.longitude?.trim()) {
      const lat=Number(r.latitude),long=Number(r.longitude);
      if (!r.latitude.trim() || !r.longitude.trim() || !Number.isFinite(lat) || !Number.isFinite(long) || Math.abs(lat)>90 || Math.abs(long)>180) throw Error(`Row ${line}: invalid location coordinates`);
      loc.latitude=lat;loc.longitude=long;
    }
    return {
      id,mile,town:r.town.trim(),state:r.state.toUpperCase(),type:r.type,
      name:r.name.trim(),address:r.address.trim(),chain:r.chain.trim().toLowerCase()==='yes',
      sourceNote:r.source_note.trim(),sourceUrl:r.source_url.trim(),
      researchReviewStatus:r.research_review_status.trim(),researchReviewedAt:r.research_reviewed_at.trim(),
      // Explicitly unknown unless specifically documented; research approval alone is insufficient.
      pharmacyNetwork:r.pharmacy_network?.trim()||'Unknown',
      prescriptionPickupVerified:r.prescription_pickup_verified?.trim()==='yes',
      shipmentAcceptanceVerified:r.shipment_acceptance_verified?.trim()==='yes',
      lastLiveCheck:r.last_live_check?.trim()||'',
      ...loc,
    };
  });
}
if (process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const results=compileServices(fs.readFileSync(inputPath,'utf8'));
    fs.writeFileSync(outputPath,JSON.stringify(results,null,2)+'\n');
    const pharmacies=results.filter(s=>s.type==='pharmacy');
    console.log(`Updated map JSON: ${results.length} services (${pharmacies.length} pharmacies).`);
    console.log(`${pharmacies.filter(s=>!s.address).length} pharmacies have no address. Research-approved is NOT live verified.`);
  } catch(e){console.error(e.message);process.exitCode=1;}
}
