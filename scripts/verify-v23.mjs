/** Run: node scripts/verify-v23.mjs  — checks that the v23 integration files are present. */
import fs from 'node:fs';
import path from 'node:path';
const required=[
  'src/components/PCTGuidedMap.jsx','src/components/PCTRouteSelector.jsx',
  'src/components/HomePage.jsx','src/components/TravelWizard.jsx',
  'src/components/AccessPlanningWizard.jsx','src/styles/pct-guided-map.css',
  'src/styles/pct-route-selector.css','src/styles/home.css',
  'src/data/pct-route-points.json','src/data/pct-candidate-services.json',
  'src/data/pct-trail-path.js','src/lib/pct-guided-options.js',
  'public/pct-map-v23.png'
];
let failed=false;
for(const file of required){const ok=fs.existsSync(file);console.log(`${ok?'PASS':'MISSING'} ${file}`);if(!ok)failed=true;}
const app=fs.readFileSync('src/App.jsx','utf8');
const access=fs.readFileSync('src/components/AccessPlanningWizard.jsx','utf8');
const travel=fs.readFileSync('src/components/TravelWizard.jsx','utf8');
for(const [label,ok] of [
 ['App connects Home page',app.includes('<HomePage')],
 ['App connects guided access planning',app.includes('<AccessPlanningWizard')],
 ['App supports checkpoint selections',app.includes('onChooseCheckpointStop={chooseCheckpointStop}')],
 ['Access page renders PCT guided map',access.includes('<PCTGuidedMap')],
 ['Your Trip renders draggable PCT route selector',travel.includes('<PCTRouteSelector')],
]){console.log(`${ok?'PASS':'CHECK'} ${label}`);if(!ok)failed=true;}
if(failed){console.error('\nAt least one v23 integration point is missing; compare your project with the reference before running the app.');process.exitCode=1;}
else console.log('\nV23 files and integration hooks detected. Next: npm run build.');
