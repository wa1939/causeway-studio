// Isolated contract checks for the SSO flow (src/lib/sso.ts) against a recording fake client.
// No network, no identity provider, no browser: this proves the request we *send*, not a live IdP.
import { transform } from 'esbuild';
import { pathToFileURL } from 'node:url';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const src = resolve(here, '../src/lib/sso.ts');
const js = await transform(readFileSync(src, 'utf8'), { loader: 'ts', format: 'esm', target: 'es2022' });
const dir = mkdtempSync(join(tmpdir(), 'causeway-sso-'));
const mod = join(dir, 'sso.mjs');
writeFileSync(mod, js.code);
const sso = await import(pathToFileURL(mod).href);
rmSync(dir, { recursive: true, force: true });
const { getLoginModes, getSsoMode, validateSsoProvider, ssoRedirectTarget, signInWithSso } = sso;

let passed = 0, failed = 0;
const ok = (cond, label) => { if (cond) { passed++; console.log(`  PASS  ${label}`); } else { failed++; console.log(`  FAIL  ${label}`); } };
const cfg = (o = {}) => ({ provider: undefined, label: 'x', domain: undefined, scopes: undefined, only: false, ...o });
const ORIGIN = 'https://causeway.example.test';
function fakeClient(error = null) {
  const calls = { oauth: [], sso: [] };
  return {
    calls,
    auth: {
      signInWithOAuth: async (a) => { calls.oauth.push(a); return { error }; },
      signInWithSSO: async (a) => { calls.sso.push(a); return { error }; },
    },
  };
}
const warnings = []; const origWarn = console.warn; console.warn = (...a) => warnings.push(a.map(String).join(' '));

console.log('\n[1] login UI modes — provider enabled / disabled / SSO-only');
ok(getLoginModes(cfg()).showSsoButton === false && getLoginModes(cfg()).showPasswordForm === true, 'no provider: password only');
ok(getLoginModes(cfg({ provider: 'azure' })).showSsoButton && getLoginModes(cfg({ provider: 'azure' })).showPasswordForm, 'provider set, not only: SSO button + password form');
ok(getLoginModes(cfg({ provider: 'azure', only: true })).showSsoButton && !getLoginModes(cfg({ provider: 'azure', only: true })).showPasswordForm, 'SSO-only: button, no password form');
ok(!getLoginModes(cfg({ only: true })).showSsoButton && getLoginModes(cfg({ only: true })).showPasswordForm, 'SSO-only without a provider: ignored, password form shown');
ok(getSsoMode(cfg({ provider: 'saml' })) === 'saml' && getSsoMode(cfg({ provider: 'custom:acme' })) === 'oauth', 'mode: saml vs oauth');

console.log('\n[2] redirect target');
ok(ssoRedirectTarget(ORIGIN) === `${ORIGIN}/login`, 'origin + /login');
ok(ssoRedirectTarget(ORIGIN + '/') === `${ORIGIN}/login` && ssoRedirectTarget('http://localhost:5173') === 'http://localhost:5173/login', 'trailing slash trimmed; localhost works');

console.log('\n[3] OAuth provider selection and options');
{
  const c = fakeClient();
  const r = await signInWithSso(c, cfg({ provider: 'azure' }), ORIGIN);
  ok(r.error === null && c.calls.oauth.length === 1 && c.calls.sso.length === 0, 'oauth path chosen, no error');
  const a = c.calls.oauth[0];
  ok(a.provider === 'azure' && a.options.redirectTo === `${ORIGIN}/login` && !('scopes' in a.options) && !('queryParams' in a.options), 'provider passed through; only redirectTo when nothing else configured');
}
{
  const c = fakeClient();
  await signInWithSso(c, cfg({ provider: 'keycloak', scopes: 'openid' }), ORIGIN);
  ok(c.calls.oauth[0].options.scopes === 'openid', 'scopes forwarded (Keycloak needs openid)');
}
{
  const c = fakeClient();
  await signInWithSso(c, cfg({ provider: 'google', domain: 'acme.example' }), ORIGIN);
  ok(c.calls.oauth[0].options.queryParams?.hd === 'acme.example', 'domain forwarded as hd hint');
}
{
  const c = fakeClient();
  await signInWithSso(c, cfg({ provider: 'custom:okta' }), ORIGIN);
  ok(c.calls.oauth[0].provider === 'custom:okta', 'custom:<id> provider passed through (registered custom provider, e.g. Okta)');
}
{
  const c = fakeClient();
  await signInWithSso(c, cfg({ provider: 'google' }), ORIGIN, 'azure');
  ok(c.calls.oauth[0].provider === 'azure', 'explicit provider override wins');
}

console.log('\n[4] provider id validation (warn, never block)');
warnings.length = 0;
ok(validateSsoProvider('azure') === null && validateSsoProvider('custom:acme') === null && validateSsoProvider('custom:okta') === null && validateSsoProvider('saml') === null, 'known ids accepted silently (okta only as custom:okta)');
ok(validateSsoProvider('okta') !== null && validateSsoProvider('custom') !== null, 'bare okta / custom are not provider ids — warned');
ok(validateSsoProvider('azuread') !== null && validateSsoProvider('google ') === null, 'unknown id flagged; surrounding whitespace tolerated');
{
  const c = fakeClient();
  await signInWithSso(c, cfg({ provider: 'azuread' }), ORIGIN);
  ok(warnings.some((w) => w.includes('azuread')) && c.calls.oauth[0].provider === 'azuread', 'unknown id still sent, with a console warning');
}

console.log('\n[5] SAML branch and the domain requirement');
{
  const c = fakeClient();
  await signInWithSso(c, cfg({ provider: 'saml', domain: 'acme.example' }), ORIGIN);
  ok(c.calls.sso.length === 1 && c.calls.sso[0].domain === 'acme.example' && c.calls.sso[0].options.redirectTo === `${ORIGIN}/login` && c.calls.oauth.length === 0, 'saml: signInWithSSO({ domain, options: { redirectTo } })');
}
{
  const c = fakeClient();
  const r = await signInWithSso(c, cfg({ provider: 'saml' }), ORIGIN);
  ok(r.error !== null && r.error.message.includes('VITE_SSO_DOMAIN') && c.calls.sso.length === 0 && c.calls.oauth.length === 0, 'saml without domain: clear error, nothing sent (regression)');
}

console.log('\n[6] unconfigured / error propagation');
{
  const c = fakeClient();
  const r = await signInWithSso(c, cfg(), ORIGIN);
  ok(r.error?.message.includes('not configured') && c.calls.oauth.length === 0 && c.calls.sso.length === 0, 'unconfigured: error, client untouched');
}
{
  const c = fakeClient({ message: 'provider is not enabled' });
  const r = await signInWithSso(c, cfg({ provider: 'custom:okta' }), ORIGIN);
  ok(r.error instanceof Error && r.error.message === 'provider is not enabled', 'provider error surfaced as Error (toast shows it)');
}
{
  const c = fakeClient();
  const r = await signInWithSso(c, cfg({ provider: 'google' }), ORIGIN);
  ok(r.error === null, 'success path resolves without error');

  // Callback contract: the provider returns to /login; supabase-js (detectSessionInUrl) + onAuthStateChange do the rest — see fixtures/smoke.
}

console.warn = origWarn;
console.log(`\n${failed === 0 ? 'ALL PASS' : 'FAILURES'}: ${passed} passed, ${failed} failed\n`);
process.exit(failed === 0 ? 0 : 1);
