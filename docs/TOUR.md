# Causeway · visual tour

[README](../README.md) · [Features](FEATURES.md) · [All capture details](screenshots.json)

39 browser captures, including 9 phone layouts. Each image is an original PNG from a running app in Chromium. Signed-in views use in-memory fictional records, not real accounts. No screens were drawn or generated as illustrations. Phone views use touch and a mobile viewport, not a physical device.

## Follow a task

Open **المهام**, choose **متاحة** and open a claim confirmation. Cancel it to leave the sample unchanged. Open the task already in progress, inspect its contact and deadline, then open **أرسل للمراجعة**. The reviewer example is a separate pending submission; no approval, email or points transaction was issued for these screenshots.

<p align="center">
  <a href="assets/tour-tasks.png"><img src="assets/tour-tasks.png" width="840" alt="Filter tasks by stage and category"></a>
</p>

Use the coordinator example for the group view and the administrator example to open the spreadsheet preview. No roster was uploaded. The plan screen shows sample history, not live model output.

## Reproduce a view

Use Node.js 22. From the project root, run:

```sh
npm ci
npx vite --config fixtures/vite.config.ts
```

Open the **local preview** links below while the server is running. The [capture list](screenshots.json) records each entry path, role, language, CSS viewport, pixel dimensions and SHA-256 of the original PNG. Use the language switch where available. For phone views, choose a mobile viewport in DevTools, usually 390 × 844. Long pages may include the entire scroll area. Text wrapping, times and rendering can vary by browser. The hashes identify the files in this repository, not a guarantee of identical future renders.

Each link selects one preview role. A sample SSO provider is configured in the preview. Use the Arabic labels from the task walkthrough to open the dialogs.

For **built app** entries use `npm run build` followed by `npx vite preview --host 127.0.0.1`, then open the listed route on the printed origin. Use a separate configured environment, never live secrets or private records in a demo.

## Screen index

Select a caption to open the full-resolution image. Local preview links load the starting route; use the described controls to reach a tab or dialog.

## Choose the next action

