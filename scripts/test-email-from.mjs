// Bounded local checks for the outbound sender validator (supabase/functions/_shared/email.ts).
// Synthetic env + mocked fetch. No network, no mail, no Deno runtime: the module is
// transpiled with esbuild (dev dependency via Vite) and imported.
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';
import { mkdtempSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const entry = resolve(root, 'supabase/functions/_shared/email.ts');

const out = await build({ entryPoints: [entry], bundle: false, format: 'esm', platform: 'neutral', write: false, target: 'es2022' });
const dir = mkdtempSync(join(tmpdir(), 'causeway-email-'));
const modPath = join(dir, 'email.mjs');
writeFileSync(modPath, out.outputFiles[0].text);
const { resolveEmailFrom, emailFromErrorResponse } = await import(pathToFileURL(modPath).href);
rmSync(dir, { recursive: true, force: true });

let passed = 0, failed = 0;
const ok = (cond, label) => { if (cond) { passed++; console.log(`  PASS  ${label}`); } else { failed++; console.log(`  FAIL  ${label}`); } };
const env = (value) => ({ get: (k) => (k === 'EMAIL_FROM' ? value : undefined) });

console.log('\n[1] missing sender → email_not_configured (operator-facing, names the variable)');
for (const [label, v] of [['undefined', undefined], ['empty', ''], ['whitespace', '   ']]) {
  const r = resolveEmailFrom(env(v));
  ok(!r.ok && r.code === 'email_not_configured' && r.error.includes('EMAIL_FROM'), `${label}: code=email_not_configured, message names EMAIL_FROM`);
}
{
  const body = emailFromErrorResponse(resolveEmailFrom(env(undefined)));
  ok(body.code === 'email_not_configured' && body.doc === 'docs/CONFIGURATION.md#email-sender' && typeof body.error === 'string', 'response body shape { error, code, doc }');
}

console.log('\n[2] malformed sender → email_from_invalid (never echoes the value)');
const MARKER = 'marker-zz9';
const bad = [
  ['old fallback: whitespace in domain', `Causeway <noreply@on resend.dev>`],
  ['bare address with whitespace', 'noreply@on resend.dev'],
  ['no TLD dot', 'Causeway <noreply@localhost>'],
  ['TLD too short', `Causeway <${MARKER}@example.c>`],
  ['label starts with hyphen', `Causeway <${MARKER}@-example.com>`],
  ['two addresses', `Causeway <${MARKER}@example.com, other@example.com>`],
  ['missing @', `Causeway <${MARKER}.example.com>`],
  ['double @', `Causeway <${MARKER}@@example.com>`],
  ['local part with space', 'Causeway <no reply@example.com>'],
  ['trailing junk', `Causeway <${MARKER}@example.com> extra`],
  ['unbalanced bracket', `Causeway <${MARKER}@example.com`],
];
for (const [label, v] of bad) {
  const r = resolveEmailFrom(env(v));
  ok(!r.ok && r.code === 'email_from_invalid' && !r.error.includes(MARKER) && !r.error.includes(v), `${label}: code=email_from_invalid; raw value not echoed`);
}

console.log('\n[3] valid senders → ok, normalised');
const good = [
  ['name + address', 'Causeway <noreply@your-domain.com>', 'Causeway <noreply@your-domain.com>'],
  ['bare address', 'noreply@example.com', 'noreply@example.com'],
  ['quoted name', '"Causeway Team" <noreply@example.org>', 'Causeway Team <noreply@example.org>'],
  ['multi-label domain', 'Causeway <no-reply@sub.example.co.uk>', 'Causeway <no-reply@sub.example.co.uk>'],
  ['case preserved', 'Causeway <NOREPLY@Example.COM>', 'Causeway <NOREPLY@Example.COM>'],
  ['surrounding whitespace trimmed', '  Causeway <noreply@example.com>  ', 'Causeway <noreply@example.com>'],
  ['empty display name → bare', '<noreply@example.com>', 'noreply@example.com'],
  ['plus-addressed local part', 'Causeway <noreply+causeway@example.com>', 'Causeway <noreply+causeway@example.com>'],
];
for (const [label, v, expected] of good) {
  const r = resolveEmailFrom(env(v));
  ok(r.ok && r.from === expected, `${label}: from === ${expected}`);
}

console.log('\n[4] mocked handler contract: no mail call unless the sender resolves');
// Mirrors what each email function does: resolve → 503 early → otherwise send with `from`.
async function fakeEmailHandler(envReader, fetchImpl) {
  const emailFrom = resolveEmailFrom(envReader);
  if (!emailFrom.ok) return { status: 503, body: emailFromErrorResponse(emailFrom) };
  await fetchImpl('https://mail.invalid/emails', { method: 'POST', body: JSON.stringify({ from: emailFrom.from, to: ['x@example.com'] }) });
  return { status: 200, body: { success: true } };
}
{
  const calls = [];
  const fetchImpl = async (url, init) => { calls.push(JSON.parse(init.body)); return new Response('{}', { status: 200 }); };
  let r = await fakeEmailHandler(env(undefined), fetchImpl);
  ok(r.status === 503 && r.body.code === 'email_not_configured' && calls.length === 0, 'unconfigured: 503, fetch never called');
  r = await fakeEmailHandler(env('Causeway <noreply@on resend.dev>'), fetchImpl);
  ok(r.status === 503 && r.body.code === 'email_from_invalid' && calls.length === 0, 'invalid sender: 503, fetch never called');
  r = await fakeEmailHandler(env('Causeway <noreply@your-domain.com>'), fetchImpl);
  ok(r.status === 200 && calls.length === 1 && calls[0].from === 'Causeway <noreply@your-domain.com>', 'configured: 200, fetch called once with the resolved from');
}

console.log('\n[5] the four email functions use the shared resolver with the early 503 (static)');
for (const fn of ['send-invite', 'reset-password', 'status-change-notification', 'task-status-notification']) {
  const src = readFileSync(resolve(root, 'supabase/functions', fn, 'index.ts'), 'utf8');
  const checkAt = src.indexOf('if (!emailFrom.ok)');
  const firstUse = src.indexOf('from: emailFrom.from,');
  ok(
    src.includes("from '../_shared/email.ts'") &&
    src.includes('resolveEmailFrom(Deno.env)') &&
    checkAt > 0 && firstUse > checkAt &&
    src.includes('status: 503') &&
    !src.includes('resend.dev') && !/const EMAIL_FROM\b/.test(src),
    `${fn}: imports _shared/email.ts, resolves + 503s before first use, no fallback sender`,
  );
}

console.log(`\n${failed === 0 ? 'ALL PASS' : 'FAILURES'}: ${passed} passed, ${failed} failed\n`);
process.exit(failed === 0 ? 0 : 1);
