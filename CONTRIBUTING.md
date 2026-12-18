# Contributing to Causeway

Thanks for considering a contribution. This document gets you from clone to PR without surprises.

## Development setup

```bash
git clone https://github.com/wa1939/causeway-studio.git
cd causeway-studio
npm ci
cp .env.example .env        # point at a Supabase project (free tier is fine)
npm run dev
```

Node 22 or newer is required. The app throws early with a clear message if `VITE_SUPABASE_URL` or `VITE_SUPABASE_PUBLISHABLE_KEY` is missing.

### Backend

Schema lives in `supabase/migrations/`. To run everything locally:

```bash
npx supabase start          # Docker required — brings up Postgres, Auth, Studio
npx supabase db reset       # applies all migrations
npx supabase functions serve
```

Or link a hosted project (`npx supabase link --project-ref …`) and `db push`.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Vite dev server with HMR |
| `npm run typecheck` | `tsc --noEmit` over the app config |
| `npm run lint` | ESLint (errors fail) **and** the lint-budget guard |
| `npm run build` | Production bundle with vendor chunk splitting |
| `npm test` | AI adapter (mocked `fetch`), email-sender validation, and a compile sweep of every edge function — no network |
| `npm run preview` | Serve the production build locally |

CI runs typecheck → lint → build on every push and PR. All three must pass.

## Lint budget

The codebase inherited ~107 `any` usages from its low-code origins. `scripts/lint-budget.mjs` fails CI if that number grows. New code must be typed — use `unknown` and narrow, or proper `Database[...]` types from `src/integrations/supabase/types.ts`. If you remove `any`s, lower `BASELINE` in that script in the same PR.

## Making changes

1. **Branch** from `main`: `feat/short-description` or `fix/short-description`.
2. **Schema changes are migrations.** Never edit an applied migration — add a new timestamped file in `supabase/migrations/`. Regenerate `src/integrations/supabase/types.ts` with `npx supabase gen types typescript --project-id … > src/integrations/supabase/types.ts`.
3. **Keep branding out of components.** Names, domains and links belong in `src/config/brand.ts` or `.env`. Don't hard-code a company, sender address or URL.
4. **Respect the privacy model.** Members must never be shown budget data, private notes or another member's record. RLS is the source of truth — mirror it in the UI.
5. **RTL is the default.** New UI strings are Arabic-first; use `dir="ltr"` only for emails, URLs, codes and numbers that need it.
6. **Verify**: `npm run typecheck && npm run lint && npm test && npm run build`.

### Commit messages

Short imperative subject (≤ 72 chars), blank line, then the *why* if it isn't obvious. Reference issues with `#123`.

### Pull requests

- Fill in the template; link the issue
- Describe user-visible behaviour, not just the diff
- Screenshots for UI changes (RTL and, if layout-affected, narrow viewport)
- Confirm CI is green

## Edge functions

Deno + TypeScript. Use `Deno.env.get(...)` for secrets; set them with `supabase secrets set`. Never commit a key. Every function that mutates data must verify the caller's JWT and role the way `send-invite` does.

## Reporting security issues

Please do not open a public issue for vulnerabilities. See [SECURITY.md](SECURITY.md).

## License

By contributing you agree that your contributions are licensed under Apache-2.0.
