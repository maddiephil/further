import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let checked = 0;
const missing = [];
function walk(dir) {
  for (const entry of fs.readdirSync(dir,{withFileTypes:true})) {
    if (entry.isDirectory()) {walk(path.join(dir,entry.name));continue;}
    if (!/\.(js|jsx|mjs|css)$/.test(entry.name))continue;
    const file=path.join(dir,entry.name);
    const source=fs.readFileSync(file,'utf8');
    const imports=[...source.matchAll(/(?:import|export)\s+(?:[^'";]*?\s+from\s+)?['"](\.[^'"]+)['"]/g)];
    for (const [,specifier] of imports) {
      const dest=path.resolve(path.dirname(file),specifier.split('?')[0].split('#')[0]);
      const found=[dest,`${dest}.js`,`${dest}.jsx`,`${dest}.mjs`,`${dest}.css`,path.join(dest,'index.js')].some(p=>fs.existsSync(p));
      checked++;
      if (!found)missing.push(`${path.relative(root,file)} → ${specifier}`);
    }
  }
}
walk(path.join(root,'src'));
walk(path.join(root,'server'));
for (const required of ['src/styles/onboarding-v42.css','src/lib/rounded-hexagon.js','public/pct-map-v35.svg']) {
  if (!fs.existsSync(path.join(root,required)))missing.push(`Missing required asset: ${required}`);
}
if (missing.length) {console.error('Missing files/imports:\n'+missing.join('\n'));process.exit(1);}
console.log(`v42 preflight passed: ${checked} local source imports checked; required map and stylesheets present.`);
