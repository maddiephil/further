import fs from 'node:fs';
import path from 'node:path';
const root = process.cwd();
const read = rel => fs.readFileSync(path.join(root, rel), 'utf8');
const required = [
  'src/main.jsx',
  'src/components/TravelWizard.jsx',
  'src/components/ReviewExport.jsx',
  'src/styles/onboarding-v59.css',
  'src/styles/onboarding-v58.css',
  'tests/v59-mobile-polish.test.mjs',
];
const missing = required.filter(file => !fs.existsSync(path.join(root, file)));
if (missing.length) {
  console.error('v59 files missing: ' + missing.join(', '));
  process.exit(1);
}
const main = read('src/main.jsx');
const css = read('src/styles/onboarding-v59.css');
const trip = read('src/components/TravelWizard.jsx');
const review = read('src/components/ReviewExport.jsx');
const checks = [
  [main.includes("import './styles/onboarding-v59.css';") && main.lastIndexOf('onboarding-v59.css') > main.lastIndexOf('onboarding-v58.css'), 'v59 CSS loaded after v58'],
  [css.includes(':has(.mobile-med-flow)') && css.includes('safe-area-inset-top'), 'Mobile top hardware clearance'],
  [css.includes('grid-template-columns: repeat(3, minmax(0, 1fr))'), 'Three-icon mobile navigation'],
  [css.includes('.brand.further-logo-button') && css.includes('display: flex !important'), 'Mobile bottom logo enabled on all pages'],
  [trip.includes('--pace-progress') && css.includes('#d4df25'), 'Mileage slider color'],
  [trip.includes('travel-empty-medication__heading'), 'Empty state icon and title are inline'],
  [css.includes('.med-schedule__duration > .med-schedule__section-label'), 'Schedule labels'],
  [review.includes('share this plan with your doctor') && !review.includes('Check pharmacy stock and insurance before traveling'), 'One-sentence review introduction'],
  [css.includes('margin: 8px 13px 3px !important'), 'Pace and View Details spacing'],
];
const fails = checks.filter(([ok]) => !ok).map(([, name]) => name);
if (fails.length) {
  console.error('Further v59 checks failed: ' + fails.join('; '));
  process.exit(1);
}
console.log('Further v59 verified: mobile layouts, nav, slider, schedule, notices and export spacing.');
