/** Check local Vite imports and v37 required assets after a merge-only install. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const stack=[path.join(root,'src')];
let count=0; const missing=[];
while(stack.length){const dir=stack.pop();for(const item of fs.readdirSync(dir,{withFileTypes:true})){
 const filename=path.join(dir,item.name);
 if(item.isDirectory()){stack.push(filename);continue;}
 if(!/\.(jsx|js|mjs)$/.test(filename))continue;
 count++;const source=fs.readFileSync(filename,'utf8');
 for (const [,spec] of source.matchAll(/(?:import|export)\s*(?:.*?from\s*)?['"](\.[^'"]+)['"]/g)){
  const actual=spec.split('?')[0];const base=path.resolve(path.dirname(filename),actual);
  if(![base,...['.js','.jsx','.json','.css','.svg','.png'].map(ext=>base+ext)].some(fs.existsSync))
   missing.push(path.relative(root,filename)+' => '+spec);
 }
}}
for(const file of ['src/styles/onboarding-v37.css','src/lib/unique-access-options.js','src/lib/stop-order.js',
 'src/components/PCTGuidedMap.jsx','public/pct-map-v35.svg','data/pct-services.csv'])
 if(!fs.existsSync(path.join(root,file)))missing.push('Required file '+file);
const main=fs.readFileSync(path.join(root,'src/main.jsx'),'utf8');
if(!main.includes("onboarding-v37.css"))missing.push('Import onboarding-v37.css in src/main.jsx');
if(missing.length){console.error(missing.join('\n'));process.exitCode=1;}
else console.log(`v37 preflight passed: ${count} JS/JSX source files checked; no missing relative imports.`);
