// Lint budget: the codebase inherited 107 `any` usages from its low-code origins.
// This script fails CI if that number grows. Lower the baseline as they are removed.
import { ESLint } from "eslint";

const BASELINE = 107;
const RULE = "@typescript-eslint/no-explicit-any";

const results = await new ESLint().lintFiles(["."]);
const count = results.reduce(
  (n, r) => n + r.messages.filter((m) => m.ruleId === RULE).length,
  0,
);

if (count > BASELINE) {
  console.error(`\n✖ Lint budget exceeded: ${count} '${RULE}' warnings (budget ${BASELINE}).`);
  console.error("  New code must not introduce `any` — type it properly or use `unknown`.");
  process.exit(1);
}
console.log(`Lint budget OK: ${count}/${BASELINE} '${RULE}' warnings.`);
