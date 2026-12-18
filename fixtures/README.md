# Fixture harness (dev/test only)

Renders the **real application** — routes, guards, layouts, pages, hooks — over an in-memory fake
Supabase client populated with **synthetic, obviously fictional data**. Used to capture the screenshots
in `docs/assets/` and to check the UI without a backend.

- Not part of the production bundle: nothing under `fixtures/` is imported by `src/`, it has its own
  Vite config/entry, and it is excluded from the app's ESLint/tsc scope.
- No forged sessions in production: the fake client lives only here; the app's own `AuthContext`,
  `ProtectedRoute` and role checks run unchanged against it.
- Data: `fixtures/mock/data.ts` — a fictional community makers club preparing a public showcase.
  Names use «العينة» ("the sample"), e-mails the reserved `.test` TLD, member codes `M-00x`.
  No real customer, location, date or programme number.

```bash
npx vite --config fixtures/vite.config.ts        # http://127.0.0.1:4731
```

| URL | Identity (`?as=`) | Screen |
|---|---|---|
| `/member?as=member` | member | home — next step first |
| `/member/tracks?as=member` | member | tracks |
| `/member/tasks?as=member` | member | tasks and submission |
| `/member/development-plan?as=member` | member | plan |
| `/task-lead/tasks?as=task_lead` | task lead | publish + review queue |
| `/coordinator?as=coordinator` | coordinator | my group (assigned members only) |
| `/admin?as=admin` · `/admin/members?as=admin` · `/admin/analytics?as=admin` | workspace admin | overview, roster, analytics |
| `/?as=admin&screen=import` | workspace admin | the real import dialog, open, on its upload step |
| `/login?as=none` | signed-out | login with the SSO button configured (`azure`, fictional label) |

A small ribbon on every screen states that the data is synthetic.

Notes from building the screenshots: the harness polyfills `requestAnimationFrame` with `setTimeout`
because Recharts' bar animation never advances on a virtual clock, and the fake client implements
PostgREST relation embeds (`*, terms_acceptance(…)`) because several pages read nested rows.
