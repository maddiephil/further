import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const errors = [];
let importsChecked = 0;
function walk(directory) {
  if (!fs.existsSync(directory)) return;
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) { walk(file); continue; }
    if (!/\.(?:js|jsx|mjs|css)$/.test(file)) continue;
    const contents = fs.readFileSync(file, 'utf8');
    for (const match of contents.matchAll(/(?:import|export)\s+(?:[^'";]*?\s+from\s+)?['"](\.[^'"]+)['"]/g)) {
      const specifier = match[1].split('?')[0].split('#')[0];
      const destination = path.resolve(path.dirname(file), specifier);
      importsChecked++;
      const possibilities = [destination, `${destination}.js`, `${destination}.jsx`, `${destination}.mjs`, `${destination}.css`, path.join(destination, 'index.js')];
      if (!possibilities.some(candidate => fs.existsSync(candidate))) {
        errors.push(`Missing import: ${path.relative(root, file)} -> ${specifier}`);
      }
    }
  }
}
for (const dir of ['src', 'server', 'api']) walk(path.join(root, dir));
for (const required of [
  'src/components/HomePage.jsx',
  'src/components/HexTileTransition.jsx',
  'src/styles/home.css',
  'src/styles/hex-tile-transition.css',
  'public/home-actions/medications.svg',
  'public/home-actions/route.svg',
  'public/home-actions/access-planning.svg',
  'public/health_medaccess_design_logo.svg',
]) {
  if (!fs.existsSync(path.join(root, required))) errors.push(`Missing required file: ${required}`);
}
const routeSvg = path.join(root,'public/home-actions/route.svg');
const accessSvg = path.join(root,'public/home-actions/access-planning.svg');
if (fs.existsSync(routeSvg) && !fs.readFileSync(routeSvg,'utf8').includes('fill="#6EC6F0" fill-opacity="0.5"')) errors.push('Route hexagon needs the 50% light blue SVG fill');
if (fs.existsSync(accessSvg) && !fs.readFileSync(accessSvg,'utf8').includes('fill="#D6DE50" fill-opacity="0.5"')) errors.push('Access tile needs the 50% light green SVG fill');
if (errors.length) {
  console.error(`Further v44 preflight FAILED:\n${errors.join('\n')}`);
  process.exit(1);
}
console.log(`Further v44 preflight OK: ${importsChecked} local imports checked; home artwork and transition assets present.`);
