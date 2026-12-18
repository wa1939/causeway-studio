# Feature catalog

Every route, menu item, role and service in Causeway, audited from the code (`src/App.tsx`, the layouts, pages, hooks, migrations and `supabase/functions/`).

**Status legend** — ✅ covered by `npm test` (mocked, no network) · 🧪 rendered in the fixture harness with synthetic data — screenshot in [TOUR](TOUR.md) · 📖 audited in code, not exercised at runtime here · 🚫 needs a live system (Supabase, mail, identity provider, AI provider) and is **unverified** in this repository · ⚠️ known limitation.

## Roles

| Role (`user_roles.role`) | Granted by | Lands on | Sees |
|---|---|---|---|
| `member` · Member · عضو | Invitation (`/register?token=…`) or auto-linked by verified e-mail on first sign-in (works with SSO) | `/member` | Own record, own tasks, evidence and progress |
| `task_lead` · Task lead · مسؤول المهام | Admin → Users → invite (`/register-task-lead?token=…`) | `/task-lead` | Tasks they published and submissions to them — not an org-wide reviewer |
| `coordinator` · Coordinator · منسّق | Admin → Users → invite | `/coordinator` | Members whose `coordinator_ids` contains them; admin routes with the same scope |
| `admin` · Workspace admin · مشرف المساحة | Bootstrap ([Authentication](AUTHENTICATION.md#bootstrap-the-first-admin)) or `create-admin-user` | `/admin` | Everything |

Route guards (`src/components/auth/ProtectedRoute.tsx` → `decideAccess`, tested in `scripts/test-roles.mjs`): authenticated → role → member record → terms accepted → profile ≥ 70 % (or `profile_completed_at`). Admins and coordinators may open member pages in **preview mode** (a banner says so). Admins and coordinators pass the broad client route check before task-lead checks. This does not assign a task-lead role or prove access to another person’s submissions. A task lead without an admin or coordinator role does not pass admin-only screens.

---

## Member portal — `/member/*` (menu in `MemberLayout.tsx`)

| Nav | Path | What the member does | Depends on | Source | Status |
|---|---|---|---|---|---|
| — | `/member/welcome` | Lands after registration: what the program is, the steps ahead, the tracks | — | `member/Welcome.tsx` | 📖 |
| — | `/member/terms` | Reads the participation terms and e-signs them (version, time, IP, user agent recorded) | `terms_acceptance` (unique per member) | `member/Terms.tsx` | 📖 |
| ملفي | `/member/profile` | Portfolio attachment (private bucket), skills, bio, links, location, level; completion % recalculated on save | Storage bucket `attachments` | `member/Profile.tsx` · RPC `calculate_profile_completion` | 📖 |
| مساحتي | `/member` | Home — **next step first** (in-progress task → claimed task → awaiting review → open task → profile → tracks), then weekly points target, KPI cards (points, certificates in review, check-ins, active tasks), daily-activity tiles and onboarding steps | `members`, `tasks`, `point_transactions` | `member/Dashboard.tsx` · `src/lib/nextAction.ts` ✅ | 🧪 [shot](TOUR.md#choose-the-next-action) · 📱 |
| مساراتي | `/member/tracks` | Picks one or more tracks — group projects · learning circles · mentoring · workshops · challenges · open tasks — with priority; every track is open to every member | `track_preferences` | `member/Tracks.tsx` · labels in `types/auth.ts` | 🧪 [shot](TOUR.md#select-tracks) |
| المهام | `/member/tasks` | Filter by stage and interest area; expand the brief for contact and dates. Claim, start, submit a supporting link for review or withdraw. The submission form keeps the draft on failure | `tasks` (`available` → `claimed` → `in_progress` → `submitted` → `approved` / `rejected`) | `member/Tasks.tsx` · `useAvailableTasks` / `useMyTasks` | 🧪 [shot](TOUR.md#find-work-by-stage) |
| الأنشطة | `/member/learning` | Uploads completion certificates for approval (points on approval); external learning link | `certificates` | `member/Learning.tsx` | 📖 |
| المتابعة | `/member/checkins` | Logs check-ins with a mentor, coordinator or peer: counterpart, date, type (online / in person / written), notes, proof; points awarded | `checkin_logs`, RPC `award_points` | `member/Checkins.tsx` | 📖 |
| الجلسات | `/member/sessions` | Books a session (external booking link); preparation tips | `sessions`, link in `app_settings` | `member/Session.tsx` | 📖 ⚠️ shows "service unavailable" until the link is configured |
| خطتي | `/member/development-plan` | Generates an **AI-assisted plan** from profile + optional attachment text/file + notes + learning goal; browses versions, downloads | `development_plans`, `generate-development-plan`, `LLM_*` | `member/DevelopmentPlan.tsx` · `functions/generate-development-plan/` | ✅ adapter · 🧪 🚫 live model |
| تقدّمي | `/member/points` | Weekly points, how points are earned, full ledger | `point_transactions`, `point_rules` | `member/Points.tsx` | 📖 |
| — | `/member/documents` | Program documents and references (routed, not in the menu) | — | `member/Documents.tsx` | 📖 |

## Task lead portal — `/task-lead/*` (menu in `TaskLeadLayout.tsx`)

| Nav | Path | What the task lead does | Depends on | Source | Status |
|---|---|---|---|---|---|
| قائمة المراجعة | `/task-lead` | Review queue: submissions awaiting a decision, distribution by interest area, status counts | `tasks` (own) | `task-lead/Dashboard.tsx` | 📖 |
| المهام | `/task-lead/tasks` | Publishes tasks (title, description, requirements, interest area, hours, capacity, dates); **approves** (hours × points-per-hour → points) or **rejects with a reason**; edits, cancels, deletes own tasks | `tasks`, `task_categories`, `cost_settings.points_per_hour`, `task-status-notification` | `task-lead/Tasks.tsx` · `useApproveTask`, `useRejectTask`, `useCreateTask`… | 🧪 [shot](TOUR.md#make-a-review-decision) |
| السجل | `/task-lead/history` | History and ratings of own tasks (star rating + private notes on approval) | `tasks.task_lead_rating`, `rating_notes` | `task-lead/History.tsx` | 📖 |

## Coordinator — `/coordinator` (inside the admin shell; admin nav shows **مجموعتي** for coordinators only)

| Path | What the coordinator does | Depends on | Source | Status |
|---|---|---|---|---|
| `/coordinator` | **My group**: assigned members only — status, interest area, 30-day points, last login, who needs a hand this week; opens the member file to add a note | `members.coordinator_ids` scoping in `useMemberEngagement` | `coordinator/Group.tsx` | 🧪 [shot](TOUR.md#follow-one-group) ✅ scope decisions |

## Workspace admin — `/admin/*` (menu in `AdminLayout.tsx`; ★ items are hidden from coordinators)

| Path | What the admin does | Depends on | Source | Status |
|---|---|---|---|---|
| `/admin` | Studio overview: active members · work in progress · submissions awaiting review · completed milestones; 7-day engagement; tasks by status; interest-area chart and track distribution; lists of what awaits review and who needs a hand | `members`, `tasks`, `point_transactions` | `admin/Dashboard.tsx` · `useProgramAnalytics` | 🧪 [shot](TOUR.md#view-studio-activity) |
| `/admin/members` | Roster: search, status / group / level filters, bulk select, **Export**, **Invite all**, download attachments, per-row actions (invite, assign coordinator, notes, budget, delete) | `members` + embedded `invitations` | `admin/Members.tsx` · `useMembers.ts` · `send-invite`, `download-all-attachments` | 🧪 🚫 e-mail |
| `/admin/members/:id` | Member file: basics, invitation & terms, budget, task history, certificates, notes | many tables | `admin/MemberDetail.tsx` | 📖 |
| `/admin/analytics` ★-free | Cross-filtered member analytics: status, track, interest area, coordinator, activity; CSV export | `useMemberEngagement` | `admin/Analytics.tsx` | 📖 |
| `/admin/tasks` | All tasks across task leads: create, edit, cancel, delete, approve / reject on behalf | `tasks` | `admin/Tasks.tsx` | 📖 |
| `/admin/costs` | Budget ledger (committed vs activated), settings (points per hour, currency), add entries | `cost_ledger`, `cost_settings` | `admin/Costs.tsx` · `useCosts.ts` | 📖 |
| `/admin/users` ★ | Members, users & roles, task-lead / coordinator invitations; record program completion or withdrawal | `user_roles`, `task_lead_invitations` | `admin/UserManagement.tsx` | 📖 |
| `/admin/import` ★ | **Excel import** (.xlsx/.xls/.xlsb): template with fictional example rows, drag-and-drop, validation preview (errors block, warnings don't), confirm → members + invitations; manual add | `lib/excel.ts` · `ImportMembersDialog.tsx` | `admin/Import.tsx` | 🧪 [shot](TOUR.md#import-a-roster) · columns in [Configuration](CONFIGURATION.md#5-excel-import-format) |
| `/admin/gamification` ★ | Point rules (enable/disable, values), certificate approval, points ledger, monthly reset with archive | `point_rules`, `certificates`, `points_reset_log` | `admin/Gamification.tsx` | 📖 |
| `/admin/settings` ★ | Budget settings and app settings (announcement popup) | `app_settings`, `cost_settings` | `admin/Settings.tsx` | 📖 |

Coordinators get the same shell with ★ items hidden; the analytics hooks filter member queries to `coordinator_ids ∋ user.id`, where scoped queries are used. The route matrix and scope labels are unit-tested; query filters and deployed row-level policies need separate tests with distinct accounts.

---

## Cross-cutting services

**E-mail** 🚫 — `send-invite` (member, task-lead, coordinator and admin invitations), `reset-password`, `status-change-notification`, `task-status-notification`. All need `RESEND_API_KEY`, `EMAIL_FROM` (validated ✅ `scripts/test-email-from.mjs`) and `SITE_URL`. Delivery is not exercised here.

**Points engine** ✅ 📖 — append-only `point_transactions`; the only writer is the `award_points` RPC (idempotent per reference). Rules are admin-editable; task approvals award `hours × points_per_hour`.

**AI plans** ✅ 🚫 — provider adapter (`openai` · `anthropic` · `gemini` · `azure` · `ollama`, plus any OpenAI-compatible endpoint). Missing configuration → 503; upstream errors → 502 `{provider, status}` only. Caller must be the member or admin / coordinator. Covered by `scripts/test-llm-adapter.mjs`; no live model called.

**Single sign-on** ✅ 🚫 — `src/lib/sso.ts` + `AuthContext.signInWithSso`; contract verified against `@supabase/auth-js 2.120.0`; request construction covered by `scripts/test-sso.mjs` (22 checks). Okta and any other OIDC IdP are `custom:<id>`; live flows are not verified here — see [Authentication](AUTHENTICATION.md).

**Roles, scope, selection** ✅ — `scripts/test-roles.mjs` (39 checks): role enum, track and status label coverage, the full route-access matrix per role, post-login landing, data-scope labels and the next-action priority on the member home.

**Audit · notifications · storage** 📖 — `audit_log` (imports, exports, edits), `notification_log`, private bucket `attachments` with signed URLs.

## Known limitations

- **Markdown tables in AI plans render as plain text** — lists and headings render; plans containing tables show raw `|`.
- **Arabic-only UI.** Data is bilingual (`name_ar`/`name_en`, Arabic track labels with English names in config) but there is no language switch; direction is fixed RTL.
- **Session booking** depends on an external booking link in `app_settings`; without it the page says the service is unavailable.
- **Import upserts** by `member_code`; the preview step is the only dry-run.
- **SAML identities never link to password accounts** (Supabase behaviour) — pick one sign-in method per deployment or pre-import the roster for SSO.
- **Ollama** as the AI provider only works when Supabase is self-hosted on the same network as the model host.

## What is verified where

| Check | Command | Scope |
|---|---|---|
| AI adapter (5 providers, unconfigured, sanitised errors) | `npm test` → `test-llm-adapter.mjs` | ✅ mocked `fetch` |
| E-mail sender validation + mocked handler | `npm test` → `test-email-from.mjs` | ✅ |
| Edge functions transpile | `npm test` → `test-functions-compile.mjs` | ✅ |
| SSO request contract, login modes, provider ids | `npm test` → `test-sso.mjs` | ✅ |
| Roles · access matrix · scope · next-action selection | `npm test` → `test-roles.mjs` | ✅ |
| UI renders with data (every role) | `npx vite --config fixtures/vite.config.ts` | 🧪 screenshots |
| Typecheck · lint · budget · build | `npm run typecheck && npm run lint && npm run build` | ✅ |
