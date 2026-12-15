import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const project = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const missing=[];
const file=(relative)=>path.join(project,relative);
for (const relative of ['src/main.jsx','src/App.jsx','src/styles/onboarding-v41.css',
  'server/insurance-handler.mjs','src/components/InsuranceProfileFields.jsx',
  'src/components/SvgBadgePicker.jsx','src/components/PCTGuidedMap.jsx']) {
  if (!fs.existsSync(file(relative))) missing.push(relative);
}
const main=fs.existsSync(file('src/main.jsx')) ? fs.readFileSync(file('src/main.jsx'),'utf8') : '';
if(!main.includes("'./styles/onboarding-v41.css'")) missing.push('main.jsx must import onboarding-v41.css');
const sourceFiles=[];
function visit(dir){
  if(!fs.existsSync(dir))return;
  for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
    const p=path.join(dir,entry.name);
    if(entry.isDirectory()) visit(p);
    else if(/\.(jsx|js|css|mjs)$/.test(entry.name))sourceFiles.push(p);
  }
}
visit(file('src'));
for (const sourceFile of sourceFiles) {
  const content=fs.readFileSync(sourceFile,'utf8');
  for(const match of content.matchAll(/(?:import\s+(?:[\s\S]*?\s+from\s+)?|import\()\s*['"](\.[^'"\n]+)['"]/g)){
    let target=match[1].split('?')[0];
    const absolute=path.resolve(path.dirname(sourceFile),target);
    if(![absolute,absolute+'.js',absolute+'.jsx',absolute+'.mjs',absolute+'.css',path.join(absolute,'index.js')].some(fs.existsSync))
      missing.push(`${path.relative(project,sourceFile)} → ${match[1]}`);
  }
}
if(missing.length){console.error('Further v41 incomplete — missing imports or files:\n'+[...new Set(missing)].map(item=>'  - '+item).join('\n'));
  process.exit(1);}
console.log(`Further v41 install preflight passed (${sourceFiles.length} src files inspected).`);
