// Bounded local checks for the bring-your-own-AI adapter (supabase/functions/generate-development-plan/llm.ts).
// Synthetic env + injected fetch. No network, no credentials, no Deno runtime required:
// the TypeScript module is transpiled with esbuild (already a dev dependency via Vite) and imported.
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const entry = resolve(here, '../supabase/functions/generate-development-plan/llm.ts');

const out = await build({ entryPoints: [entry], bundle: false, format: 'esm', platform: 'neutral', write: false, target: 'es2022' });
const dir = mkdtempSync(join(tmpdir(), 'causeway-llm-'));
const modPath = join(dir, 'llm.mjs');
writeFileSync(modPath, out.outputFiles[0].text);
const llm = await import(pathToFileURL(modPath).href);
rmSync(dir, { recursive: true, force: true });

const { loadLlmConfig, chat, LlmNotConfigured, LlmUpstreamError, DEFAULT_ENDPOINTS, DEFAULT_SYSTEM_PROMPT } = llm;

// ---- helpers -------------------------------------------------------------------
let passed = 0, failed = 0;
const ok = (cond, label) => { if (cond) { passed++; console.log(`  PASS  ${label}`); } else { failed++; console.log(`  FAIL  ${label}`); } };
const env = (o) => ({ get: (k) => o[k] });
const SENTINEL_KEY = 'dummy-key-for-tests-only';
const SENTINEL_BODY = 'SENTINEL-UPSTREAM-BODY: attachment_text="Ahmed ibn Test" email=person@example.test';

// Records every fetch call; `reply` is a function returning a Response. Tracks whether the body was ever read.
function mockFetch(reply) {
  const calls = [];
  const f = async (url, init) => {
    const call = { url: String(url), headers: init?.headers ?? {}, body: init?.body ? JSON.parse(init.body) : null, bodyRead: false };
    calls.push(call);
    const res = reply(call);
    const origText = res.text.bind(res);
    res.text = async () => { call.bodyRead = true; return origText(); };
    return res;
  };
  f.calls = calls;
  return f;
}
const jsonResponse = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json' } });

console.log('\n[1] configuration — provider defaults match docs');
try {
  const c = loadLlmConfig(env({ LLM_MODEL: 'm', LLM_API_KEY: 'k' }));
  ok(c.provider === 'openai' && c.url === DEFAULT_ENDPOINTS.openai && c.url === 'https://api.openai.com/v1/chat/completions' && c.maxTokens === 2048, 'openai is the default provider with the documented endpoint and 2048 tokens');
  ok(DEFAULT_ENDPOINTS.anthropic === 'https://api.anthropic.com/v1/messages' && DEFAULT_ENDPOINTS.gemini === 'https://generativelanguage.googleapis.com/v1beta/models' && DEFAULT_ENDPOINTS.ollama === 'http://127.0.0.1:11434/v1/chat/completions', 'anthropic / gemini / ollama endpoints equal the documented defaults');
  const az = loadLlmConfig(env({ LLM_PROVIDER: 'azure', LLM_MODEL: 'dep', LLM_API_KEY: 'k', LLM_API_URL: 'https://r.openai.azure.com/' }));
  ok(az.provider === 'azure' && az.url === 'https://r.openai.azure.com/' && az.azureApiVersion === undefined, 'azure requires and uses LLM_API_URL; api version falls back to the default');
  const az2 = loadLlmConfig(env({ LLM_PROVIDER: 'azure', LLM_MODEL: 'dep', LLM_API_KEY: 'k', LLM_API_URL: 'https://r.openai.azure.com', AZURE_OPENAI_API_VERSION: '2025-01-01' }));
  ok(az2.azureApiVersion === '2025-01-01', 'AZURE_OPENAI_API_VERSION override is honoured');
  const ol = loadLlmConfig(env({ LLM_PROVIDER: 'ollama', LLM_MODEL: 'llama3.1' }));
  ok(ol.provider === 'ollama' && ol.key === undefined, 'ollama needs no key');
  const ov = loadLlmConfig(env({ LLM_MODEL: 'm', LLM_API_KEY: 'k', LLM_API_URL: 'https://openrouter.ai/api/v1/chat/completions' }));
  ok(ov.url === 'https://openrouter.ai/api/v1/chat/completions', 'LLM_API_URL override wins over the provider default');
  const mt = loadLlmConfig(env({ LLM_MODEL: 'm', LLM_API_KEY: 'k', LLM_MAX_TOKENS: '512' }));
  ok(mt.maxTokens === 512, 'LLM_MAX_TOKENS override is honoured');
} catch (e) { failed++; console.log('  FAIL  config block threw', e); }

