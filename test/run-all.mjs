import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const files = [
  'test/test-esm.mjs',
  'test/test-cjs.cjs',
  'test/test-adapters.mjs',
  'test/test-presets.mjs',
];

let failed = 0;
for (const file of files) {
  console.log(`\n────────────  ${file}  ────────────\n`);
  const r = spawnSync(process.execPath, ['--test', join(__dirname, '..', file)], { stdio: 'inherit' });
  if (r.status !== 0) failed++;
}
console.log('\n════════════════════════════════════════');
if (failed) { console.error(`❌ ${failed} test file(s) failed`); process.exit(1); }
else { console.log('✅ All test files passed'); }
