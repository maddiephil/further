import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const required = [
  'src/App.jsx',
  'src/components/HexTileTransition.jsx',
  'src/lib/hex-tile-layout.js',
  'src/lib/rounded-hexagon.js',
  'src/styles/hex-tile-transition.css',
  'public/textures/hex-stamp-mask.png',
];
const missing = required.filter(rel => !fs.existsSync(path.join(root, rel)));
if (missing.length) {
  console.error('Missing transition dependencies:\n' + missing.map(rel => `  - ${rel}`).join('\n'));
  process.exitCode = 1;
} else {
  const layout = fs.readFileSync(path.join(root, 'src/lib/hex-tile-layout.js'), 'utf8');
  const jsx = fs.readFileSync(path.join(root, 'src/components/HexTileTransition.jsx'), 'utf8');
  const checks = [
    ['orange #F04D24', layout.includes('#f04d24')],
    ['green #D4DE2A', layout.includes('#d4de2a')],
    ['flush tile geometry', layout.includes('const stepX = tileWidth') && layout.includes('const stepY = radius * 1.5')],
    ['rounded stamp artwork', jsx.includes('hex-stamp-mask.png') && jsx.includes('FULL_TILE')],
    ['App still renders the transition', fs.readFileSync(path.join(root, 'src/App.jsx'), 'utf8').includes('<HexTileTransition')],
  ];
  for (const [name, ok] of checks) console.log(`${ok ? '✓' : '✗'} ${name}`);
  if (checks.some(([,ok]) => !ok)) process.exitCode = 1;
  else console.log('v48 transition install check passed.');
}
