// Renders public/equipment/<id>.webp from the procedural models (see scripts/thumbs/).
// Usage: start `pnpm dev`, then `node scripts/render-thumbs.mjs [chrome-path] [dev-url]`.
import { execFileSync } from 'node:child_process';
import { Buffer } from 'node:buffer';
import { mkdirSync, writeFileSync } from 'node:fs';

const chrome = process.argv[2] ?? process.env.CHROME ?? 'google-chrome';
const base = process.argv[3] ?? 'http://localhost:5173';
const extra = process.argv[4] ?? '';
const html = execFileSync(
  chrome,
  [
    '--headless=new',
    '--no-sandbox',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--virtual-time-budget=120000',
    '--dump-dom',
    `${base}/scripts/thumbs/index.html${extra}`,
  ],
  { maxBuffer: 64 * 1024 * 1024, encoding: 'utf8' },
);
const m = html.match(/<pre id="out">([\s\S]*?)<\/pre>/);
if (!m || !m[1]) throw new Error('Render page produced no output');
const data = JSON.parse(m[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&'));
const dir = new URL('../public/equipment/', import.meta.url);
mkdirSync(dir, { recursive: true });
for (const [id, url] of Object.entries(data)) {
  const [head, b64] = url.split(',');
  const ext = head.includes('png') ? 'png' : 'webp';
  const buf = Buffer.from(b64, 'base64');
  writeFileSync(new URL(`${id}.${ext}`, dir), buf);
  console.log(`${id}.${ext}  ${(buf.length / 1024).toFixed(1)} KB`);
}
