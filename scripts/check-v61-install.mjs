import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
const root = process.cwd();
const read = name => fs.readFileSync(path.join(root,name),'utf8');
const required = [
  'src/App.jsx', 'src/main.jsx',
  'src/styles/onboarding-v59.css', 'src/styles/onboarding-v60-desktop.css', 'src/styles/onboarding-v61.css',
  'src/components/TravelWizard.jsx', 'src/components/ReviewExport.jsx',
];
const missing=required.filter(name => !fs.existsSync(path.join(root,name)));
if(missing.length){console.error('FAIL — missing files:\n'+missing.join('\n'));process.exit(1);}
const main=read('src/main.jsx');const app=read('src/App.jsx');
const names=['onboarding-v59.css','onboarding-v60-desktop.css','onboarding-v61.css'];
const order=names.map(n=>main.lastIndexOf(`import './styles/${n}';`));
const checks=[
  [order.every(n=>n>=0),'v59/v60/v61 styles imported'],
  [order[0]<order[1] && order[1]<order[2], 'v61 styles load last'],
  [main.includes("dataset.furtherBuild = 'v61'"),'running-app build marker'],
  [app.includes('app-layout--medications'),'structural medication class'],
  [read('src/styles/onboarding-v61.css').includes('--further-highlight-lime'),'v61 layout overrides'],
  [read('src/components/TravelWizard.jsx').includes('travel-empty-medication__heading'),'notice icon row'],
  [read('src/components/TravelWizard.jsx').includes('Estimated mileage per day?'),'slider label'],
  [read('src/components/ReviewExport.jsx').includes('share this plan with your doctor'),'review copy'],
  [!read('src/components/ReviewExport.jsx').includes('Check pharmacy stock and insurance before traveling'),'second review sentence removed'],
];
const failed=checks.filter(([pass])=>!pass).map(([,label])=>label);
console.log('PROJECT:', root);
for(const [pass,label] of checks)console.log(`${pass?'PASS':'FAIL'} ${label}`);
if(failed.length){console.error('Incorrect installation detected. Reapply v61 to this project.');process.exit(1);}
const hash=crypto.createHash('sha256').update(read('src/styles/onboarding-v61.css')).digest('hex').slice(0,12);
console.log(`\nFurther v61 source verified (CSS sha256: ${hash}).`);
console.log('IMPORTANT: This verifies THIS FOLDER, not which folder your browser is serving.');
console.log('Start Vite from THIS folder, then run: node scripts/check-v61-live.mjs http://localhost:5173');
