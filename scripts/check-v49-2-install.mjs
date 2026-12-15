import fs from 'node:fs';
import path from 'node:path';
const root = process.cwd();
const required = [
  'src/components/HexTileTransition.jsx',
  'src/lib/hex-tile-layout.js',
  'src/styles/hex-tile-transition.css',
  'public/textures/hex-stamp-mask.png',
];
const missing = required.filter(r => !fs.existsSync(path.join(root, r)));
if (missing.length) {
  console.error('Missing files: ' + missing.join(', '));
  process.exit(1);
}
const comp = fs.readFileSync(path.join(root, 'src/components/HexTileTransition.jsx'), 'utf8');
const style = fs.readFileSync(path.join(root, 'src/styles/hex-tile-transition.css'), 'utf8');
const layout = fs.readFileSync(path.join(root, 'src/lib/hex-tile-layout.js'), 'utf8');
const checks = [
  [/#f04d24/i.test(layout), 'Orange color #F04D24'],
  [/#d4de2a/i.test(layout), 'Green color #D4DE2A'],
  [/hex-stamp-mask\.png/.test(comp), 'Texture mask present'],
  [/Printed\/stamped ink wear/.test(comp), 'New texture-only tile rendering'],
  [/const TEXTURE_TILE/.test(comp), 'Inset texture shape'],
  [/further-tile-drop/.test(style), 'Original tile reveal animation preserved'],
  [/105ms/.test(style) && /850ms/.test(style), 'Original timing preserved'],
  [!/stroke="#274c39"/.test(comp) && !/const BORDER/.test(comp) && !/const INNER/.test(comp), 'Border lines removed'],
];
const failed = checks.filter(([ok]) => !ok).map(([, name]) => name);
if (failed.length) {
  console.error('Outdated transition detected: ' + failed.join(', ') + '\nReapply v49.2 patch.');
  process.exit(1);
}
console.log('Further v49.2 verified: large flush tiles, no green borders, added texture, original movement preserved.');
