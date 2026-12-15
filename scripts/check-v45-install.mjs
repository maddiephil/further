/** File-by-file preflight for the Further v45 hex-path and map-texture patch. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const errors = [];
let importsChecked = 0;
function walk(folder) {
  if (!fs.existsSync(folder)) return;
  for (const item of fs.readdirSync(folder, { withFileTypes: true })) {
    const filename = path.join(folder, item.name);
    if (item.isDirectory()) { walk(filename); continue; }
    if (!/\.(?:js|jsx|mjs|css)$/.test(item.name)) continue;
    const source = fs.readFileSync(filename, 'utf8');
    for (const match of source.matchAll(/(?:import|export)\s+(?:[^'";]*?\s+from\s+)?['"](\.[^'"]+)['"]/g)) {
      const relative = match[1].split('?')[0].split('#')[0];
      const base = path.resolve(path.dirname(filename), relative);
      const candidates = [base,base+'.js',base+'.jsx',base+'.mjs',base+'.css',path.join(base,'index.js')];
      importsChecked++;
      if (!candidates.some(p=>fs.existsSync(p))) errors.push(`Missing import: ${path.relative(root,filename)} -> ${relative}`);
    }
  }
}
for (const folder of ['src','api','server']) walk(path.join(root,folder));
const required = [
  'src/lib/hex-tile-layout.js',
  'src/components/HexTileTransition.jsx',
  'src/styles/hex-tile-transition.css',
  'src/components/PCTRouteSelector.jsx',
  'src/components/PCTGuidedMap.jsx',
  'public/pct-map-v45.svg',
  'public/textures/hex-stamp-mask.png',
  'public/textures/land-stamp-mask.png',
  'public/textures/water-stamp-mask.png',
  'scripts/build-v45-map-textures.mjs',
];
for (const filename of required) if (!fs.existsSync(path.join(root,filename))) errors.push('Missing required v45 file: '+filename);
if (fs.existsSync(path.join(root,'src/components/PCTRouteSelector.jsx')) &&
    !fs.readFileSync(path.join(root,'src/components/PCTRouteSelector.jsx'),'utf8').includes('pct-map-v45.svg'))
  errors.push('Route planner does not reference the v45 textured map.');
if (fs.existsSync(path.join(root,'src/components/PCTGuidedMap.jsx')) &&
    !fs.readFileSync(path.join(root,'src/components/PCTGuidedMap.jsx'),'utf8').includes('pct-map-v45.svg'))
  errors.push('Guided access planner does not reference the v45 textured map.');
if (errors.length) { console.error('Further v45 preflight FAILED:\n'+errors.join('\n')); process.exit(1); }
console.log(`Further v45 preflight OK: ${importsChecked} local imports checked; map and stamp assets present.`);
