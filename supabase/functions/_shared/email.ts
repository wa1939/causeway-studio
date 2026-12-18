/* ---------------------------------------------------------------------------
 * Outbound sender — single source of truth for every function that sends email
 * (send-invite, reset-password, status-change-notification, task-status-notification).
 *
 * EMAIL_FROM is REQUIRED. There is deliberately no fallback address: an
 * unverified default either bounces or is rejected by the mail provider, and a
 * misconfigured deployment should fail loudly (503) before any side effect —
 * never silently "send" from somewhere it shouldn't.
 *
 * Accepted shape:  `Display Name <local@domain.tld>`   or   `local@domain.tld`
 * The address may not contain whitespace; the domain needs at least one dot and a
 * 2+ letter TLD. Display names may be quoted. Nothing from the value is ever
 * echoed in error output.
 *
 * Configure:  npx supabase secrets set EMAIL_FROM="Causeway <noreply@your-domain.com>"
 * Docs:       docs/CONFIGURATION.md#email-sender
 * ------------------------------------------------------------------------- */

export interface EnvReader {
  get(name: string): string | undefined;
}

export type EmailFromErrorCode = 'email_not_configured' | 'email_from_invalid';

export type EmailFromResult =
  | { ok: true; from: string }
  | { ok: false; code: EmailFromErrorCode; error: string };

const LOCAL_PART = /^[^\s@<>,"']+$/;
const DOMAIN_LABEL = /^[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?$/;
const TLD = /^[A-Za-z]{2,}$/;

function invalid(reason: string): EmailFromResult {
  return {
    ok: false,
    code: 'email_from_invalid',
    error:
      `EMAIL_FROM is set but is not a valid sender (${reason}). ` +
      'Expected "Display Name <local@domain.tld>" or "local@domain.tld" with no whitespace in the address. ' +
      'See docs/CONFIGURATION.md#email-sender.',
  };
}

export function resolveEmailFrom(env: EnvReader): EmailFromResult {
  const raw = env.get('EMAIL_FROM')?.trim();
  if (!raw || raw.length === 0) {
    return {
      ok: false,
      code: 'email_not_configured',
      error:
        'EMAIL_FROM is not configured, so this deployment cannot send email. ' +
        'The operator must set a verified sender, e.g. "Causeway <noreply@your-domain.com>". ' +
        'See docs/CONFIGURATION.md#email-sender.',
    };
  }

  // Optional display name (optionally quoted), then <address>
  let name = '';
  let addr = raw;
  const m = /^(?:"([^"<]*)"|([^"<]*))?\s*<([^<>]+)>\s*$/.exec(raw);
  if (m) {
    name = (m[1] ?? m[2] ?? '').trim();
    addr = m[3].trim();
  }

  if (/\s/.test(addr)) return invalid('whitespace in address');
  if (addr.split('@').length !== 2) return invalid('expected exactly one @');

  const [local, domain] = addr.split('@');
  if (!local || !LOCAL_PART.test(local)) return invalid('bad local part');

  const labels = domain.split('.');
  if (labels.length < 2) return invalid('domain needs at least one dot');
  if (!labels.every((l) => DOMAIN_LABEL.test(l))) return invalid('bad domain label');
  if (!TLD.test(labels[labels.length - 1])) return invalid('TLD must be 2+ letters');

  return { ok: true, from: name ? `${name} <${addr}>` : addr };
}

/** JSON body for the 503 a function returns when the sender is missing or invalid. */
export function emailFromErrorResponse(result: Extract<EmailFromResult, { ok: false }>) {
  return { error: result.error, code: result.code, doc: 'docs/CONFIGURATION.md#email-sender' };
}
