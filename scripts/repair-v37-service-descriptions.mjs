/** Remove untraceable review commentary from existing CSVs without replacing
 * a user's other edits. Then rebuild generated map data from their own CSV.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
const root = fileURLToPath(new URL('../', import.meta.url));
const original = 'Ashland Drug — independent (some negative reviews re: reliability)';
for (const relative of ['data/pct-services.csv','public/pct-access-audit.csv']) {
  const filename=path.join(root,relative);
  if (!fs.existsSync(filename)) { console.error('Missing '+relative); process.exitCode=1; continue; }
  const contents=fs.readFileSync(filename,'utf8');
  if (contents.includes(original)) {
    fs.writeFileSync(filename,contents.replaceAll(original,'Ashland Drug'));
    console.log('Removed unsupported wording in '+relative);
  } else console.log('No unsupported wording in '+relative);
}
if (!process.exitCode) {
  execFileSync(process.execPath,[path.join(root,'scripts/build-pct-services.mjs')],{stdio:'inherit'});
}
