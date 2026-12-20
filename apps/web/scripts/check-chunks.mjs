// Every lazy chunk (all JS except the entry and the 3D chunks) must be ≤ 50 KB gzip. size-limit
// sums globs, so this checks files one by one. Run after `vite build`.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const dir = new URL('../dist/assets/', import.meta.url).pathname;
const LIMIT = 50 * 1024;
let failed = false;
for (const f of readdirSync(dir)) {
  if (!f.endsWith('.js') || /^(index|three|Equipment3D)-/.test(f)) continue;
  const size = gzipSync(readFileSync(join(dir, f))).length;
  if (size > LIMIT) {
    failed = true;
    console.error(`✗ ${f}: ${(size / 1024).toFixed(1)} KB gzip > 50 KB`);
  }
}
if (failed) process.exit(1);
console.log('✓ All lazy chunks ≤ 50 KB gzip');
