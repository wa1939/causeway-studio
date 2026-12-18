# Architecture

## Shape

```
Browser (React 18 SPA, Vite, Tailwind, shadcn/ui, TanStack Query)
   │  HTTPS, supabase-js (PKCE)
   ├─▶ Postgres ── 22 tables, row-level security enabled on every table, SQL RPCs (award_points, get_member_points, calculate_profile_completion, get_member_id, link_member_by_email, get_invitation_by_token, get_task_lead_invitation_by_token)
   ├─▶ Auth ────── e-mail + password, OAuth/OIDC (`custom:<id>` for anything not first-party), SAML 2.0; roles in user_roles
   ├─▶ Edge Functions (Deno) ── invitations and notifications (Resend), AI plan adapter, admin operations
   └─▶ Storage ─── private bucket `attachments` (portfolio files, proofs); signed URLs only
```

Source layout: `src/lib/` pure, tested helpers (`access.ts`, `nextAction.ts`, `sso.ts`, `excel.ts`) · `src/contexts/AuthContext.tsx` session + role + member record · `src/components/auth/ProtectedRoute.tsx` wraps `decideAccess` · `src/hooks/` data access, member filtering and role-specific data hooks · `src/pages/{member,task-lead,coordinator,admin}/` · `src/config/brand.ts` the single customization file · `supabase/migrations/` the whole schema (52 files) · `supabase/functions/` edge functions · `fixtures/` synthetic-data renderer for screenshots and UI checks (never in the production bundle).

## Roles and where they are enforced

| Layer | What it does |
|---|---|
| `user_roles.role` | `member` · `task_lead` · `coordinator` · `admin`. Granted by invitation flows, `assign-task-lead-role`, or the bootstrap in AUTHENTICATION. |
| `decideAccess()` (`src/lib/access.ts`) | Route guard: admins and coordinators are allowed before the route-specific role checks; their member preview and coordinator-scoped queries are separate concerns. Task leads open task-lead routes; members pass terms → profile gates. Route access alone is not proof of data permissions. Covered by `scripts/test-roles.mjs`. |
| Hooks | Member queries in `useProgramAnalytics` apply `scope()` / `.contains('coordinator_ids', [user.id])` when the caller is a coordinator; the task-lead task lists filter to tasks where `assigned_by` is the caller. Other hooks rely on RLS. `scripts/test-roles.mjs` covers the scope *labels* and route decisions, not the query filters themselves. |
| RLS | SQL helper functions `is_admin()`, `is_task_lead()`, `is_coordinator()`, `has_role()`; policies restrict members to their own rows on the member tables, and ledger/role writes go through `security definer` RPCs. Verified here only to the extent that the migration chain loads all the policies in the migration files; policy behaviour is not exercised in this repository. |
| Member-facing screens | Designed not to render budget data, private notes or another member's record; task leads' ratings and review notes are shown only to the reviewer and as the member's own result. Checked by reading the pages, not by an automated test. |

## Edge functions and authorization

`verify_jwt` is set **per function** in `supabase/config.toml`. The table below is derived from reading each function; `scripts/test-functions-compile.mjs` only proves they transpile, and the adapter tests mock the model call — none of this was run against a deployed project. Functions marked *gateway* rely on Supabase to reject requests without a valid JWT; the others verify the caller's token inside the function because they need the caller's identity anyway.

| Function | Gateway JWT | Caller check in function | Scope |
|---|---|---|---|
| `send-invite` | off | `user_roles` | admin · coordinator |
| `status-change-notification` | off | `auth.getUser` | any authenticated caller; e-mails the member's coordinators |
| `task-status-notification` | off | `auth.getUser` + `user_roles` | task owner (task lead), or the member for their own claimed / in-progress / submitted tasks; privileged roles for review events |
| `generate-development-plan` | off | `auth.getUser` + `user_roles` | the member themself, or admin · coordinator |
| `download-all-attachments` | off | `auth.getUser` + `user_roles` | admin · coordinator (scoped to assigned members) |
| `get-users-with-emails` | off | `user_roles` | admin · coordinator · task lead (needed to resolve coordinator e-mails on import) |
| `get-task-users-info` | off | `auth.getUser` | authenticated; returns member names for tasks the caller can see |
| `get-my-coordinator` | off | `auth.getClaims` | the caller's own coordinator only |
| `assign-task-lead-role` | off | `user_roles` | admin |
| `create-admin-user` | off | `auth.getUser` + `user_roles` | admin (bootstrap of further admins) |
| `bulk-delete-members` | **on** | `auth.getUser` + `user_roles` | admin only |
| `reset-password` | off | one-time token | public by design; enumerates nothing (same response whether or not the e-mail exists) |

## Data flow of a task

`available` → (`useClaimTask`) `claimed` → (`useStartTask`) `in_progress` → (`useSubmitTask`) `submitted` → (`useApproveTask` | `useRejectTask`) `approved` | `rejected`; `useWithdrawFromTask` returns a claimed task to `available`. Approval computes points = `estimated_hours × cost_settings.points_per_hour` and writes a `point_transactions` row through the `award_points` RPC (idempotent per reference). Each transition calls `task-status-notification`, which e-mails the other party.

## Points engine

Append-only `point_transactions`; the only writer is the `award_points` RPC. Rules (`point_rules`) are admin-editable; seeded rules: daily login, check-in logged, certificate approved, task approved (dynamic), challenges-track entry, profile completed. Monthly reset archives into `points_reset_log`.

## AI plans (bring your own provider)

`generate-development-plan` builds a prompt from the member's profile (name, interest area, level, group, skills, bio, optional attachment text, notes, learning goal) and calls the adapter in `llm.ts` (`openai` · `anthropic` · `gemini` · `azure` · `ollama`, or any OpenAI-compatible endpoint via `LLM_API_URL`). Unconfigured → 503; upstream failure → 502 `{provider, status}` — provider bodies are never read, logged or returned. Tested with mocked `fetch` in `scripts/test-llm-adapter.mjs`; no live model is called in this repository.

## Synthetic fixture renderer

`fixtures/` aliases the Supabase client to an in-memory stand-in (relation embeds, RPCs, auth personas) and mounts the real `<App />`. It exists for screenshots and UI checks; nothing under `fixtures/` is imported by `src/`, it is excluded from the app's lint/typecheck scope, and the plain production build contains none of its strings (verified).
