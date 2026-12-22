/**
 * Valcore — runs every test file sequentially.
 * Usage: node scripts/run-tests.mjs
 *
 * Requires `npm run build` before running (for test-cjs.cjs which loads
 * build/validator.cjs).
 */

import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');

/* Ensure build exists before running CJS tests. */
if (!existsSync(join(root, 'build/validator.cjs'))) {
  console.error('❌ build/validator.cjs not found.');
  console.error('   Run `npm run build` first, then `npm run test:all`.');
  process.exit(1);
}

const files = [
  'test/test-esm.mjs',
  'test/test-cjs.cjs',
  'test/test-adapters.mjs',
  'test/test-integrations.mjs',
  'test/test-presets.mjs',
  'test/test-locales.mjs',
  'test/test-standard-schema.mjs',
  'test/test-compile.mjs',
  'test/test-mini.mjs',
  'test/test-json-schema.mjs',
];

let failed = 0;
let passed = 0;

for (const file of files) {
  console.log(`\n────────────  ${file}  ────────────\n`);
  const r = spawnSync(process.execPath, ['--test', join(root, file)], {
    stdio: 'inherit',
  });
  if (r.status !== 0) failed++;
  else passed++;
}

console.log('\n════════════════════════════════════════');
console.log(`  ${passed} file(s) passed, ${failed} file(s) failed`);
if (failed) {
  console.error(`❌ ${failed} test file(s) failed`);
  process.exit(1);
} else {
  console.log('✅ All test files passed');
}
