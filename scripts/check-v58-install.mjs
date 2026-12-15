/** Verify that the v58 Review & Export refinement is fully installed. */
import fs from 'node:fs';
import path from 'node:path';
const root = process.cwd();
const required = [
  'src/components/ReviewExport.jsx',
  'src/components/MobileMedicationWizard.jsx',
  'src/components/TravelWizard.jsx',
  'src/components/PCTGuidedMap.jsx',
  'src/styles/onboarding-v58.css',
  'src/main.jsx',
];
const missing = required.filter(file => !fs.existsSync(path.join(root, file)));
if (missing.length) {
  console.error('Missing files: ' + missing.join(', '));
  process.exit(1);
}
const read = relative => fs.readFileSync(path.join(root, relative), 'utf8');
const review = read('src/components/ReviewExport.jsx');
const css = read('src/styles/onboarding-v58.css');
const checks = [
  [review.includes('share this plan with your doctor'), 'Doctor-sharing guidance near top'],
  [review.includes('Access Stops and Pace'), 'Shorter access heading'],
  [review.includes('Your required daily pace is the average miles'), 'Shorter pace explanation'],
  [!review.includes('review-export__verification'), 'No duplicate bottom warning'],
  [!review.includes('<Compass aria-hidden') && !review.includes('<MapPinned aria-hidden'), 'No decorative section icons'],
  [review.includes('hidden={!expanded}') && review.includes('aria-expanded={expanded}'), 'Accessible stop details preserved'],
  [css.includes('width: 70px !important') && css.includes('height: 70px !important'), 'Larger badges'],
  [css.includes('white-space: nowrap;') && css.includes('min-height: 44px;'), 'Single compact, accessible details row'],
  [css.includes('text-decoration: underline !important'), 'Consistent underlined Edit actions'],
  [read('src/main.jsx').includes("import './styles/onboarding-v58.css'"), 'Final stylesheet loaded'],
];
const failures = checks.filter(([ok]) => !ok).map(([, label]) => label);
if (failures.length) {
  console.error('v58 installation check failed:\n - ' + failures.join('\n - '));
  process.exit(1);
}
console.log('Further v58 verified: doctor-sharing guidance, compact pace & stop cards, larger badges and consistent Edit links.');
