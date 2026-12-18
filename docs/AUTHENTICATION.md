# Authentication & Single Sign-On

[Back to Causeway](../README.md) · [Provider reference](#single-sign-on) · [Check a deployment](#verify-a-sign-in)

Authentication happens before studio roles are resolved. An identity alone does not create the right member or grant reviewer access.

## Compare sign-in modes

<p align="center">
  <a href="assets/production-login.png"><img src="assets/production-login.png" alt="Open ordinary sign-in from a production build" width="241"></a>
  <a href="assets/sso-mixed-ar-390.png"><img src="assets/sso-mixed-ar-390.png" alt="Microsoft Entra ID next to email sign-in" width="241"></a>
  <a href="assets/sso-only-ar-390.png"><img src="assets/sso-only-ar-390.png" alt="Studio SAML as the only sign-in button" width="241"></a>
</p>
<p align="center"><sub><b>1</b> Email and password &nbsp; · &nbsp; <b>2</b> Microsoft and email &nbsp; · &nbsp; <b>3</b> Studio SAML only</sub></p>

Each screenshot is from a separate production build at `/login` in a 390 px Chromium viewport. No session was created. See the [360 px mixed layout](assets/sso-mixed-ar-360.png) and [360 px provider-only layout](assets/sso-only-ar-360.png) in Arabic.

### Two URLs for OAuth and OpenID Connect

| Destination | Set it in | Value |
| --- | --- | --- |
| Provider → Supabase | Your provider’s web application | The callback shown in Supabase, normally `https://<project-ref>.supabase.co/auth/v1/callback` |
| Supabase → Causeway | Supabase Auth → URL Configuration → Redirect URLs | `https://studio.example.org/login` (replace the example origin) |
| Local return | The development project’s Redirect URLs | `http://localhost:5173/login` if that is your actual Vite origin |

The provider returns to **Supabase**. Supabase then returns to **your app**. Match scheme, host, port and path exactly. Register the appropriate production Site URL separately. Use the callback shown by your project if you have a custom domain.

For [Microsoft Entra ID](https://supabase.com/docs/guides/auth/social-sign-in/auth-azure), choose Azure in Supabase and request the `email` scope. For a single-tenant app, the Azure Tenant URL is `https://login.microsoftonline.com/<tenant-id>`, not the OpenID discovery document. For [custom OIDC](https://supabase.com/docs/guides/auth/custom-oauth-providers), use the exact registered identifier, such as `custom:okta`. An OAuth domain hint does not enforce admission.

For **SAML**, use the metadata, entity ID and ACS URL supplied for the Supabase connection, not the OAuth redirect URI. The shared ACS URL normally ends in `/auth/v1/sso/saml/acs`. A connection-specific URL can differ. Confirm [SAML availability and endpoints](https://supabase.com/docs/guides/auth/enterprise-sso/auth-sso-saml) before enabling this mode.

### Reproduce the screens

First configure the [project and browser keys](DEPLOYMENT.md). The examples below are **alternative** sets of public Vite values. Replace the previous set rather than appending both. Put client secrets in Supabase, never in a `VITE_` variable. Restart `npm run dev` after changes; for a deployed site, rebuild and serve the new `dist/`.

**1 · Email sign-in.** Leave provider settings and the provider-only flag unset. Check that the password form is visible before making any changes.

**2 · Add a provider and keep the password form.** Enable the named providers in Supabase, then put these settings in `.env.local`. Remove providers you have not registered.

```dotenv
VITE_SSO_PROVIDER=azure
VITE_SSO_LABEL="الدخول بحساب Microsoft"
VITE_SSO_SCOPES="openid email profile"
VITE_SSO_ONLY=false
```

**3 · Show only the configured provider.** The second view is Microsoft plus email. The third is a SAML button for one configured domain. Replace the example domain with the domain on your own connection. Causeway displays one configured provider at a time.

```dotenv
VITE_SSO_PROVIDER=saml
VITE_SSO_DOMAIN=studio.example.org
VITE_SSO_LABEL="الدخول الموحّد للاستوديو"
VITE_SSO_ONLY=true
```

> **Keep a recovery path.** Verify sign-in in a separate browser before enabling `VITE_SSO_ONLY`. Hiding the password form is a frontend setting, not an authentication policy. To restore the form, set the flag to `false` and rebuild. Check the server’s email policy separately.

## Verify a sign-in

1. Start with a test account in a non-production project. Confirm the provider returns to `/login` on the intended origin. Reload the app and verify the authenticated destination.
2. Verify the destination with a member and a reviewer. The member may need to accept terms or finish a profile first. The review queue is `/task-lead`, the coordinator view is `/coordinator` and the admin desk is `/admin`.
3. Cancel at the provider. Check that the app gives the user a way to retry. Then check a disallowed account against your configured policy and confirm that it cannot reach protected data.
4. Sign out and reopen a role-specific page. Check that it requires sign-in again. For an installed app, repeat the test after reopening it from the home screen.

Run the local sign-in checks after installing dependencies:

```sh
npm run test:sso
```

These checks use local test doubles. They do not validate a production tenant, its policy or provider-issued credentials.

---

Causeway uses **Supabase Auth** (GoTrue) for identity and keeps application roles in Postgres. This document covers every supported way to sign in, how roles are resolved, and how to provision users when SSO is on.

```
Browser ──► Supabase Auth ──► auth.users ──► public.user_roles ──► role flags in AuthContext
                │                                   │
                │ (OAuth / OIDC / SAML)             └─ members.user_id (linked by email)
                ▼
         Identity provider (Entra ID, Google, Okta, Keycloak, SAML…)
```

Contents

1. [Roles](#roles)
2. [Email & password flows](#email--password-flows)
3. [Single Sign-On](#single-sign-on)
4. [Role provisioning for SSO users](#role-provisioning-for-sso-users)
5. [Bootstrap the first admin](#bootstrap-the-first-admin)
6. [Security notes](#security-notes)

---

## Roles

| Role (`public.user_roles.role`) | Portal | Sees |
|---|---|---|
| `admin` | `/admin/*` | Everything: all members, costs, settings, users, imports |
| `coordinator` | `/coordinator` and scoped admin views | Studio overview, member analytics and member files, with the member queries in those pages filtered to members assigned via `members.coordinator_ids`; other admin pages rely on RLS policies. What is enforced at which layer — and what was actually tested — is in [Architecture](ARCHITECTURE.md#roles-and-where-they-are-enforced). |
| `task_lead` | `/task-lead/*` | Tasks they created; submissions for those tasks |
| `member` | `/member/*` | Their own record. Pages are designed not to show budget data, private notes or another member's record. |

`AuthContext` loads roles from `user_roles` on every auth-state change, and resolves the member record by `members.user_id`. If none is linked yet, it calls the `SECURITY DEFINER` RPC `link_member_by_email`, which links a member whose `email` matches the signed-in user and whose `user_id` is still null. Route guards in `ProtectedRoute` then enforce role, terms acceptance and profile completion in that order.

---

## Email & password flows

### Member invitation

1. Admin imports the program (**Admin → Import**) or adds a member manually. Each member gets an `invitations` row with a random `token`.
2. Admin sends the invitation → edge function `send-invite` emails `${SITE_URL}/register?token=…` via Resend and marks the invitation `sent`.
3. Member opens the link. `Register.tsx` validates the token through `get_invitation_by_token`, pre-fills known fields, creates the Supabase Auth user with email + password, links `members.user_id`, inserts `user_roles ('member')`, flips status `invited → joined`.
4. `ProtectedRoute` routes them to `/member/terms`, then `/member/profile`, then `/member/tracks`.

### Task lead and coordinator invitations

For these two roles, Admin → Users → **Invite** creates a `task_lead_invitations` row with `intended_role`. For the first admin, see [role provisioning](#role-provisioning-for-sso-users). `send-invite` emails `${SITE_URL}/register-task-lead?token=…`; `RegisterTaskLead.tsx` creates the user with the intended role.

### Password reset

**Forgot password** → `reset-password` edge function → email from `EMAIL_FROM` with `${SITE_URL}/reset-password?token=…`. The user sets a new password on `/reset-password`. Requires `RESEND_API_KEY`, `EMAIL_FROM`, `SITE_URL` as Supabase secrets.

---

## Single Sign-On

### How Causeway does SSO

| Variable | Purpose |
|---|---|
| `VITE_SSO_PROVIDER` | Provider id. Unset = no SSO button. |
| `VITE_SSO_LABEL` | Button text. Default: «تسجيل الدخول الموحد» |
| `VITE_SSO_DOMAIN` | Required for `saml`. For OAuth providers it is passed as the `hd` login hint — Google honours it, others ignore it |
| `VITE_SSO_SCOPES` | Extra scopes. **Keycloak 22+ requires `openid`.** |
| `VITE_SSO_ONLY` | `true` (with a provider set) hides the email/password form |

### Verified against the installed library

Checked against `@supabase/supabase-js 2.120.0` / `@supabase/auth-js 2.120.0` (what the app installs):

- `signInWithOAuth({ provider, options: { redirectTo?, scopes?, queryParams? } })` — Causeway sends `redirectTo = <origin>/login`, `scopes` only when `VITE_SSO_SCOPES` is set, and `queryParams.hd` only when `VITE_SSO_DOMAIN` is set (Google honours it; others ignore it).
- `signInWithSSO({ domain | providerId, options: { redirectTo? } })` — used for `saml`; `VITE_SSO_DOMAIN` is **required** there and the app refuses to start the flow without it.
- The TypeScript `Provider` union lists 18 first-party ids (`apple azure bitbucket discord facebook figma github gitlab google kakao keycloak linkedin linkedin_oidc notion slack slack_oidc spotify twitch`). **Okta is not one of them** and there is no bare `custom` id: Okta (and any other OIDC IdP) is registered on the project as a *Custom* provider and addressed as `custom:<id>` — e.g. `custom:okta`. The free plan allows up to three custom providers. Causeway passes the string through and warns in the console for ids that don't look known, so a typo is visible.
- Request construction is covered by `scripts/test-sso.mjs` (22 checks). **This is not proof of a live identity provider** — callback handling (`detectSessionInUrl` → `onAuthStateChange` → role routing) needs a real project to verify.

OAuth flow: the login page shows one provider button → `AuthContext.signInWithSso()` → Supabase redirects to the IdP → IdP posts back to `https://<project-ref>.supabase.co/auth/v1/callback` → Supabase redirects to **`<your-app>/login`** with the session → `AuthContext` resolves roles → `Login.tsx` routes to `/admin`, `/coordinator`, `/task-lead`, `/member` or `/member/terms` according to the [role and terms checks](../src/lib/access.ts).

Every provider below needs the same **redirect URL** joined at the IdP:

```
https://<project-ref>.supabase.co/auth/v1/callback
```

### Microsoft Entra ID (Azure AD) — `azure`

**Azure portal → Microsoft Entra ID → App registrations → New registration**

1. Name: *Causeway*. Supported account types: *Single tenant* (recommended) or *Any organizational directory*.
2. Redirect URI: **Web** → `https://<project-ref>.supabase.co/auth/v1/callback`.
3. **Certificates & secrets** → New client secret → copy the **Value** (not the ID).
4. **API permissions** → add *openid*, *profile*, *email* (Delegated, Microsoft Graph) — these are usually present by default.
5. Note the **Application (client) ID** and **Directory (tenant) ID**.

**Supabase dashboard → Authentication → Providers → Azure (Microsoft)**: enable, paste *Client ID (Application)*, *Client Secret*, and for single-tenant set *Tenant URL* to
`https://login.microsoftonline.com/<tenant-id>`. Leave blank for multi-tenant.

**App:** `VITE_SSO_PROVIDER=azure` and `VITE_SSO_SCOPES="openid email profile"`. To keep personal Microsoft accounts out, use single-tenant.

### Google Workspace — `google`

1. **Google Cloud Console → APIs & Services → OAuth consent screen** → Internal (Workspace only) → add scopes `openid`, `…/auth/userinfo.email`, `…/auth/userinfo.profile`.
2. **Credentials → Create credentials → OAuth client ID → Web application** → Authorized redirect URI: `https://<project-ref>.supabase.co/auth/v1/callback`.
3. Copy *Client ID* and *Client Secret*.
4. **Supabase → Authentication → Providers → Google**: enable, paste both.
5. App: `VITE_SSO_PROVIDER=google`. Set `VITE_SSO_DOMAIN=company.com` to pass a Google `hd` login hint (users outside the domain can still sign in unless you enforce it — add an RLS check on `auth.users.email` ending in the domain if you need a hard stop).

### Okta — registered as `custom:okta`

Okta is not a first-party Supabase provider id. Register it as a **Custom** OIDC provider:

1. **Okta Admin → Applications → Create App Integration → OIDC – OpenID Connect → Web Application**.
2. Sign-in redirect URIs: `https://<project-ref>.supabase.co/auth/v1/callback`. Sign-out: leave empty.
3. Assignments: limit to your org/groups. Copy *Client ID*, *Client Secret*; your Okta issuer is `https://<org>.okta.com/oauth2/default`.
4. **Supabase → Authentication → Providers → Add provider → Custom**: enable, identifier `okta` (becomes `custom:okta`), issuer URL above, *Client ID*, *Client Secret*. Check the provider quota for your plan.
5. App: `VITE_SSO_PROVIDER=custom:okta`. Passing bare `okta` logs a console warning and fails at the provider.

### Keycloak — `keycloak`

1. **Keycloak admin → your realm → Clients → Create client**. Client type *OpenID Connect*, Client authentication **On** (confidential).
2. **Valid redirect URIs**: `https://<project-ref>.supabase.co/auth/v1/callback`. **Web origins**: your app URL.
3. *Credentials* tab → copy *Client Secret*.
4. **Supabase → Authentication → Providers → Keycloak**: enable, *Realm URL* (`https://kc.example.com/realms/<realm>`), *Client ID*, *Client Secret*.
5. App: `VITE_SSO_PROVIDER=keycloak` **and** `VITE_SSO_SCOPES=openid` (required since Keycloak 22).

### Any other OIDC provider — `custom:<name>`

Register the provider on the project (dashboard → Authentication → Providers → *Custom*, or via the Auth admin API):

```js
await supabase.auth.admin.customProviders.createProvider({
  provider_type: 'oidc',
  identifier: 'custom:acme',          // what you put in VITE_SSO_PROVIDER
  name: 'Acme SSO',
  client_id: '…',
  client_secret: '…',                 // stays on the server — never in the browser
  issuer: 'https://sso.acme.com',
  scopes: ['openid', 'profile', 'email'],
});
```

The IdP must allow the same callback URL. App: `VITE_SSO_PROVIDER=custom:acme`.

### SAML 2.0 — `saml`

SAML is available on Supabase **Pro plans and above** and is **disabled by default** — enable it on *Authentication → Providers*.

1. Get your project's SAML endpoints: `supabase sso info --remote=<project-ref>` → gives **Metadata URL**, **ACS URL**, **EntityID**.
2. Give those to the IdP admin (Entra ID *Enterprise application → SAML*, Okta *SAML 2.0 app*, etc.). `NameID` must be `emailAddress` or `persistent`.
3. Add the connection: `supabase sso add --type saml --remote=<project-ref> --metadata-url <idp-metadata-url> --domains <your-domain>` (or `--metadata-file`). Note the returned provider id / domain.
4. App: `VITE_SSO_PROVIDER=saml` and `VITE_SSO_DOMAIN=company.com`. Causeway calls `supabase.auth.signInWithSSO({ domain })`, which routes the user to the matching connection.

**SAML specifics to plan for:** SSO identities are **never linked** to an existing password account (a second `auth.users` row is created) and **emails are not unique** across SSO users. Pick one of: (a) run SSO-only, (b) pre-import members so their first sign-in is via SSO, or (c) accept duplicate accounts for anyone who once used a password.

### SSO-only mode

`VITE_SSO_ONLY=true` hides the password form when a provider is configured. With no provider, the app keeps the password form. Combine with **Authentication → Providers → Email → disable sign-ups** in Supabase so no password accounts can be created even via the API.

Invitations still work in this mode: `/register?token=…` validates the invitation (and marks it *opened*), but instead of a password form it shows the **SSO button**. After the identity provider redirects back, `AuthContext` links the imported member record by verified email and the terms gate starts. If you would rather skip invitations entirely, just pre-import the program — members can sign in via SSO straight away.

---

### Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| No SSO button on `/login` | `VITE_SSO_PROVIDER` unset at **build** time | Set it in `.env` / host env and rebuild — `VITE_*` values are baked into the bundle |
| `redirect_uri_mismatch` at the provider | Callback URL not registered, or wrong project ref | Register exactly `https://<project-ref>.supabase.co/auth/v1/callback` in the IdP app |
| Supabase error `provider is not enabled` / `Error getting provider id` | Provider disabled in Supabase, or id misspelled | Authentication → Providers → enable it; check spelling (a console warning flags unknown ids) |
| Redirects back to `/login` but no session | `redirectTo` host differs from **Site URL / Redirect URLs** in Supabase | Add your app origin under Authentication → URL Configuration |
| Signed in, lands on `/login` again | User has no `user_roles` row and no linked member record | Assign a role ([below](#role-provisioning-for-sso-users)) or import the program with matching e-mails |
| SAML: `domain` error | `VITE_SSO_DOMAIN` missing | Required for `saml` — it selects the connection |
| SAML: two accounts for one person | SSO identities never link to password accounts (Supabase) | Use SSO-only mode or pre-import the program |
| Works for one user, fails for another | Provider tenant restriction / `hd` not enforced | Entra: single-tenant app; Google: restrict OAuth consent to the organisation |

### Costs and prerequisites

| Item | Requirement |
|---|---|
| OAuth / OIDC providers (Entra ID, Google, Keycloak, …) | Any Supabase plan, including the free tier |
| Custom OIDC providers (`custom:<id>`, e.g. Okta) | Check the custom-provider allowance for your project |
| SAML 2.0 | Supabase **Pro** plan or above; SAML is disabled by default and must be enabled on the Auth providers page |
| Domain / tenant | Admin access to the identity provider to register the callback URL and client secret |
| E-mail (invitations, resets, notifications) | A [Resend](https://resend.com) account with a **verified sending domain**; free tier is enough for a pilot |

## Role provisioning for SSO users

SSO removes the "create account with password" step, so roles come from the database:

| Role | How it's granted |
|---|---|
| `member` | **Pre-import the program** (Admin → Import) with the email the IdP will assert. On first sign-in, `link_member_by_email` links the row and the terms gate starts. No token needed. |
| `admin` | Either the `handle_new_user_admin_check` trigger (email allowlist — edit the function, see below) or insert into `user_roles` manually after first sign-in. |
| `task_lead`, `coordinator` | **Admin → Users → Invite** (creates a password user — use this only if password sign-in is enabled). In SSO-only deployments: have the person sign in once via SSO, then an admin assigns the role in **Admin → Users**, or run the SQL below. |

Edit the admin allowlist (runs on every new `auth.users` row):

```sql
create or replace function public.handle_new_user_admin_check()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  admin_emails text[] := array['you@company.com'];   -- <-- your admins
begin
  if new.email = any(admin_emails) then
    insert into public.user_roles(user_id, role) values (new.id, 'admin')
    on conflict (user_id, role) do nothing;
  end if;
  return new;
end; $$;
```

Assign a role to an existing user:

```sql
insert into public.user_roles (user_id, role)
select id, 'task_lead' from auth.users where email = 'person@company.com'
on conflict (user_id, role) do nothing;
```

---

## Bootstrap the first admin

No migration creates users — that's deliberate. After `supabase db push`:

**Option A — dashboard**
1. Supabase → **Authentication → Users → Add user** → email + password, *Auto Confirm User* ✓.
2. SQL editor:
   ```sql
   insert into public.user_roles (user_id, role)
   select id, 'admin' from auth.users where email = 'you@company.com';
   ```
3. Sign in at `/login`.

**Option B — SSO-first**
1. Put your email in the `handle_new_user_admin_check` allowlist (above) **before** you sign in.
2. Configure SSO, click **Continue with SSO** once → the trigger grants `admin` automatically.

---

## Security notes

- `verify_jwt = false` in `supabase/config.toml` only moves the check into the function. **Every mutating function verifies the caller's JWT** (`auth.getUser(token)` or `auth.getClaims(token)`) and then authorizes by role or record ownership:
  - `generate-development-plan` — the member themself, or `admin` / `coordinator`
  - `task-status-notification` — the task's member may report `claimed` / `in_progress` / `submitted`; only `admin` / `task_lead` may send `approved` / `rejected`
  - `send-invite`, `status-change-notification`, `bulk-delete-members`, `download-all-attachments`, `get-users-with-emails`, `create-admin-user`, `assign-task-lead-role`, `get-task-users-info`, `get-my-coordinator` — authenticated; role-checked where they expose other users' data
  - `reset-password` is the **only public function**: it validates a recovery token and returns the same response whether or not an account exists (no enumeration)
- Upstream AI provider responses are **never** logged or returned to clients — the API answers with a status code and a generic message only.
- Invitations expire (default 7 days) and are single-use on registration; tokens are random UUIDs.
- Sessions are persisted in `localStorage` and refreshed automatically; set **Auth → Sessions → "Inactivity timeout"** in Supabase if your program requires it.
- For SAML, Supabase doesn't support Single Logout — rely on session timeboxes.
- Password policy, MFA and email-rate limits are configured in Supabase Auth, not in the app.
