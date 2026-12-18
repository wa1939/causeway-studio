# Security Policy

## Supported versions

| Version | Supported |
|---|---|
| `main` | ✅ |
| older commits | ❌ |

## Reporting a vulnerability

**Please do not open a public GitHub issue for security problems.**

Use GitHub's private vulnerability reporting on this repository (**Security → Report a vulnerability**). Please coordinate disclosure privately; this project does not offer a guaranteed response time.

Class of reports we care about most:

- Any path where a member can read another member's data, or any budget data or private notes reaching a member
- Privilege escalation between roles (member ↔ task_lead ↔ account task_lead ↔ admin)
- JWT verification bypass in an edge function
- Secrets or PII committed to the repository

## Model

- **Row-Level Security** is enforced on every table; the service-role key never ships to the browser.
- **Edge functions** — every mutating function verifies the caller's JWT (`auth.getUser` / `auth.getClaims`) and authorizes by role or record ownership before acting; `reset-password` is public by design and validated by a recovery token.
- **Upstream AI providers** — response bodies are never logged or returned to clients; only `{provider, status}` is surfaced.
- **PII** (Attachments, IDs) sits in a private storage bucket; access is via short-lived signed URLs.
- **Audit log** records admin imports, edits, exports and role changes.

Operators deploying Causeway are responsible for: rotating keys, restricting the Supabase dashboard, configuring email domain verification, and reviewing RLS policies if they change the schema.
