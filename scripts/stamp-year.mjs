/**
 * Valcore — refresh copyright year before publish.
 * Rewrites the copyright line in README.md and LICENSE
 * with the current year. Idempotent.
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const year = String(new Date().getFullYear());
const owner = 'Constant Addo';

const files = [
  { file: 'README.md', pattern: /ISC © \d{4} [A-Za-z ]+/g, replacement: `ISC © ${year} ${owner}` },
  { file: 'LICENSE',   pattern: /Copyright \(c\) \d{4}, [A-Za-z ]+/g, replacement: `Copyright (c) ${year}, ${owner}` },
];

for (const { file, pattern, replacement } of files) {
  const path = join(root, file);
  const src = readFileSync(path, 'utf8');
  const next = src.replace(pattern, replacement);
  if (src !== next) {
    writeFileSync(path, next, 'utf8');
    console.log(`✔ stamped ${file} → ${year}`);
  } else {
    console.log(`· ${file} unchanged`);
  }
}
