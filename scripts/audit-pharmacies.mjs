/** Structural PCT CSV/JSON reconciliation only. Not a live pharmacy verification. */
import fs from 'node:fs';
import {compileServices} from './build-pct-services.mjs';
const csv=fs.readFileSync(new URL('../data/pct-services.csv',import.meta.url),'utf8');
const source=compileServices(csv);
const generated=JSON.parse(fs.readFileSync(new URL('../src/data/pct-candidate-services.json',import.meta.url),'utf8'));
const same=JSON.stringify(source)===JSON.stringify(generated);
const missing=source.filter(x=>x.type==='pharmacy'&&!x.address);
const pending=source.filter(x=>x.researchReviewStatus!=='research_approved');
console.log(`PCT services: ${source.length}, pharmacies: ${source.filter(x=>x.type==='pharmacy').length}`);
console.log(`Awaiting research review: ${pending.length}, pharmacy address blank: ${missing.length}`);
console.log(`CSV and generated map JSON ${same?'match':'DO NOT MATCH'}; run npm run data:build after verified edits.`);
if(!same)process.exitCode=1;
