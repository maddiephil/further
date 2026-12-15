// Further v34.1: add the user-supplied rough print texture to WATER ONLY.
// Run after replacing public/textures/map-distress.png:
//   node scripts/build-map-texture.mjs
// Keep public/pct-map-v34.source.svg as the untextured editable map.
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const base = await readFile(path.join(projectRoot, 'public/pct-map-v34.source.svg'), 'utf8');
const texture = await readFile(path.join(projectRoot, 'public/textures/map-distress.png'));
const needle = '<rect width="1887.13" height="2236.12" fill="#256485"/>';
if (!base.includes(needle)) throw new Error('Map background changed. Check the source SVG before applying the texture.');
const uri = `data:image/png;base64,${texture.toString('base64')}`;
const pattern = `
  <!-- Water texture is UNDER the opaque land, trail and labels. -->
  <defs><pattern id="further-water-grain" patternUnits="userSpaceOnUse" width="700" height="394">
    <image x="0" y="0" width="700" height="394" href="${uri}" preserveAspectRatio="none"/>
  </pattern></defs>
  <rect width="1887.13" height="2236.12" fill="url(#further-water-grain)" opacity="0.11" pointer-events="none"/>`;
const compiled = base.replace(needle, needle + pattern);
await writeFile(path.join(projectRoot, 'public/pct-map-v34.svg'), compiled);
console.log('Rebuilt public/pct-map-v34.svg with water-only print texture.');
