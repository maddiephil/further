/** Public DailyMed label metadata lookup, NOT a treatment recommendation. */
const DAILYMED = 'https://dailymed.nlm.nih.gov/dailymed/services/v2/spls.json';
function response(res,status,body) {
  res.statusCode=status;
  res.setHeader('Content-Type','application/json; charset=utf-8');
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.end(JSON.stringify(body));
}
export function parseDailyMedCandidates(json) {
  const records=Array.isArray(json?.data)?json.data:Array.isArray(json?.data?.spl)?json.data.spl:(json?.data?.spl?[json.data.spl]:[]);
  return records.filter(x=>/^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i.test(x.setid||''))
    .map(x=>({setId:x.setid,title:String(x.title||''),publishedDate:String(x.published_date||''),labelVersion:String(x.spl_version||''),
      url:`https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=${x.setid}`}));
}
export async function handleMedicationEvidence(req,res,{request=globalThis.fetch}={}) {
  if(req.method!=='GET')return response(res,405,{error:'Only GET supported'});
  const u=new URL(req.url||'/','http://localhost');
  if(u.searchParams.get('action')==='health')return response(res,200,{source:'DailyMed/NLM',requiresApiKey:false,medicationStorageAutomaticallyVerified:false});
  if((u.searchParams.get('action')||'search')!=='search')return response(res,400,{error:'Unsupported action'});
  const name=String(u.searchParams.get('name')||'').trim();
  if(name.length<3||name.length>80 || /[<>]/.test(name))return response(res,400,{error:'Enter a medication name of 3–80 characters'});
  try{
    const url=new URL(DAILYMED);url.searchParams.set('drug_name',name);url.searchParams.set('pagesize','12');
    const data=await request(url,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(12000)});
    if(!data.ok)throw Error('Official label lookup unavailable');
    return response(res,200,{
      candidates:parseDailyMedCandidates(await data.json()),
      source:{publisher:'US National Library of Medicine — DailyMed',url:'https://dailymed.nlm.nih.gov/dailymed/app-support-web-services.cfm',checkedAt:new Date().toISOString()},
      note:'Possible official labels only. Confirm exact brand, strength, dosage form, packaging, and current handling instructions before editing medication CSV. No storage or clinical approval is inferred.'
    });
  }catch{return response(res,503,{error:'DailyMed is unavailable. Use the source link in the medication CSV to verify the label manually.'});}
}
