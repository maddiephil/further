/** Further v38 installation preflight. Checks imports and required source files. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const stack=[path.join(root,'src')];
const missing=[];let count=0;
while(stack.length){
  const dir=stack.pop();
  for(const item of fs.readdirSync(dir,{withFileTypes:true})){
    const file=path.join(dir,item.name);
    if(item.isDirectory()){stack.push(file);continue;}
    if(!/\.(js|jsx|mjs)$/.test(file))continue;
    count++;
    const source=fs.readFileSync(file,'utf8');
    for(const [,specifier] of source.matchAll(/(?:import|export)\s*(?:.*?from\s*)?['"](\.[^'"]+)['"]/g)){
      const actual=specifier.split('?')[0];
      const base=path.resolve(path.dirname(file),actual);
      if(![base,...['.js','.jsx','.mjs','.json','.css','.svg','.png','.webp'].map(ext=>base+ext)].some(fs.existsSync))
        missing.push(`${path.relative(root,file)} -> ${specifier}`);
    }
  }
}
for(const name of [
 'src/styles/onboarding-v38.css','src/lib/stop-pace.js','src/components/PCTRouteSelector.jsx',
 'src/components/PCTGuidedMap.jsx','src/components/ReviewExport.jsx','public/pct-map-v35.svg',
 'public/medications.csv','src/data/pct-candidate-services.json',
]) if(!fs.existsSync(path.join(root,name))) missing.push(`Required: ${name}`);
if(!fs.readFileSync(path.join(root,'src/main.jsx'),'utf8').includes('onboarding-v38.css'))
  missing.push('src/main.jsx must import onboarding-v38.css');
if(missing.length){console.error(missing.join('\n'));process.exitCode=1;}
else console.log(`Further v38 check passed: ${count} JS/JSX files checked; no missing source imports or required files.`);
