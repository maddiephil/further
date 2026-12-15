import fs from 'node:fs';
import path from 'node:path';
const root = process.cwd();
const read = rel => fs.readFileSync(path.join(root,rel),'utf8');
try {
  const v51=read('src/styles/onboarding-v51.css');
  const v53=read('src/styles/onboarding-v53.css');
  const main=read('src/main.jsx');
  const trip=read('src/components/TravelWizard.jsx');
  if (!/--further-selected-lime:\s*rgb\(212 223 37 \/ 50%\)/.test(v51)
    || !/\.travel-page--medications \.travel-medication-row:hover/.test(v53)
    || !/background-color:\s*var\(--further-selected-lime/.test(v53)
    || !/medicines\.map\(\(medicine\).*|travel-medication-row/.test(trip)
    || main.indexOf('onboarding-v53.css') < main.indexOf('onboarding-v49.css')) {
    throw new Error('The selected-lime access tile rule is missing or overridden.');
  }
  console.log('Further v55 verified: Enbrel Access uses the existing 50% #D4DF25 highlight fill.');
} catch(err) { console.error(err.message); process.exit(1); }
