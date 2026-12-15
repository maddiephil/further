import fs from 'node:fs';
import path from 'node:path';
const root=process.cwd();
const required = ['src/components/InsuranceProfileFields.jsx', 'src/components/TravelWizard.jsx', 'src/components/PCTGuidedMap.jsx', 'src/components/ReviewExport.jsx', 'src/main.jsx', 'src/styles/onboarding-v49.css', 'public/pct-map-v45.svg', 'tests/v38-route-trip-pace.test.mjs', 'tests/v49-compact-design.test.mjs'];
const missing=required.filter(rel=>!fs.existsSync(path.join(root,rel)));
if(missing.length){console.error('Missing v49 files:\n'+missing.join('\n'));process.exitCode=1;}
else {
 const src=fs.readFileSync(path.join(root,'src/main.jsx'),'utf8');
 const css=fs.readFileSync(path.join(root,'src/styles/onboarding-v49.css'),'utf8');
 const art=fs.readFileSync(path.join(root,'public/pct-map-v45.svg'),'utf8');
 if(!src.includes("onboarding-v49.css")||!css.includes('pct-route-fields')||!art.includes('further-v49-water-stamp')){
   console.error('Incomplete v49 update. Re-run the merge installer.');process.exitCode=1;
 } else console.log('v49 installation check passed. Run npm test and npm run build next.');
}
