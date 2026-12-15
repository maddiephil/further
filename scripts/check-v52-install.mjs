import fs from 'node:fs';
import path from 'node:path';
import { alignedBadgeViewBox } from '../src/lib/badge-alignment.js';

const root = process.cwd();
const file = path => fs.readFileSync(path, 'utf8');
const required = [
  'src/components/MedicationBadge.jsx',
  'src/components/SvgBadgePicker.jsx',
  'src/lib/badge-artwork.js',
  'src/lib/badge-alignment.js',
  'src/styles/onboarding-v52.css',
  'src/main.jsx',
];
const missing = required.filter(relative => !fs.existsSync(path.join(root, relative)));
if (missing.length) {
  console.error('Missing v52 files: ' + missing.join(', '));
  process.exit(1);
}
const get = relative => file(path.join(root, relative));
const checks = [
  [get('src/main.jsx').includes("onboarding-v52.css"), 'v52 styles load after earlier badge rules'],
  [get('src/components/SvgBadgePicker.jsx').includes('anchoredPreview'), 'badge carousel requests anchored preview'],
  [get('src/components/MedicationBadge.jsx').includes('alignOuter: anchoredPreview'), 'badge viewBox aligned only in carousel'],
  [get('src/styles/onboarding-v52.css').includes('position:absolute !important'), 'badge anchored in a fixed-size stage'],
  [get('src/styles/onboarding-v52.css').includes('prefers-reduced-motion'), 'reduced motion respected'],
  [get('src/lib/badge-artwork.js').includes('alignedBadgeViewBox'), 'Illustrator outlines normalized'],
];
for (const name of ['lantern', 'tools', 'rope', 'bird', 'axe', 'boot', 'star']) {
  const svg = get(`src/assets/badges/${name}.svg`);
  const pathData = [...svg.matchAll(/<path\b[^>]*\bd="([^"]+)"/g)].map(match => match[1]);
  const outline = pathData.find(value => /^M(?:315\.39|318\.28),/.test(value));
  if (!outline) {
    checks.push([false, `${name} has a recognizable hex frame`]);
    continue;
  }
  const origin = /^M([0-9.]+),([0-9.]+)/.exec(outline);
  const coords = alignedBadgeViewBox(outline).split(' ').map(Number);
  const centered = Math.abs((Number(origin[1]) - coords[0]) - 245.39) < 0.001 &&
    Math.abs((Number(origin[2]) - coords[1]) - 199.44) < 0.001;
  checks.push([centered, `${name} center stays fixed`]);
}
const failed = checks.filter(([pass]) => !pass).map(([, message]) => message);
if (failed.length) {
  console.error('v52 install check failed:\n- ' + failed.join('\n- '));
  process.exit(1);
}
console.log('Further v52 verified: seven aligned badge designs and a stable fixed-size preview.');
