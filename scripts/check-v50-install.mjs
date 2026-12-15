import fs from 'node:fs';
import path from 'node:path';
const root = process.cwd();
const required = [
  'src/App.jsx', 'src/components/PCTRouteSelector.jsx', 'src/components/TravelWizard.jsx',
  'src/components/ReviewExport.jsx', 'src/components/HexTileTransition.jsx',
  'src/styles/onboarding-v50.css', 'src/assets/badges/boot.svg',
  'src/assets/textures/ink-flecks/boot.png', 'src/lib/hex-tile-layout.js', 'src/lib/badge-artwork.js',
  'public/pct-map-v45.svg', 'public/textures/hex-stamp-mask.png',
];
const missing=required.filter(f=>!fs.existsSync(path.join(root,f)));
if(missing.length){console.error('Missing files: '+missing.join(', '));process.exit(1);}
const read = f=>fs.readFileSync(path.join(root,f),'utf8');
const app=read('src/App.jsx'), route=read('src/components/PCTRouteSelector.jsx');
const hex=read('src/components/HexTileTransition.jsx'), layout=read('src/lib/hex-tile-layout.js');
const exportCode=read('src/components/ReviewExport.jsx');
const css=read('src/styles/onboarding-v50.css'), map=read('public/pct-map-v45.svg');
const boot=read('src/assets/badges/boot.svg');
const checks=[
  [/#f04d24/i.test(layout)&&/#d4de2a/i.test(layout),'Orange and green animation colors'],
  [/hex-stamp-mask\.png/.test(hex)&&!/stroke="#274c39"/.test(hex),'Borderless textured hexagon transition'],
  [/pct-route-selector__fields-before-map/.test(route)&&route.indexOf('pct-route-fields')<route.indexOf('pct-route-map-stage'),'Route controls above the map'],
  [/\.side-link-label/.test(css)&&/aria-label=\{label\}/.test(app),'Accessible icon-only mobile navigation'],
  [/review-export__stop-badges/.test(exportCode)&&/<h2>MEDICATION<\/h2>/.test(exportCode),'Compact export and badges'],
  [/maskUnits="userSpaceOnUse" x="-520"/.test(map),'Full-width ocean texture'],
  [boot.length>3920,'Restored full boot illustration'],
  [/onboarding-v50\.css/.test(read('src/main.jsx')),'v50 stylesheet imported'],
];
const failures=checks.filter(([ok])=>!ok).map(([,label])=>label);
if(failures.length){console.error('Installation incomplete: '+failures.join('; '));process.exit(1);}
console.log('Further v50 verified: all expected layout, artwork, animation and navbar files present.');
