// Safe read-only installation preflight. Does NOT access .env or data files.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const errors=[];
const required=[
  'src/main.jsx','src/App.jsx','src/components/HomePage.jsx',
  'src/components/SvgBadgePicker.jsx','src/components/MedicationBadge.jsx',
  'src/components/PCTRouteSelector.jsx','src/components/PCTGuidedMap.jsx',
  'src/lib/badge-artwork.js','src/styles/design-tokens.css',
  'src/styles/onboarding-v35.css','src/styles/onboarding-v36.css','public/pct-map-v35.svg',
  'public/pct-map-v35.source.svg','public/textures/map-distress.png',
  'src/assets/textures/badge-distress.png',
];
for(const f of required)if(!existsSync(path.join(root,f)))errors.push(`Missing required file: ${f}`);
function walk(dir){
  for(const entry of readdirSync(dir,{withFileTypes:true})){
    const file=path.join(dir,entry.name);
    if(entry.isDirectory()){walk(file);continue;}
    if(!/\.(?:jsx?|css)$/.test(entry.name))continue;
    const txt=readFileSync(file,'utf8');
    const candidates=[...txt.matchAll(/(?:import|export)\s+(?:[^'";]+?\s+from\s+)?['"](\.[^'"]+)['"]/g)];
    for(const [,full] of candidates){
      const clean=full.split('?')[0].split('#')[0];
      const target=path.resolve(path.dirname(file),clean);
      if(![target,target+'.js',target+'.jsx',target+'.json',target+'.css',path.join(target,'index.js')].some(existsSync)){
        errors.push(`${path.relative(root,file)} imports missing ${full}`);
      }
    }
  }
}
walk(path.join(root,'src'));
if(errors.length){ console.error(errors.join('\n'));process.exitCode=1; }
else console.log(`Further v36 preflight OK — required files and relative source imports found.`);
