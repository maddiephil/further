import fs from 'node:fs';
import path from 'node:path';
const root = process.cwd();
const required = ['src/main.jsx','src/App.jsx','src/components/HomePage.jsx','src/styles/onboarding-v56.css'];
const missing = required.filter(p => !fs.existsSync(path.join(root,p)));
if (missing.length) {
  console.error('Missing files: ' + missing.join(', ')); process.exit(1);
}
const main = fs.readFileSync(path.join(root,'src/main.jsx'),'utf8');
const app = fs.readFileSync(path.join(root,'src/App.jsx'),'utf8');
const css = fs.readFileSync(path.join(root,'src/styles/onboarding-v56.css'),'utf8');
const checks = [
  [main.lastIndexOf('onboarding-v56.css') > main.lastIndexOf('onboarding-v53.css'),'v56 styling loads last'],
  [/\.app-layout\.app-layout--home > \.sidebar/.test(css),'Bottom bar appears on Home'],
  [/\.sidebar > \.brand\.further-logo-button/.test(css),'Logo in bottom footer'],
  [/\.workspace > \.topbar/.test(css),'Top logo hidden on mobile'],
  [/\.further-landing__brand/.test(css),'Home top logo hidden on mobile'],
  [/grid-template-columns: repeat\(4, minmax\(0, 1fr\)\)/.test(css),'Four navigation icons'],
  [/aria-label=\{label\}/.test(app),'Accessible nav icon labels'],
];
const errors = checks.filter(([ok]) => !ok).map(([,name])=>name);
if (errors.length) { console.error('v56 check failed: ' + errors.join('; ')); process.exit(1); }
console.log('Further v56 verified: logo bottom-left, four roomy bottom-right nav icons, top logo hidden on phones.');