console.log('\n[2] configuration — unconfigured cases (typed, names variables, never values, no fetch)');
const expectUnconfigured = (label, envObj, mustMention) => {
  const f = mockFetch(() => jsonResponse({}));
  try {
    loadLlmConfig(envObj);
    ok(false, `${label}: expected LlmNotConfigured`);
  } catch (e) {
    const good = e instanceof LlmNotConfigured && mustMention.every((m) => e.message.includes(m)) && !e.message.includes(SENTINEL_KEY) && f.calls.length === 0;
    ok(good, `${label}: LlmNotConfigured mentions ${mustMention.join(', ')}; key never echoed; fetch not called`);
  }
};
expectUnconfigured('missing model', env({ LLM_API_KEY: SENTINEL_KEY }), ['LLM_MODEL']);
expectUnconfigured('missing key', env({ LLM_MODEL: 'm' }), ['LLM_API_KEY']);
expectUnconfigured('unknown provider', env({ LLM_PROVIDER: 'bedrock', LLM_MODEL: 'm', LLM_API_KEY: SENTINEL_KEY }), ['bedrock', 'openai', 'anthropic', 'gemini', 'azure', 'ollama']);
expectUnconfigured('azure without URL', env({ LLM_PROVIDER: 'azure', LLM_MODEL: 'dep', LLM_API_KEY: SENTINEL_KEY }), ['LLM_API_URL']);
ok(DEFAULT_SYSTEM_PROMPT.includes('مستشار تطوير مهني') && !/السعودية|Saudi/.test(DEFAULT_SYSTEM_PROMPT), 'default system prompt is a learning advisor and location-agnostic');

console.log('\n[3] chat — request shape and response parsing per provider (mocked fetch)');
{
  const f = mockFetch(() => jsonResponse({ choices: [{ message: { role: 'assistant', content: 'PLAN-OPENAI' } }] }));
  const out2 = await chat(loadLlmConfig(env({ LLM_MODEL: 'gpt-x', LLM_API_KEY: 'k-openai' })), 'SYS', 'USR', f);
  const c = f.calls[0];
  ok(out2 === 'PLAN-OPENAI' && c.url.endsWith('/v1/chat/completions') && c.headers.authorization === 'Bearer k-openai' && c.body.model === 'gpt-x' && c.body.max_tokens === 2048 && c.body.messages[0].role === 'system' && c.body.messages[0].content === 'SYS' && c.body.messages[1].content === 'USR', 'openai: bearer auth, model + max_tokens + system/user messages, parses choices[0]');
}
{
  const f = mockFetch(() => jsonResponse({ content: [{ type: 'text', text: 'PLAN-' }, { type: 'text', text: 'ANTHROPIC' }] }));
  const out2 = await chat(loadLlmConfig(env({ LLM_PROVIDER: 'anthropic', LLM_MODEL: 'claude-x', LLM_API_KEY: 'k-ant' })), 'SYS', 'USR', f);
  const c = f.calls[0];
  ok(out2 === 'PLAN-ANTHROPIC' && c.url === DEFAULT_ENDPOINTS.anthropic && c.headers['x-api-key'] === 'k-ant' && c.headers['anthropic-version'] === '2023-06-01' && c.body.system === 'SYS' && c.body.messages[0].role === 'user' && c.body.messages[0].content === 'USR' && c.body.max_tokens === 2048 && !('authorization' in c.headers), 'anthropic: x-api-key + version headers, system + single user message, joins text blocks');
}
{
  const f = mockFetch(() => jsonResponse({ candidates: [{ content: { parts: [{ text: 'PLAN-' }, { text: 'GEMINI' }] } }] }));
  const out2 = await chat(loadLlmConfig(env({ LLM_PROVIDER: 'gemini', LLM_MODEL: 'gemini-x', LLM_API_KEY: 'k-g' })), 'SYS', 'USR', f);
  const c = f.calls[0];
  ok(out2 === 'PLAN-GEMINI' && c.url === `${DEFAULT_ENDPOINTS.gemini}/gemini-x:generateContent` && c.headers['x-goog-api-key'] === 'k-g' && c.body.systemInstruction.parts[0].text === 'SYS' && c.body.contents[0].parts[0].text === 'USR' && c.body.generationConfig.maxOutputTokens === 2048, 'gemini: model in path, x-goog-api-key, systemInstruction + contents, joins parts');
}
{
  const f = mockFetch(() => jsonResponse({ choices: [{ message: { content: 'PLAN-AZURE' } }] }));
  const cfg = loadLlmConfig(env({ LLM_PROVIDER: 'azure', LLM_MODEL: 'my dep', LLM_API_KEY: 'k-az', LLM_API_URL: 'https://r.openai.azure.com///' }));
  const out2 = await chat(cfg, 'SYS', 'USR', f);
  const c = f.calls[0];
  ok(out2 === 'PLAN-AZURE' && c.url === 'https://r.openai.azure.com/openai/deployments/my%20dep/chat/completions?api-version=2024-10-21' && c.headers['api-key'] === 'k-az' && !('authorization' in c.headers) && c.body.messages[0].content === 'SYS' && !('model' in c.body), 'azure: deployment path with trailing slashes trimmed, api-key header, no model in body, default api-version');
}
{
  const f = mockFetch(() => jsonResponse({ choices: [{ message: { content: 'PLAN-OLLAMA' } }] }));
  const out2 = await chat(loadLlmConfig(env({ LLM_PROVIDER: 'ollama', LLM_MODEL: 'llama3.1' })), 'SYS', 'USR', f);
  const c = f.calls[0];
  ok(out2 === 'PLAN-OLLAMA' && c.url === DEFAULT_ENDPOINTS.ollama && !('authorization' in c.headers) && c.body.model === 'llama3.1', 'ollama: local endpoint, no auth header');
}

