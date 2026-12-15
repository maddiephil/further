// Rebuild the map from the user-supplied 3-layer SVG and water-only texture.
// Usage: node scripts/build-map-texture-v35.mjs
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = await readFile(path.join(root, 'public/pct-map-v35.source.svg'), 'utf8');
const texture = await readFile(path.join(root, 'public/textures/map-distress.png'));
const needle = '<rect x="-200" y="-140" width="2300" height="2520" fill="#256485"/>';
if (!source.includes(needle)) throw new Error('Missing ocean layer from pct-map-v35.source.svg');
const uri = `data:image/png;base64,${texture.toString('base64')}`;
const overlay = `
  <defs><pattern id="further-water-grain-v35" patternUnits="userSpaceOnUse" width="700" height="394">
    <image href="${uri}" x="0" y="0" width="700" height="394" preserveAspectRatio="none"/>
  </pattern></defs>
  <!-- Water grain sits below the opaque land and coral trail. -->
  <rect x="-200" y="-140" width="2300" height="2520" fill="url(#further-water-grain-v35)" opacity="0.11" pointer-events="none"/>`;
await writeFile(path.join(root, 'public/pct-map-v35.svg'), source.replace(needle, needle + overlay));
console.log('Built public/pct-map-v35.svg with water-only grain and no right-side clipping.');
