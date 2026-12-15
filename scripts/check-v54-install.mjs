import fs from 'node:fs';
import path from 'node:path';
const root = process.cwd();
const file = relative => fs.readFileSync(path.join(root, relative), 'utf8');
const badge = file('src/components/MedicationBadge.jsx');
const css = file('src/styles/onboarding-v52.css');
const picker = file('src/components/SvgBadgePicker.jsx');
const checks = [
  ['stable preloaded preview', /function BadgePreviewImage/.test(badge) && /preloader\.decode\(\)/.test(badge)],
  ['no forced SVG remount', !/key=\{anchoredPreview/.test(badge)],
  ['no artwork fade or animation', /animation:none !important/.test(css) && /transition:none !important/.test(css) && !/@keyframes further-badge-artwork-appear/.test(css)],
  ['fixed badge position retained', /position:absolute !important/.test(css) && /object-position:50% 50% !important/.test(css)],
  ['badge picker unchanged', /Previous badge design/.test(picker) && /Next badge design/.test(picker)],
];
const failed = checks.filter(([, okay]) => !okay).map(([name]) => name);
if (failed.length) {
  console.error('Further v54 check failed: ' + failed.join(', '));
  process.exit(1);
}
console.log('Further v54 verified: badge swaps without fade/remount; alignment and carousel controls preserved.');
