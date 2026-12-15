/** Further v40 — sanity-check missing local imports and the files needed at runtime. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root=fileURLToPath(new URL('../', import.meta.url));
const missing=[];
let checked=0;
const stack=[path.join(root,'src')];
while(stack.length){
  const dir=stack.pop();
  if(!fs.existsSync(dir)) {missing.push(`Missing folder: ${path.relative(root,dir)}`); continue;}
  for (const entry of fs.readdirSync(dir,{withFileTypes:true})) {
    const file=path.join(dir,entry.name);
    if(entry.isDirectory()) {stack.push(file);continue;}
    if(!/\.(jsx?|mjs)$/.test(file))continue;
    checked++;
    const code=fs.readFileSync(file,'utf8');
    for(const match of code.matchAll(/(?:import|export)\s*(?:.*?\sfrom\s*)?['"](\.[^'"\n]+)['"]/g)) {
      const specifier=match[1].split('?')[0];
      const candidate=path.resolve(path.dirname(file),specifier);
      if(![candidate,...['.js','.jsx','.mjs','.json','.css','.svg','.png','.webp'].map(ext=>candidate+ext)].some(fs.existsSync))
        missing.push(`${path.relative(root,file)} imports missing ${match[1]}`);
    }
  }
}
const required=[
 'src/main.jsx','src/components/MobileMedicationWizard.jsx', 'src/components/ReviewExport.jsx',
 'src/components/SvgBadgePicker.jsx','src/components/MedicationBadge.jsx',
 'src/components/PCTRouteSelector.jsx','src/components/PCTGuidedMap.jsx',
 'src/styles/onboarding-v40.css','src/lib/badge-artwork.js','src/lib/stop-pace.js',
 'src/assets/textures/badge-distress.png',
 ...['blank','lantern','tools','rope','bird','axe','boot','star'].map(id=>`src/assets/textures/ink-flecks/${id}.png`),
 'public/pct-map-v35.svg',
 'public/medications.csv','src/data/pct-candidate-services.json'
];
for (const filename of required) if(!fs.existsSync(path.join(root,filename))) missing.push(`Missing required file: ${filename}`);
if(fs.existsSync(path.join(root,'src/main.jsx')) && !fs.readFileSync(path.join(root,'src/main.jsx'),'utf8').includes('onboarding-v40.css'))
  missing.push('src/main.jsx is not importing onboarding-v40.css');
if(missing.length){console.error('v40 install check failed:\n'+missing.join('\n'));process.exit(1);}
console.log(`Further v40 install check passed: ${checked} JS/JSX modules checked, no missing source imports or required assets.`);
