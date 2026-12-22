#!/usr/bin/env node
/**
 * Valcore — build script (esbuild).
 *
 * Generates:
 *   build/validator.cjs        CJS bundle from src/index.js
 *   build/validator.umd.js     UMD/IIFE bundle exposing window.V
 *   build/mini.cjs             CJS bundle from src/mini.js
 *   build/esm/*.js             granular ESM re-exports
 *   build/types/*.d.ts         TypeScript declarations
 *
 * Usage: node scripts/build.mjs
 */

import { build } from 'esbuild';
import { mkdir, cp, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, '..');
const outdir = resolve(root, 'build');

/* ---------- clean previous build ---------- */
await rm(outdir, { recursive: true, force: true });
await mkdir(outdir, { recursive: true });

/* ---------- common config ---------- */
const common = {
  bundle: true,
  sourcemap: true,
  target: ['es2020'],
  platform: 'neutral',
  logLevel: 'info',
  legalComments: 'inline',
};

/* ---------- 1. CJS bundle (main entry) ---------- */
await build({
  ...common,
  entryPoints: [resolve(root, 'src/index.js')],
  outfile: resolve(outdir, 'validator.cjs'),
  format: 'cjs',
  target: ['node14'],
  footer: {
    // Make `require('valcore')` return the V factory directly, not the module namespace.
    // This restores the ergonomics of a hand-written CJS build.
    js: `module.exports = module.exports.default;
module.exports.default = module.exports;
module.exports.V = module.exports;`,
  },
});

/* ---------- 2. UMD bundle (browser <script>) ---------- */
await build({
  ...common,
  entryPoints: [resolve(root, 'src/index.js')],
  outfile: resolve(outdir, 'validator.umd.js'),
  format: 'iife',
  globalName: 'V',
  target: ['es2019'],
  platform: 'browser',
  footer: {
    js: 'if (typeof window !== "undefined") window.V = V.default || V;',
  },
});

/* ---------- 3. CJS bundle for the mini build ---------- */
await build({
  ...common,
  entryPoints: [resolve(root, 'src/mini.js')],
  outfile: resolve(outdir, 'mini.cjs'),
  format: 'cjs',
  target: ['node14'],
});

/* ---------- 4. Granular ESM re-exports ---------- */
const esmOutdir = resolve(outdir, 'esm');
await mkdir(esmOutdir, { recursive: true });

const esmEntries = [
  'index.js',
  'adapters.js',
  'integrations.js',
  'presets.js',
  'locales.js',
  'mini.js',
];

for (const entry of esmEntries) {
  await build({
    ...common,
    entryPoints: [resolve(root, 'src', entry)],
    outfile: resolve(esmOutdir, entry),
    format: 'esm',
    target: ['es2020'],
  });
}

/* ---------- 5. Copy TypeScript declarations ---------- */
const typesOutdir = resolve(outdir, 'types');
await mkdir(typesOutdir, { recursive: true });
await cp(resolve(root, 'src/index.d.ts'), resolve(typesOutdir, 'index.d.ts'));
await cp(resolve(root, 'src/mini.d.ts'), resolve(typesOutdir, 'mini.d.ts'));

console.log('✅ Build complete.');
console.log('   • build/validator.cjs');
console.log('   • build/validator.umd.js');
console.log('   • build/mini.cjs');
console.log('   • build/esm/*.js');
console.log('   • build/types/*.d.ts');