console.log('\n[4] chat — upstream errors are sanitized (body never read, never surfaced)');
for (const [label, cfgEnv] of [
  ['openai', { LLM_MODEL: 'm', LLM_API_KEY: SENTINEL_KEY }],
  ['anthropic', { LLM_PROVIDER: 'anthropic', LLM_MODEL: 'm', LLM_API_KEY: SENTINEL_KEY }],
  ['gemini', { LLM_PROVIDER: 'gemini', LLM_MODEL: 'm', LLM_API_KEY: SENTINEL_KEY }],
  ['azure', { LLM_PROVIDER: 'azure', LLM_MODEL: 'm', LLM_API_KEY: SENTINEL_KEY, LLM_API_URL: 'https://r.openai.azure.com' }],
  ['ollama', { LLM_PROVIDER: 'ollama', LLM_MODEL: 'm' }],
]) {
  const f = mockFetch(() => new Response(SENTINEL_BODY, { status: 503, headers: { 'content-type': 'text/plain' } }));
  try {
    await chat(loadLlmConfig(env(cfgEnv)), 'SYS', 'USR-Attachment-TEXT-SENTINEL', f);
    ok(false, `${label}: expected LlmUpstreamError`);
  } catch (e) {
    const good = e instanceof LlmUpstreamError && e.status === 503 && e.provider === label && !e.message.includes('SENTINEL') && !e.message.includes(SENTINEL_KEY) && !e.message.includes('USR-Attachment') && f.calls[0].bodyRead === false;
    ok(good, `${label}: LlmUpstreamError{provider,status}; message free of upstream body / key / prompt; body not read`);
  }
}

console.log('\n[5] chat — unconfigured never reaches fetch');
{
  const f = mockFetch(() => jsonResponse({}));
  try { await chat(loadLlmConfig(env({})), 'SYS', 'USR', f); } catch (e) { ok(e instanceof LlmNotConfigured && f.calls.length === 0, 'unconfigured: throws before any network call'); }
}

console.log(`\n${failed === 0 ? 'ALL PASS' : 'FAILURES'}: ${passed} passed, ${failed} failed\n`);
process.exit(failed === 0 ? 0 : 1);
