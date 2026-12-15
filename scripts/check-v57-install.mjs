import fs from 'node:fs';
import path from 'node:path';
const root = process.cwd();
const text = relative => fs.readFileSync(path.join(root, relative), 'utf8');
const files = ['index.html', 'src/App.jsx', 'src/main.jsx', 'src/components/TravelWizard.jsx', 'src/styles/onboarding-v56.css', 'src/styles/onboarding-v57.css'];
const missing = files.filter(p => !fs.existsSync(path.join(root, p)));
if (missing.length) {
  console.error('Missing required files: ' + missing.join(', '));
  process.exit(1);
}
const app = text('src/App.jsx');
const main = text('src/main.jsx');
const trip = text('src/components/TravelWizard.jsx');
const css = text('src/styles/onboarding-v57.css');
const checks = [
  ['Three icon nav and logo-as-Home', /const STEPS\s*=\s*\[\s*\{ id: 'medications'/.test(app) && /repeat\(3,/.test(css)],
  ['v57 stylesheet loaded', /onboarding-v57\.css/.test(main)],
  ['iOS hardware safe-area support', /viewport-fit=cover/.test(text('index.html')) && /safe-area-inset-top/.test(css) && /safe-area-inset-bottom/.test(css)],
  ['Compact bottom scroll space', /travel-bottom-actions/.test(css) && /wizard-actions/.test(css)],
  ['Estimated mileage wording', /Estimated mileage per day\?/.test(trip)],
  ['Inline trip name beside Edit', /className="travel-trip-overview__top"\s*>\s*<strong>\{trip\.trail\}<\/strong>\s*<button/.test(trip)],
  ['Compact trip overview styling', /travel-trip-overview__top > button/.test(css) && /padding: 13px 15px/.test(css)],
];
const failed = checks.filter(([, ok]) => !ok).map(([name]) => name);
if (failed.length) {
  console.error('v57 installation incomplete: ' + failed.join(', '));
  process.exit(1);
}
console.log('Further v57 verified: three-icon footer, mobile safe areas, compact page endings and trip card.');
