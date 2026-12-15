// Checks for the exact files needed by the combined v33+v34 map/badge UI.
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const paths = [
  'src/styles/design-tokens.css', 'src/styles.css',
  'src/styles/onboarding-v33.css', 'src/styles/onboarding-v34.css',
  'src/components/PCTRouteSelector.jsx', 'src/components/PCTGuidedMap.jsx',
  'src/components/MobileMedicationWizard.jsx', 'src/components/SvgBadgePicker.jsx',
  'src/lib/badge-palette.js', 'src/lib/badge-artwork.js',
  'src/assets/textures/badge-distress.png',
  'public/pct-map-v34.svg', 'public/pct-map-v34.source.svg',
  'public/textures/map-distress.png',
  'scripts/build-map-texture.mjs',
];
for (const [, css] of readFileSync(path.join(root, 'src/main.jsx'),'utf8')
  .matchAll(/import\s+['"]\.\/(styles(?:\/[^'"]+)?)['"]/g)) paths.push(`src/${css}`);
const missing = [...new Set(paths)].filter(p=>!existsSync(path.join(root,p)));
if (missing.length) {
 console.error('Further v34.1 is missing required files:');
 for(const p of missing) console.error(`  - ${p}`);
 console.error('Merge the patch folders into the SAME project folder without deleting old files.');
 process.exit(1);
}
console.log('Further v34.1 files found: v33 desktop maps/refill labels + v34 badge/textures.');