- [See the next task, work in progress and points](assets/tour-member-home.png) — member · AR · 1380 px · [local preview](http://127.0.0.1:4731/member?as=member)
- [Check the same workspace on a phone](assets/tour-member-home-mobile.png) — member · AR · 390 px · [local preview](http://127.0.0.1:4731/member?as=member)
- [Start the member orientation](assets/tour-welcome.png) — member · AR · 1280 px · [local preview](http://127.0.0.1:4731/member/welcome?as=member)
- [Review the accepted terms](assets/tour-terms.png) — member · AR · 1280 px · [local preview](http://127.0.0.1:4731/member/terms?as=member)
- [Edit the member profile and interests](assets/tour-profile.png) — member · AR · 1280 px · [local preview](http://127.0.0.1:4731/member/profile?as=member)

## Select tracks

- [Compare participation tracks and select the ones that fit](assets/tour-tracks.png) — member · AR · 1350 px · [local preview](http://127.0.0.1:4731/member/tracks?as=member)
- [Review saved plans and the optional generation controls — no model call](assets/tour-plan.png) — member · AR · 1350 px · [local preview](http://127.0.0.1:4731/member/development-plan?as=member)

## Find work by stage

- [Filter tasks by stage and category](assets/tour-tasks.png) — member · AR · 1350 px · [local preview](http://127.0.0.1:4731/member/tasks?as=member)
- [Read hours, deadlines and points on a phone](assets/tour-task-mobile.png) — member · AR · 360 px · [local preview](http://127.0.0.1:4731/member/tasks?as=member)
- [Open the claim confirmation without reserving a task](assets/tour-claim.png) — member · AR · 390 px · [local preview](http://127.0.0.1:4731/member/tasks?as=member)
- [Expand a task for the contact, dates and requirements](assets/tour-task-detail.png) — member · AR · 1350 px · [local preview](http://127.0.0.1:4731/member/tasks?as=member)
- [Open the submission form without sending work](assets/tour-submit.png) — member · AR · 1280 px · [local preview](http://127.0.0.1:4731/member/tasks?as=member)

## Make a review decision

- [Triage submissions in the task lead’s inbox](assets/tour-review-queue.png) — task_lead · AR · 1350 px · [local preview](http://127.0.0.1:4731/task-lead?as=task_lead)
- [Open a submission for review without recording a decision](assets/tour-review.png) — task_lead · AR · 1350 px · [local preview](http://127.0.0.1:4731/task-lead?as=task_lead)
- [Inspect published tasks and their state](assets/tour-lead-tasks.png) — task_lead · AR · 1350 px · [local preview](http://127.0.0.1:4731/task-lead/tasks?as=task_lead)
- [Open the evaluation history](assets/tour-history.png) — task_lead · AR · 1320 px · [local preview](http://127.0.0.1:4731/task-lead/history?as=task_lead)

## Participation and records

- [Check the points ledger](assets/tour-points.png) — member · AR · 1280 px · [local preview](http://127.0.0.1:4731/member/points?as=member)
- [Review learning activities and certificates](assets/tour-learning.png) — member · AR · 1280 px · [local preview](http://127.0.0.1:4731/member/learning?as=member)
- [Record a check-in and supporting evidence](assets/tour-checkins.png) — member · AR · 1280 px · [local preview](http://127.0.0.1:4731/member/checkins?as=member)
- [Find the external practice-session booking link](assets/tour-sessions.png) — member · AR · 1280 px · [local preview](http://127.0.0.1:4731/member/sessions?as=member)
- [Return to files and submissions](assets/tour-documents.png) — member · AR · 1280 px · [local preview](http://127.0.0.1:4731/member/documents?as=member)

## Follow one group

- [Read group progress and identify members who need follow-up](assets/tour-coordinator.png) — coordinator · AR · 1320 px · [local preview](http://127.0.0.1:4731/coordinator?as=coordinator)

## View studio activity

- [See studio activity and jump to outstanding work](assets/tour-admin.png) — admin · AR · 1400 px · [local preview](http://127.0.0.1:4731/admin?as=admin)
- [Filter the roster and locate member files](assets/tour-admin-members.png) — admin · AR · 1400 px · [local preview](http://127.0.0.1:4731/admin/members?as=admin)
- [Inspect tasks across the workspace](assets/tour-admin-tasks.png) — admin · AR · 1400 px · [local preview](http://127.0.0.1:4731/admin/tasks?as=admin)
- [Compare participation and activity across groups](assets/tour-admin-analytics.png) — admin · AR · 1400 px · [local preview](http://127.0.0.1:4731/admin/analytics?as=admin)
- [Review points and achievement settings](assets/tour-admin-gamification.png) — admin · AR · 1400 px · [local preview](http://127.0.0.1:4731/admin/gamification?as=admin)
- [Inspect commitments and spending](assets/tour-admin-costs.png) — admin · AR · 1400 px · [local preview](http://127.0.0.1:4731/admin/costs?as=admin)
- [Review workspace settings](assets/tour-admin-settings.png) — admin · AR · 1400 px · [local preview](http://127.0.0.1:4731/admin/settings?as=admin)
- [Find role controls and invitation options](assets/tour-admin-users.png) — admin · AR · 1400 px · [local preview](http://127.0.0.1:4731/admin/users?as=admin)

## Import a roster

- [Choose a spreadsheet or add a member](assets/tour-admin-import.png) — admin · AR · 1400 px · [local preview](http://127.0.0.1:4731/admin/import?as=admin)
- [Open the import dialog, before selecting a file](assets/tour-import.png) — admin · AR · 1260 px · [local preview](http://127.0.0.1:4731/admin/import?as=admin)

## Mobile sign-in

- [Open ordinary sign-in from a production build](assets/production-login.png) — signed out · AR · 390 px · built app `/login`
- [Compare sign-in with a sample SSO provider on a phone](assets/login-sso-mobile.png) — signed out · AR · 390 px · [local preview](http://127.0.0.1:4731/login?as=none)
- [See the configured sign-in button on desktop](assets/login-sso.png) — signed out · AR · 1440 px · [local preview](http://127.0.0.1:4731/login?as=none)

## Sign-in configurations

These extra views use the **built app**, not the sample identity. Open `/login` after each separate build. Compare [the configuration recipes](AUTHENTICATION.md#compare-sign-in-modes) with the `configuration` field in [screenshots.json](screenshots.json). Provider buttons were rendered locally; no identity provider was contacted.

- [Microsoft Entra ID next to email sign-in](assets/sso-mixed-ar-390.png) · AR · 390 px
- [Studio SAML as the only sign-in button](assets/sso-only-ar-390.png) · AR · 390 px
- [Microsoft Entra ID next to email sign-in · narrow layout](assets/sso-mixed-ar-360.png) · AR · 360 px
- [Studio SAML as the only sign-in button · narrow layout](assets/sso-only-ar-360.png) · AR · 360 px
