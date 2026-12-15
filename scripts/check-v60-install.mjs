import fs from 'node:fs';
import path from 'node:path';
const root = process.cwd();
const mainPath = path.join(root, 'src/main.jsx');
const cssPath = path.join(root, 'src/styles/onboarding-v60-desktop.css');
const missing = [mainPath, cssPath].filter(file => !fs.existsSync(file));
if (missing.length) {
  console.error('v60 installation incomplete; missing: ' + missing.join(', '));
  process.exit(1);
}
const main = fs.readFileSync(mainPath, 'utf8');
const css = fs.readFileSync(cssPath, 'utf8');
const checks = [
  [main.includes("import './styles/onboarding-v60-desktop.css';"), 'Desktop stylesheet imported'],
  [main.indexOf('onboarding-v60-desktop.css') > main.indexOf('onboarding-v59.css'), 'v60 imported after v59'],
  [css.includes('@media screen and (min-width: 1024px)'), 'Desktop-only stylesheet'],
  [css.includes('rgb(212 223 37 / 16%)'), 'Translucent #D4DF25 desktop Home background'],
  [css.includes('.svg-badge-picker > .svg-badge-picker__carousel'), 'Badge left / controls right layout'],
  [css.includes('.pct-route-selector .pct-route-fields'), 'Route map / selectors split layout'],
  [css.includes('guided-desktop-map-layout'), 'Access map / details split layout'],
  [css.includes('.topbar .topbar-meta'), 'Prototype status hidden'],
  [css.includes('.sidebar .sidebar-quote'), 'Sidebar tagline hidden'],
];
const failed = checks.filter(([ok]) => !ok).map(([, label]) => label);
if (failed.length) {
  console.error('v60 verification failed: ' + failed.join(', '));
  process.exit(1);
}
console.log('Further v60 verified: desktop layout, Home stickers, maps, badges and sidebar updated.');
