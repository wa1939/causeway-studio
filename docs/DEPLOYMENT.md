# Deployment

## Prerequisites

- Node 22+ (the locked `supabase-js` requires it; CI uses 22) — install with `npm ci`
- [Supabase CLI](https://supabase.com/docs/guides/cli) (platform installer or `npx supabase`)
- A Supabase project (free tier is enough to start; SAML SSO needs Pro)
- A [Resend](https://resend.com) account with a **verified sending domain**
- Somewhere to host static files: Vercel, Netlify, Cloudflare Pages, or your own nginx

## 1. Supabase project

```bash
npx supabase login
npx supabase link --project-ref <your-project-ref>
npx supabase db push                     # applies all 52 migrations
npx supabase functions deploy              # per-function settings come from supabase/config.toml
```

Function verification is configured **per function** in `supabase/config.toml`, never with a blanket flag. Eleven functions set `verify_jwt = false` because they are called from the browser with the user's session and verify the caller themselves (record owner, or workspace admin / coordinator / task lead) — see the authorization table in [ARCHITECTURE](ARCHITECTURE.md#edge-functions-and-authorization). `bulk-delete-members` has no override, so the gateway verifies its JWT before the function's own admin check; `reset-password` is intentionally public and validates a one-time token. Do not add `--no-verify-jwt` to the deploy command.

Secrets:

```bash
npx supabase secrets set \
  RESEND_API_KEY=re_xxx \
  EMAIL_FROM="Causeway <noreply@your-domain.com>" \
  APP_NAME="Causeway" \
  SITE_URL=https://causeway.your-domain.com \
  LLM_PROVIDER=openai LLM_MODEL=gpt-4o-mini LLM_API_KEY=sk-xxx   # or anthropic / gemini / azure / ollama — docs/CONFIGURATION.md#bring-your-own-ai
```

Secrets are key=value pairs; `secrets set` accepts several at once. `EMAIL_FROM` is **required** by every email function and is validated — a missing or malformed sender makes them answer 503 before sending anything (see [Configuration → Email sender](CONFIGURATION.md#email-sender)). AI plans are optional — without `LLM_*` the rest of the app works and the feature explains what's missing.

Storage: the migrations create the private `attachments` bucket and its policies.

Auth settings (dashboard → Authentication):
- **URL Configuration → Site URL**: your app URL; **Redirect URLs**: add it (Supabase adds `/auth/v1/callback` itself for OAuth).
- **Providers**: configure SSO if used — [AUTHENTICATION.md](AUTHENTICATION.md).
- **Email → Confirm email**: off for invitation-only programs (admins import the program), on if you allow self-signup.

Bootstrap the first admin: [AUTHENTICATION.md#bootstrap-the-first-admin](AUTHENTICATION.md#bootstrap-the-first-admin).

## 2. Build the app

```bash
npm ci
cp .env.example .env    # VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY, optional VITE_SSO_*
npm run build           # → dist/
```

The build fails fast if the Supabase variables are missing at runtime (clear error on load), so set them before deploying.

## 3. Host

### Vercel

- Framework preset: **Vite**
- Build `npm run build`, output `dist`
- Environment variables: the `VITE_*` set
- SPA fallback: Vercel reads `vercel.json` — included:
  ```json
  { "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }] }
  ```
  Deep links like `/register?token=…` and `/reset-password?token=…` must land on `index.html`.

### Netlify

- Build `npm run build`, publish `dist`
- `public/_redirects` is included: `/*  /index.html  200`

### Cloudflare Pages

- Build `npm run build`, output `dist`
- Add a **Single Page Application** rule in Pages → Routing (or `_redirects` is honoured automatically).

### Self-hosted (nginx)

```nginx
server {
  root /var/www/causeway/dist;
  index index.html;
  location / { try_files $uri $uri/ /index.html; }
  location ~* \.(js|css|svg|png)$ { expires 30d; add_header Cache-Control "public, immutable"; }
}
```

Headers: enable HSTS and `Referrer-Policy: strict-origin-when-cross-origin`. No CSP is set by the app; if you enforce one, allow `https://*.supabase.co` for `connect-src` and your IdP origin for `form-action`/`navigate-to`.

## 4. Verify

1. Open `/login` — the Causeway mark renders, no console errors about missing env.
2. Sign in as the bootstrap admin → `/admin` loads.
3. **Admin → Users → invite a task_lead** → the email arrives from `EMAIL_FROM` → the link opens `/register-task-lead?token=…`.
4. Import one test member → send invite → complete terms, profile, tracks.
5. Upload a Attachment → the file lands in `attachments/` and the signed URL opens.

## 5. Local development with the real stack

```bash
npx supabase start            # Docker: Postgres, Auth, Studio, Inbucket (mail catcher)
npx supabase db reset         # migrations
npx supabase functions serve  # http://localhost:54321/functions/v1
# .env: VITE_SUPABASE_URL=http://localhost:127.0.0.1:54321  key from `supabase status`
npm run dev
```

Inbucket at `http://localhost:54324` shows outbound email without Resend.

## 6. Operating checklist

- Rotate `RESEND_API_KEY`, `LLM_API_KEY` and any other token from Supabase → Settings → Secrets; redeploy is not required for function secrets.
- Review `audit_log` and `notification_log` periodically.
- Backups: Supabase daily backups on paid plans; for free, `pg_dump` on a schedule.
- Before changing RLS, test with a member, a task_lead and an account-task_lead account.
- Keep `supabase/migrations/` append-only.
