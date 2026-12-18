// Compile sweep: every Deno function file must transpile cleanly.
// Catches duplicate declarations, bad template literals and other syntax errors that
// the app's tsc/eslint never see (supabase/functions is excluded from both).
import { transform } from 'esbuild';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'supabase', 'functions');
const files = [];
(function walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (p.endsWith('.ts')) files.push(p);
  }
})(root);

let failed = 0;
console.log(`\n[compile] transpiling ${files.length} function files`);
for (const f of files.sort()) {
  try {
    await transform(readFileSync(f, 'utf8'), { loader: 'ts', format: 'esm', target: 'es2022' });
    console.log(`  PASS  ${relative(root, f)}`);
  } catch (e) {
    failed++;
    const msg = (e?.errors ?? []).map((x) => `${x.text} @ ${x.location?.line}:${x.location?.column}`).join('; ') || String(e?.message ?? e);
    console.log(`  FAIL  ${relative(root, f)} — ${msg}`);
  }
}
console.log(`[compile] ${failed === 0 ? 'ALL PASS' : 'FAILURES'}: ${files.length - failed} passed, ${failed} failed\n`);
process.exit(failed === 0 ? 0 : 1);
