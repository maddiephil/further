import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const missing=[];let count=0;
const dirs=['src','server','api'];
function walk(dirname) {
 if(!fs.existsSync(dirname))return;
 for(const e of fs.readdirSync(dirname,{withFileTypes:true})) {
  const f=path.join(dirname,e.name);
  if(e.isDirectory()){walk(f);continue;}
  if(!/\.(js|jsx|mjs|css)$/.test(f))continue;
  const code=fs.readFileSync(f,'utf8');
  for(const m of code.matchAll(/(?:import|export)\s+(?:[^'";]*?\s+from\s+)?['"](\.[^'"]+)['"]/g)){
   let spec=m[1].split('?')[0].split('#')[0];
   const target=path.resolve(path.dirname(f),spec);
   const candidates=[target,target+'.js',target+'.jsx',target+'.mjs',target+'.css',path.join(target,'index.js')];
   count++;
   if(!candidates.some(candidate=>fs.existsSync(candidate))) missing.push(`${path.relative(root,f)} -> ${spec}`);
  }
 }
}
for(const dir of dirs)walk(path.join(root,dir));
for(const required of ['src/styles/onboarding-v43.css','src/components/ReviewExport.jsx','src/components/MedicationFormulationSelect.jsx','public/pct-map-v35.svg']){
 if(!fs.existsSync(path.join(root,required)))missing.push(`Missing required file: ${required}`);
}
const routeFile=path.join(root,'src/components/PCTRouteSelector.jsx');
if(fs.existsSync(routeFile)){
 const route=fs.readFileSync(routeFile,'utf8');
 if(!route.includes('<svg className="pct-route-map__artwork"'))missing.push('Route map is missing the single combined artwork SVG.');
}
if(missing.length){console.error('v43 install check failed:\n'+missing.join('\n'));process.exit(1);}
console.log(`v43 preflight OK: ${count} local imports checked, route artwork and styles present.`);
