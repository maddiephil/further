import fs from 'node:fs';
import path from 'node:path';
const root=process.cwd();
const required = [
 'src/components/HexTileTransition.jsx',
 'src/lib/hex-tile-layout.js',
 'src/lib/rounded-hexagon.js',
 'src/styles/hex-tile-transition.css',
 'public/textures/hex-stamp-mask.png',
 'src/components/InsuranceProfileFields.jsx',
 'src/components/TravelWizard.jsx',
 'src/components/PCTGuidedMap.jsx',
 'src/components/ReviewExport.jsx',
 'src/styles/onboarding-v49.css',
 'public/pct-map-v45.svg',
];
const missing=required.filter(r=>!fs.existsSync(path.join(root,r)));
if (missing.length){console.error('Missing files: '+missing.join(', '));process.exit(1);}
const layout = fs.readFileSync(path.join(root,'src/lib/hex-tile-layout.js'),'utf8');
const comp=fs.readFileSync(path.join(root,'src/components/HexTileTransition.jsx'),'utf8');
const style=fs.readFileSync(path.join(root,'src/styles/hex-tile-transition.css'),'utf8');
const app=fs.readFileSync(path.join(root,'src/App.jsx'),'utf8');
const checks = [
 [/#f04d24/i.test(layout), 'Orange color #F04D24'],
 [/#d4de2a/i.test(layout), 'Green color #D4DE2A'],
 [/const tileWidth/.test(layout) && /viewportWidth\s*\*\s*\.52/.test(layout), 'Home-scale hex tiles'],
 [/stepX = tileWidth/.test(layout), 'Flush no-gap layout'],
 [/HEX_GREEN, HEX_ORANGE/.test(comp), 'Current color exports used by UI'],
 [/hex-stamp-mask\.png/.test(comp), 'Printmaking overlay'],
 [/further-tile-drop/.test(style), 'Tiling animation'],
 [/<HexTileTransition/.test(app), 'App renders corrected transition'],
];
const fail=checks.filter(([ok])=>!ok).map(([,name])=>name);
if(fail.length){console.error('Outdated animation detected: '+fail.join(', ')+'\nReapply v49.1 patch.');process.exit(1);}
console.log('Further v49.1 verified: correct colors, large flush tiles, texture and app wiring.');
