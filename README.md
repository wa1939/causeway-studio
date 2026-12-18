<p align="center">
  <img src="docs/branding/masthead.svg" width="100%" alt="Causeway · Project studio">
</p>

<p align="center">
  <strong>From a task brief to a reviewed submission, in Arabic.</strong><br>
  <span dir="rtl">اختر مهمة، وسلّم عملك، وتابع ملاحظات المراجع ونقاطك.</span>
</p>

<p align="center">
  <a href="#features"><img src="docs/branding/badge-app.svg" height="24" alt="app: Web"></a>
  <a href="README.ar.md"><img src="docs/branding/badge-ui.svg" height="24" alt="ui: Arabic RTL"></a>
  <a href="docs/ARCHITECTURE.md"><img src="docs/branding/badge-stack.svg" height="24" alt="stack: React 18"></a>
  <a href="#single-sign-on"><img src="docs/branding/badge-auth.svg" height="24" alt="auth: Supabase"></a>
  <a href="LICENSE"><img src="docs/branding/badge-code.svg" height="24" alt="code: Apache 2.0"></a>
</p>

<p align="center"><a href="#quick-start">Try Causeway</a> · <a href="#features">Features</a> · <a href="#screenshots">Screenshots</a> · <a href="#single-sign-on">SSO</a> · <a href="#ai-plans">AI plans</a> · <a href="#self-hosting">Self-host</a> · <a href="README.ar.md">العربية</a></p>

**Causeway** is a self-hosted project studio for teams that share a pool of work. Members can pick up a task and submit it, reviewers can give a decision, and coordinators can see who needs a hand. The interface is Arabic, with right-to-left navigation.

<p align="center">
  <a href="docs/assets/tour-tasks.png"><img src="docs/assets/tour-tasks.png" alt="Filter tasks by stage and category" width="920"></a>
</p>

*The task board for a fictional exhibition. These screenshots come from the running Arabic app with sample records. Click a screen to see the original.*

## Quick start

**Try all four roles locally.** You need Node.js 22 and npm. The preview does not require a database, mail service or AI provider.

```sh
git clone https://github.com/wa1939/causeway-studio.git
cd causeway-studio
npm ci
npx vite --config fixtures/vite.config.ts
```

