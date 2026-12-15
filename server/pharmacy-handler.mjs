/** Server-only gateway for an optional researcher-maintained Google Sheet. */
const HEADERS = ['pharmacy_id','name','latitude','longitude'];
export function isAllowedPharmacySheetUrl(value){
  try{
    const u=new URL(value);
    return u.protocol==='https:' && u.hostname==='docs.google.com' &&
      /^\/spreadsheets\/d\/(?:e\/)?[^/]+\/(?:export|pub)$/.test(u.pathname) &&
      ((u.pathname.endsWith('/export')&&u.searchParams.get('format')==='csv') ||
       (u.pathname.endsWith('/pub')&&u.searchParams.get('output')==='csv'));
  }catch{return false;}
}
/** Google CSV exports can redirect to a Googleusercontent download host. */
export async function downloadPublishedSheet(sheetUrl,request=globalThis.fetch){
  if(!isAllowedPharmacySheetUrl(sheetUrl))throw Error('Invalid published Google CSV export URL');
  let target = new URL(sheetUrl);
  for(let hop=0;hop<4;hop++){
    const res=await request(target,{headers:{Accept:'text/csv'},redirect:'manual',signal:AbortSignal.timeout(12000)});
    if([301,302,303,307,308].includes(res.status)){
      const dest=res.headers?.get?.('location');
      if(!dest)throw Error('Missing Google export redirect');
      const next=new URL(dest,target);
      const googleDownload=next.hostname==='docs.google.com'||next.hostname==='googleusercontent.com'||next.hostname.endsWith('.googleusercontent.com');
      if(next.protocol!=='https:'||!googleDownload)throw Error('Google export redirected outside permitted hosts');
      target=next;continue;
    }
    if(!res.ok)throw Error(`CSV export HTTP ${res.status}`);
    const csv=await res.text();
    if(csv.length>2_000_000||/<html[\s>]/i.test(csv.slice(0,300)))throw Error('Expected CSV, received HTML or oversized content');
    return csv;
  }
  throw Error('Too many Google CSV export redirects');
}
function send(res,status,body,contentType='text/plain; charset=utf-8'){
  res.statusCode=status;
  res.setHeader('Content-Type',contentType);
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Content-Type-Options','nosniff');
  res.end(body);
}
export async function handlePharmacySheet(req,res,{sheetUrl=process.env.PHARMACY_CSV_URL || '',request=globalThis.fetch}={}){
  if(req.method!=='GET')return send(res,405,'Only GET supported');
  if(!sheetUrl)return send(res,503,'Pharmacy sheet not configured. Set PHARMACY_CSV_URL to a published Google Sheets CSV export URL.');
  if(!isAllowedPharmacySheetUrl(sheetUrl))return send(res,500,'Invalid PHARMACY_CSV_URL; expected a public Google Sheets CSV export endpoint.');
  try{
    const csv=await downloadPublishedSheet(sheetUrl,request);
    const header=csv.replace(/^\uFEFF/,'').split(/\r?\n/,1)[0].split(',').map(x=>x.trim().toLowerCase());
    if(HEADERS.some(x=>!header.includes(x)))throw Error('Missing required pharmacy sheet columns');
    return send(res,200,csv,'text/csv; charset=utf-8');
  }catch{
    return send(res,502,'Unable to load a valid public pharmacy CSV export. Check sharing permissions, sheet URL and required columns.');
  }
}
