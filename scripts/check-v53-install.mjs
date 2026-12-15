import fs from 'node:fs';
import path from 'node:path';
import { createHexTileLayout, orangeTilesConnected } from '../src/lib/hex-tile-layout.js';
const root = process.cwd();
const get = file => fs.readFileSync(path.join(root, file), 'utf8');
const expected = [
  'src/components/HexTileTransition.jsx',
  'src/styles/hex-tile-transition.css',
  'src/styles/onboarding-v53.css',
  'src/main.jsx',
  'public/further_type_logo_orange.svg',
  'public/home-actions/medications.svg',
];
const missing = expected.filter(file => !fs.existsSync(path.join(root, file)));
if (missing.length) {
  console.error('Missing files: ' + missing.join(', '));
  process.exit(1);
}
const css = get('src/styles/onboarding-v53.css');
const animation = get('src/components/HexTileTransition.jsx');
const logo = get('public/further_type_logo_orange.svg');
const med = get('public/home-actions/medications.svg');
const tests = [
  ['v49 double-outline hex animation', (animation.match(/stroke="#274c39"/g) || []).length === 2 && animation.includes('const BORDER =') && animation.includes('const INNER =')],
  ['existing print texture', animation.includes('hex-stamp-mask.png')],
  ['dark-green FURTHER wordmark', logo.includes('<g fill="#274c39">')],
  ['orange logo symbol', logo.includes('fill="#f04d24"')],
  ['home medications orange #F04D23', med.includes('fill="#F04D23"')],
  ['full-width mobile bottom nav', css.includes('grid-template-columns:repeat(4,minmax(0,1fr))') && css.includes('inset:auto 0 0 0!important')],
  ['bottom nav has no wordmark', css.includes('> .sidebar .brand.further-logo-button') && css.includes('display:none!important')],
  ['new stylesheet loaded last', get('src/main.jsx').includes('onboarding-v53.css')],
  ['connected path preserved', orangeTilesConnected(createHexTileLayout(390, 844, 47).tiles)],
];
const failed = tests.filter(([, passed]) => !passed).map(([label]) => label);
if (failed.length) {
  console.error('v53 verification failed: ' + failed.join(', '));
  process.exit(1);
}
console.log('v53 verified: smaller two-tone logo, full-width icon-only bottom nav, exact home orange, original v49 hex animation.');
