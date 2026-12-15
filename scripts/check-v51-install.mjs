import fs from 'node:fs';
import path from 'node:path';
const base = process.cwd();
const required = [
  'src/App.jsx', 'src/components/HomePage.jsx', 'src/components/TravelWizard.jsx',
  'src/styles/onboarding-v51.css', 'src/main.jsx',
  'public/further_type_logo_orange.svg', 'public/home-actions/medications.svg',
  'public/home-actions/access-planning.svg',
];
const missing = required.filter(file => !fs.existsSync(path.join(base, file)));
if (missing.length) {
  console.error('Missing files: ' + missing.join(', '));
  process.exit(1);
}
const read = file => fs.readFileSync(path.join(base,file),'utf8');
const logo = read('public/further_type_logo_orange.svg');
const app = read('src/App.jsx');
const home = read('src/components/HomePage.jsx');
const travel = read('src/components/TravelWizard.jsx');
const css = read('src/styles/onboarding-v51.css');
const checks = [
 [logo.includes('fill="#f04d24"'), 'Orange SVG wordmark'],
 [app.match(/further_type_logo_orange\.svg/g)?.length === 2, 'Desktop and mobile wordmark'],
 [home.includes('further_type_logo_orange.svg'), 'Home wordmark'],
 [travel.includes('further_type_logo_orange.svg'), 'Trip wizard wordmark'],
 [read('src/main.jsx').includes("import './styles/onboarding-v51.css'"), 'v51 styles import'],
 [css.includes('rgb(212 223 37 / 50%)'), 'Half-opacity #D4DF25 selection'],
 [css.includes('.med-schedule__duration > .med-schedule__section-label'), 'Schedule questions'],
 [read('public/home-actions/access-planning.svg').includes('stroke-width="4.3"'), 'Rounded medium rectangle border'],
];
const bad = checks.filter(([ok])=>!ok).map(([,message])=>message);
if (bad.length) { console.error('v51 incomplete: '+bad.join(', ')); process.exit(1); }
console.log('Further v51 preflight passed: shared orange logo, highlighted UI, schedule typography and rounded tiles.');
