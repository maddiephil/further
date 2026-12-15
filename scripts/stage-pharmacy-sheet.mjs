/**
 * Pulls a published Google Sheet CSV or local CSV export into a REVIEW QUEUE.
 * Nothing from this queue is silently promoted to the trail map: for that, a
 * researcher must enter a verified trail mile and copy reviewed data to
 * data/pct-services.csv, then run npm run data:build.
 */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {readCsvObjects,toCsv,ensureHeaders} from './data-csv-utils.mjs';
import {downloadPublishedSheet} from '../server/pharmacy-handler.mjs';
const reviewHeaders=['pharmacy_id','name','address','city','state','latitude','longitude','phone','website','network_status','verified_at','verification_source','notes','trail_mile','research_review_status','review_action'];
export function stagePharmacyCsv(text){
  const {headers,rows}=readCsvObjects(text);
  ensureHeaders(headers,['pharmacy_id','name']);
  const ids=new Set();
  return rows.map((r,i)=>{
    const id=r.pharmacy_id.trim(),name=r.name.trim();
    if(!id||!name||ids.has(id))throw Error(`Sheet row ${i+2}: blank or duplicate pharmacy ID/name`);
    ids.add(id);
    const location= r.trail_mile?.trim()||'';
    const mileNumber=Number(location);
    const hasMile=location!==''&&Number.isFinite(mileNumber)&&mileNumber>=0&&mileNumber<=2700;
    const coordsPresent=Boolean(r.latitude?.trim()&&r.longitude?.trim());
    const checks=[...(!hasMile?['research PCT trail access mile']:[]),...(!coordsPresent?['verify coordinates']:[]),'confirm address, pharmacy status, hours and access','individually verify prescription pickup and shipment acceptance'];
    return Object.fromEntries(reviewHeaders.map(h=>[h,
      h==='research_review_status'?'needs_review':h==='review_action'?checks.join('; '):r[h]||'']));
  });
}
export async function getSheetCsv(sheetUrl,request=globalThis.fetch){
  return downloadPublishedSheet(sheetUrl,request);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
  const args=process.argv.slice(2);
  const inputArg=args.find(x=>x.startsWith('--file='));
  let csv='';
  try{
    if(inputArg)csv=fs.readFileSync(inputArg.slice('--file='.length),'utf8');
    else if(process.env.PHARMACY_CSV_URL)csv=await getSheetCsv(process.env.PHARMACY_CSV_URL);
    else throw Error('Pass --file=path/to/export.csv OR set PHARMACY_CSV_URL to a published Google Sheets CSV export URL.');
    const queue=stagePharmacyCsv(csv);
    const out=new URL('../reports/pharmacy-sheet-review.csv',import.meta.url);
    fs.mkdirSync(new URL('../reports/',import.meta.url),{recursive:true});
    fs.writeFileSync(out,toCsv(queue,reviewHeaders));
    console.log(`Wrote ${queue.length} pharmacy review rows to reports/pharmacy-sheet-review.csv.`);
    console.log('The access map is UNCHANGED; review candidates and their trail miles before adding to data/pct-services.csv.');
  }catch(e){console.error(e.message);process.exitCode=1;}
}
