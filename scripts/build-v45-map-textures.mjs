/**
 * Build the v45 PCT SVG from the retained v35 artwork.
 * The user-provided transparent printmaking textures are embedded as alpha
 * masks, so they work even when the map SVG is used by an <image> element.
 * Water takes the lighter blue ink; land takes the darker green ink.
 * The trail line, route mileage geometry and labels are never modified.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const svgSource = join(root, 'public/pct-map-v35.svg');
const svgOutput = join(root, 'public/pct-map-v45.svg');
const landTexture = join(root, 'public/textures/land-stamp-mask.png');
const waterTexture = join(root, 'public/textures/water-stamp-mask.png');
let svg = await readFile(svgSource, 'utf8');
const pngUri = async p => `data:image/png;base64,${(await readFile(p)).toString('base64')}`;
const waterURI = await pngUri(waterTexture);
const landURI = await pngUri(landTexture);

const masks = `
  <!-- v45: full-frame transparent print masks with aperiodic distress, so
       the water/land have NO visible tile seams. -->
  <defs>
    <mask id="further-v45-water-mask" maskUnits="userSpaceOnUse" x="-200" y="-140" width="2300" height="2520" style="mask-type:alpha">
      <image x="-200" y="-140" width="2300" height="2520" href="${waterURI}" preserveAspectRatio="none"/>
    </mask>
    <mask id="further-v45-land-mask" maskUnits="userSpaceOnUse" x="-200" y="-140" width="2300" height="2520" style="mask-type:alpha">
      <image x="-200" y="-140" width="2300" height="2520" href="${landURI}" preserveAspectRatio="none"/>
    </mask>
  </defs>`;

const waterNeedle = /(<rect\b[^>]*fill="url\(#further-water-grain-v35\)"[^>]*\/>)/;
if (!waterNeedle.test(svg)) throw new Error('Could not locate the water grain layer in pct-map-v35.svg');
svg = svg.replace(waterNeedle, `$1${masks}\n<rect x="-200" y="-140" width="2300" height="2520" fill="#6ec6f0" opacity=".88" mask="url(#further-v45-water-mask)" pointer-events="none"/>`);
const landNeedle = /(<path class="cls-7" d="([^"]+)"\s*\/>)/;
if (!landNeedle.test(svg)) throw new Error('Could not locate the green land silhouette in pct-map-v35.svg');
svg = svg.replace(landNeedle, (_full, landNode, d) => `${landNode}\n<path d="${d}" fill="#274c39" opacity=".8" mask="url(#further-v45-land-mask)" pointer-events="none"/>`);
await writeFile(svgOutput, svg);
console.log(`Rebuilt ${svgOutput} with dark green land and pale blue water distress.`);
