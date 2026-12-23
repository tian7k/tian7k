// Rebuilds everything: typesets until every text block is measured, then draws the cards. Check with node src/check.mjs.
// Usage: node tools/make.mjs     (typesetting needs Chrome and PyMuPDF; see tools/typeset.mjs)
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const node = (...args) => execFileSync(process.execPath, args, { cwd: root, encoding: 'utf8' });
for (let round = 1; ; round += 1) {
  const said = node('src/build.mjs', '--collect').trim();
  console.log(`round ${round}: ${said}`);
  if (/, 0 not typeset/.test(said)) break;
  if (round === 5) throw new Error('typesetting did not settle in 5 rounds');
  console.log(node('tools/typeset.mjs').trim());
}
console.log(node('src/build.mjs').trim());