| Open a workspace | Try this first |
| --- | --- |
| [Member · العضو](http://127.0.0.1:4731/member/tasks?as=member) | Select **متاحة**, open the claim dialog and cancel. Expand the task already in progress to see the requirements. |
| [Task lead · مسؤول المهام](http://127.0.0.1:4731/task-lead?as=task_lead) | Open the oldest submission. Compare the brief with the review controls. |
| [Coordinator · المنسّق](http://127.0.0.1:4731/coordinator?as=coordinator) | Review recent activity and who might need follow-up. |
| [Admin · الإدارة](http://127.0.0.1:4731/admin?as=admin) | Open the import screen and look at the spreadsheet template. |

The [preview](fixtures/README.md) gives each role separate, in-memory examples. It is not a live multi-user session or a way to sign into a deployment.

## Features

### One brief, two sides of the desk

A member opens **مسودة مخطط قاعة العرض**. The brief asks for a floor plan with tables, walkways and space for workshops. The member can see the start date, deadline, reviewer and estimated points before sending a link.

| [Task details](docs/assets/tour-task-detail.png) | [Submit for review](docs/assets/tour-submit.png) |
| :---: | :---: |
| <a href="docs/assets/tour-task-detail.png"><img src="docs/assets/tour-task-detail.png" alt="Expand a task for the contact, dates and requirements" width="452"></a> | <a href="docs/assets/tour-submit.png"><img src="docs/assets/tour-submit.png" alt="Open the submission form without sending work" width="452"></a> |
| Read the requirements and contact the lead. | Add the work link. A failed submission keeps the draft. |

The review queue shows a different brief: the entrance lighting. The reviewer can inspect what was requested, approve with a rating or return it with a note. [Decision history](docs/assets/tour-history.png) and the [member’s point ledger](docs/assets/tour-points.png) answer different questions: what was decided and what was credited.

<p align="center">
  <a href="docs/assets/tour-review.png"><img src="docs/assets/tour-review.png" alt="Open a submission for review without recording a decision" width="900"></a>
</p>

### Six ways to take part

Choose among **tasks, workshops, challenges, learning circles, group projects and mentoring**. Members can also record check-ins with evidence, submit certificates, follow a practice-session booking link and return to their files.

| [Choose tracks](docs/assets/tour-tracks.png) | [Follow a group](docs/assets/tour-coordinator.png) |
| :---: | :---: |
| <a href="docs/assets/tour-tracks.png"><img src="docs/assets/tour-tracks.png" alt="Compare participation tracks and select the ones that fit" width="452"></a> | <a href="docs/assets/tour-coordinator.png"><img src="docs/assets/tour-coordinator.png" alt="Read group progress and identify members who need follow-up" width="452"></a> |
| Members choose how to participate. | Coordinators review activity and follow up. |

### Studio administration

- **Roster:** import a validated spreadsheet, invite people, assign coordinators and maintain [member files](docs/assets/tour-admin-members.png). [Open the import dialog](docs/assets/tour-import.png)
- **Work:** manage categories, inspect [tasks across the studio](docs/assets/tour-admin-tasks.png), and follow progress through [analytics](docs/assets/tour-admin-analytics.png).
- **Recognition and costs:** configure [point rules and achievements](docs/assets/tour-admin-gamification.png), review certificates and compare [committed and activated costs](docs/assets/tour-admin-costs.png).

[Every feature by role](docs/FEATURES.md) · [Admin dashboard](docs/assets/tour-admin.png) · [Mobile task board](docs/assets/tour-task-mobile.png)

## AI plans

The studio works without AI. If you enable personal plans, members can request one and revisit [plan history](docs/assets/tour-plan.png). The example history is fictional.

| Server setting | Purpose |
| --- | --- |
| `LLM_PROVIDER` | `openai`, `anthropic`, `gemini`, `azure` or `ollama` |
| `LLM_MODEL` | Model name, or the deployment name for Azure |
| `LLM_API_KEY` | Server-side provider credential when required |
| `LLM_API_URL` | Endpoint for an OpenAI-compatible service, Azure or your own model host |

[Bring your own AI](docs/CONFIGURATION.md#bring-your-own-ai) explains which settings each adapter needs. Review the profile information sent to that service before enabling it. Keep keys out of browser variables.

## Single sign-on

Choose one provider for the studio. **Causeway supports OAuth, custom OpenID Connect and SAML.** Signing in identifies someone; their studio role decides where they land.

<p align="center">
  <a href="docs/assets/production-login.png"><img src="docs/assets/production-login.png" alt="Open ordinary sign-in from a production build" width="248"></a>&ensp;
  <a href="docs/assets/sso-mixed-ar-390.png"><img src="docs/assets/sso-mixed-ar-390.png" alt="Microsoft Entra ID next to email sign-in" width="248"></a>&ensp;
  <a href="docs/assets/sso-only-ar-390.png"><img src="docs/assets/sso-only-ar-390.png" alt="Studio SAML as the only sign-in button" width="248"></a>
</p>
<p align="center"><sub><b>1</b> Email and password &nbsp; · &nbsp; <b>2</b> Microsoft and email &nbsp; · &nbsp; <b>3</b> Studio SAML only</sub></p>

**Start with Microsoft Entra ID and keep email available.** Enable Azure in Supabase, then add these public options to `.env.local` and restart Vite or rebuild:

```dotenv
VITE_SSO_PROVIDER=azure
VITE_SSO_LABEL="الدخول بحساب Microsoft"
VITE_SSO_SCOPES="openid email profile"
VITE_SSO_ONLY=false
```

| Register this address | Where it belongs |
| --- | --- |
| `https://<project-ref>.supabase.co/auth/v1/callback` | Microsoft app registration → Web redirect URI. Use the exact callback shown by Supabase. |
| `https://studio.example.org/login` | Supabase → Auth → Redirect URLs. Replace the example origin with your app’s origin. |

For SAML, use `VITE_SSO_PROVIDER=saml` with `VITE_SSO_DOMAIN` set to the domain of the configured connection. The SAML flow does not use the OAuth callback as its ACS endpoint.

[Provider setup and troubleshooting](docs/AUTHENTICATION.md#single-sign-on) · [Reproduce the three screens](docs/AUTHENTICATION.md#compare-sign-in-modes) · [Arabic layout](docs/assets/sso-mixed-ar-360.png)

The screenshots show three signed-out builds. Test the round trip with your own provider before hiding the password form.

## Self-hosting

1. [Create the Supabase project](docs/DEPLOYMENT.md), apply migrations, set up private storage and deploy the functions. [Bootstrap the first admin](docs/AUTHENTICATION.md#bootstrap-the-first-admin).
2. Copy `.env.example` to `.env.local`. Configure the frontend URL and publishable key. For invitations, configure a [verified sender](docs/CONFIGURATION.md#email-sender) and your production `SITE_URL` on the server.
3. Serve `dist/` over HTTPS with a single-page fallback. Before importing a full roster, invite a test member, submit one task and check the reviewer’s decision from the member account.

**Data and privacy.** The studio can hold member profiles, attachments, notes and costs. Confirm what each role can read and change in your own installation. A hidden menu is not an authorization check. [How access is enforced](docs/ARCHITECTURE.md#roles-and-where-they-are-enforced)

## Screenshots

**[Take the guided tour](docs/TOUR.md)** · 39 browser captures, including 9 phone layouts · [Viewports, routes and image hashes](docs/screenshots.json)

<details>
<summary><strong>Browse all 39 screenshots by workflow</strong></summary>

**Choose the next action**

- [See the next task, work in progress and points](docs/assets/tour-member-home.png) · عربي
- [Check the same workspace on a phone](docs/assets/tour-member-home-mobile.png) · عربي
- [Start the member orientation](docs/assets/tour-welcome.png) · عربي
- [Review the accepted terms](docs/assets/tour-terms.png) · عربي
- [Edit the member profile and interests](docs/assets/tour-profile.png) · عربي

**Select tracks**

- [Compare participation tracks and select the ones that fit](docs/assets/tour-tracks.png) · عربي
- [Review saved plans and the optional generation controls — no model call](docs/assets/tour-plan.png) · عربي

**Find work by stage**

- [Filter tasks by stage and category](docs/assets/tour-tasks.png) · عربي
- [Read hours, deadlines and points on a phone](docs/assets/tour-task-mobile.png) · عربي
- [Open the claim confirmation without reserving a task](docs/assets/tour-claim.png) · عربي
- [Expand a task for the contact, dates and requirements](docs/assets/tour-task-detail.png) · عربي
- [Open the submission form without sending work](docs/assets/tour-submit.png) · عربي

**Make a review decision**

- [Triage submissions in the task lead’s inbox](docs/assets/tour-review-queue.png) · عربي
- [Open a submission for review without recording a decision](docs/assets/tour-review.png) · عربي
- [Inspect published tasks and their state](docs/assets/tour-lead-tasks.png) · عربي
- [Open the evaluation history](docs/assets/tour-history.png) · عربي

**Participation and records**

- [Check the points ledger](docs/assets/tour-points.png) · عربي
- [Review learning activities and certificates](docs/assets/tour-learning.png) · عربي
- [Record a check-in and supporting evidence](docs/assets/tour-checkins.png) · عربي
- [Find the external practice-session booking link](docs/assets/tour-sessions.png) · عربي
- [Return to files and submissions](docs/assets/tour-documents.png) · عربي

**Follow one group**

- [Read group progress and identify members who need follow-up](docs/assets/tour-coordinator.png) · عربي

**View studio activity**

- [See studio activity and jump to outstanding work](docs/assets/tour-admin.png) · عربي
- [Filter the roster and locate member files](docs/assets/tour-admin-members.png) · عربي
- [Inspect tasks across the workspace](docs/assets/tour-admin-tasks.png) · عربي
- [Compare participation and activity across groups](docs/assets/tour-admin-analytics.png) · عربي
- [Review points and achievement settings](docs/assets/tour-admin-gamification.png) · عربي
- [Inspect commitments and spending](docs/assets/tour-admin-costs.png) · عربي
- [Review workspace settings](docs/assets/tour-admin-settings.png) · عربي
- [Find role controls and invitation options](docs/assets/tour-admin-users.png) · عربي

**Import a roster**

- [Choose a spreadsheet or add a member](docs/assets/tour-admin-import.png) · عربي
- [Open the import dialog, before selecting a file](docs/assets/tour-import.png) · عربي

**Mobile sign-in**

- [Open ordinary sign-in from a production build](docs/assets/production-login.png) · عربي
- [Compare sign-in with a sample SSO provider on a phone](docs/assets/login-sso-mobile.png) · عربي
- [See the configured sign-in button on desktop](docs/assets/login-sso.png) · عربي

**Sign-in configurations**

- [Microsoft Entra ID next to email sign-in](docs/assets/sso-mixed-ar-390.png) · عربي
- [Studio SAML as the only sign-in button](docs/assets/sso-only-ar-390.png) · عربي
- [Microsoft Entra ID next to email sign-in · narrow layout](docs/assets/sso-mixed-ar-360.png) · عربي
- [Studio SAML as the only sign-in button · narrow layout](docs/assets/sso-only-ar-360.png) · عربي

</details>

## Development

React 18, TypeScript, Vite and Tailwind CSS on the client. Supabase provides Auth, PostgreSQL, Storage and Edge Functions. [Architecture](docs/ARCHITECTURE.md) · [Dependencies](package.json)

| Start here | What you’ll find |
| --- | --- |
| `src/pages/` · `src/components/studio/` | Member, review, coordinator and admin screens |
| `fixtures/` · `fixtures/mock/` | Separate sample identities, tasks and submissions |
| `src/lib/access.ts` · `src/hooks/` | Routing decisions and role-specific data access |
| `supabase/migrations/` · `supabase/functions/` | Database schema, access policies and server-side actions |

```sh
npm run dev        # Application with your project settings
npm run typecheck  # TypeScript
npm run lint       # Lint checks
npm test           # Local tests
npm run build      # Production files in dist/
```

[Configuration](docs/CONFIGURATION.md) · [Data model](docs/DATA_MODEL.md) · [Test the four roles](scripts/test-roles.mjs)

## Contributing

For a workflow change, name the role, the starting task state and the expected result. Include an Arabic screenshot with fictional records for visible changes.

[Contributor guide](CONTRIBUTING.md) · [Report a security issue privately](SECURITY.md) · [Changelog](CHANGELOG.md)

## License

[Apache License 2.0](LICENSE).

Built by [Waleed Alhamed](https://walhamed.com/) · [Back to quick start](#quick-start)
