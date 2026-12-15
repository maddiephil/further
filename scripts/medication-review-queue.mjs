/**
 * Generates a safe, reproducible medication label review queue from the
 * existing CSV. Does NOT fill in missing RxCUIs or overwrite storage advice.
 * Optional --online looks up publication metadata for known DailyMed Set IDs.
 */
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { readCsvObjects, toCsv, ensureHeaders } from './data-csv-utils.mjs';
const src = new URL('../public/medications.csv',import.meta.url);
const dest = new URL('../reports/medication-label-review.csv',import.meta.url);
const fields=['id','brand_name','generic_name','medication_form','specific_form','rxcui','review_status','daily_med_setid','source_url','latest_label_title','label_published_date','label_version','label_lookup_status','review_action'];
export function sourceSetId(value) {
  try {
    const u=new URL(value); if(!['dailymed.nlm.nih.gov','www.dailymed.nlm.nih.gov'].includes(u.hostname)) return '';
    const id=u.searchParams.get('setid') || '';
    return /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id)?id:'';
  }catch{return '';}
}
export async function labelMetadata(setid, request=globalThis.fetch) {
  const u=new URL('https://dailymed.nlm.nih.gov/dailymed/services/v2/spls.json');
  u.searchParams.set('setid',setid);u.searchParams.set('pagesize','5');
  const res=await request(u,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(12000)});
  if(!res.ok) throw Error(`DailyMed HTTP ${res.status}`);
  const json=await res.json();
  const raw=Array.isArray(json.data)?json.data:(json.data?.spl ? (Array.isArray(json.data.spl)?json.data.spl:[json.data.spl]) : []);
  const item=raw.find(x=>x.setid?.toLowerCase()===setid.toLowerCase());
  if(!item)return null;
  return {title:item.title||'',published:item.published_date||'',version:item.spl_version||''};
}
export async function createReviewQueue(text,{online=false,request=globalThis.fetch,maxLookups=25}={}){
  const {headers,rows}=readCsvObjects(text);
  ensureHeaders(headers,['id','generic_name','brand_name','medication_form','specific_form','rxcui','review_status','source_url']);
  const cache=new Map();
  const queue=[];
  for(const row of rows){
    const setid=sourceSetId(row.source_url);
    let lookup='NOT_LOOKED_UP',label=null;
    if(online && setid){
      if(!cache.has(setid)){
        if(cache.size>=maxLookups)cache.set(setid,{lookup:'LOOKUP_LIMIT_REACHED',label:null});
        else try {cache.set(setid,{lookup:'FETCHED',label:await labelMetadata(setid,request)});}
        catch {cache.set(setid,{lookup:'API_UNAVAILABLE',label:null});}
      }
      ({lookup,label}=cache.get(setid));
      if(lookup==='FETCHED'&&!label)lookup='LABEL_NOT_FOUND';
    }
    queue.push({
      id:row.id,brand_name:row.brand_name,generic_name:row.generic_name,
      medication_form:row.medication_form,specific_form:row.specific_form,
      rxcui:row.rxcui,review_status:row.review_status,daily_med_setid:setid,
      source_url:row.source_url,latest_label_title:label?.title||'',label_published_date:label?.published||'',label_version:label?.version||'',
      label_lookup_status:lookup,
      review_action:[!row.rxcui?'Match exact RxNorm strength/form':'',!setid?'Locate official formulation-specific label':'','Verify storage, excursion period, discard, protections against the current product label','Clinical/product review required'].filter(Boolean).join('; '),
    });
  }
  return queue;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  const online=process.argv.includes('--online');
  const limitarg=process.argv.find(s=>s.startsWith('--limit='));
  const maxLookups=limitarg?Number(limitarg.split('=')[1]):25;
  const queue=await createReviewQueue(fs.readFileSync(src,'utf8'),{online,maxLookups});
  fs.mkdirSync(new URL('../reports/',import.meta.url),{recursive:true});
  fs.writeFileSync(dest,toCsv(queue,fields));
  console.log(`Wrote ${queue.length} medication review rows to reports/medication-label-review.csv`);
  console.log(`No medication storage data or clinical approval status was modified.${online?' DailyMed publication metadata was checked where possible.':''}`);
}
