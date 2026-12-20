#!/usr/bin/env node
// Dev helper: prints a sign-in link for an email without sending any email, so Supabase's
// email rate limit doesn't block local testing. Uses SUPABASE_SERVICE_KEY from .dev.vars
// and SUPABASE_URL from wrangler.jsonc. Never run this against production users.
//
//   pnpm --filter @repsutra/api signin-link you@example.com [http://localhost:5173]
/* global fetch */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const [email, redirectTo = 'http://localhost:5173'] = process.argv.slice(2);
if (!email) {
  console.error('Usage: pnpm --filter @repsutra/api signin-link <email> [redirect url]');
  process.exit(1);
}

const devVars = Object.fromEntries(
  readFileSync(join(root, '.dev.vars'), 'utf8')
    .split(/\r?\n/)
    .filter((l) => /^[A-Z_]+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim()]),
);
const key = devVars.SUPABASE_SERVICE_KEY;
const url =
  devVars.SUPABASE_URL ??
  readFileSync(join(root, 'wrangler.jsonc'), 'utf8').match(/"SUPABASE_URL":\s*"([^"]+)"/)?.[1];
if (!key || !url) {
  console.error(
    'Need SUPABASE_SERVICE_KEY in apps/api/.dev.vars and SUPABASE_URL in wrangler.jsonc.',
  );
  process.exit(1);
}

const headers = { apikey: key, 'Content-Type': 'application/json' };
// Legacy service_role keys are JWTs and go in Authorization too; new sb_secret_ keys go in apikey only.
if (key.startsWith('eyJ')) headers.Authorization = `Bearer ${key}`;

const res = await fetch(`${url}/auth/v1/admin/generate_link`, {
  method: 'POST',
  headers,
  body: JSON.stringify({ type: 'magiclink', email, redirect_to: redirectTo }),
});
const body = await res.json().catch(() => ({}));
const link = body.action_link ?? body.properties?.action_link;
if (!res.ok || !link) {
  console.error(`Supabase answered ${res.status}:`, body.msg ?? body.message ?? body.error ?? body);
  console.error('If the user does not exist yet, sign up once through the app first.');
  process.exit(1);
}
console.log(`\nOpen this link in the browser where the app runs (one use only):\n\n${link}\n`);
