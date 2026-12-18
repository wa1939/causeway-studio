/**
 * Brand + deployment configuration
 * ----------------------------------------------------------------------------
 * Everything that identifies *your* deployment lives here or in `.env`.
 * Nothing in the app hard-codes a product name, company, logo or email domain —
 * change these values and the whole UI, email templates and import/export files
 * follow. Full reference: docs/CONFIGURATION.md
 */

export interface EmailDomain {
  /** Value stored/compared — the part after "@" */
  value: string;
  /** Human label shown in filters */
  label: string;
}

export interface BrandConfig {
  /** Product name (Latin script works inside RTL text) */
  name: string;
  /** Short Arabic tagline shown under the logo in member-facing layouts */
  tagline: { ar: string; en: string };
  /** Default `dir` for the document. The app is Arabic-first, RTL. */
  direction: 'rtl' | 'ltr';
  /** Sender for outgoing email (Resend). Must be a verified domain. */
  email: { fromName: string; fromAddress: string; supportAddress: string };
  /**
   * Email domains that make up your organisation. Drives the "entity" filters on
   * the Members and Profiling screens without hard-coding any company.
   */
  emailDomains: EmailDomain[];
  /**
   * Single Sign-On. Mirrors VITE_SSO_* env vars. `provider` is a Supabase Auth
   * provider id — one of:
   *   google | azure (Microsoft Entra ID) | keycloak | github | gitlab
   * custom:<name>     any registered Custom OAuth/OIDC provider (e.g. custom:okta)
   * saml               SAML 2.0 (needs VITE_SSO_DOMAIN; Supabase paid plan)
   *   saml              SAML 2.0 connection(s) — uses `domain` below
   * Setup guides: docs/AUTHENTICATION.md
   */
  sso: {
    provider: string | undefined;
    label: string;
    /** IdP domain. Required for `saml`; optional login hint for others. */
    domain?: string;
    /** Extra OAuth scopes (space-separated). Keycloak 22+ needs "openid". */
    scopes?: string;
    /** Hide the email/password form entirely and offer SSO only */
    only: boolean;
  };
  /** External links shown in the admin sidebar (label + URL). Empty = none. */
  externalLinks: { href: string; label: string }[];
  footer: { copyright: string };
}

const env = import.meta.env;

const ssoProvider = (env.VITE_SSO_PROVIDER as string | undefined)?.trim();
const ssoScopes = (env.VITE_SSO_SCOPES as string | undefined)?.trim();

export const brand: BrandConfig = {
  name: 'Causeway',
  tagline: { ar: 'استوديو المشاريع', en: 'Project studio' },
  direction: 'rtl',
  email: {
    fromName: 'Causeway',
    fromAddress: 'noreply@your-domain.com',
    supportAddress: 'support@your-domain.com',
  },
  emailDomains: [{ value: 'company.com', label: 'Company' }],
  sso: {
    provider: ssoProvider || undefined,
    label: (env.VITE_SSO_LABEL as string | undefined)?.trim() || 'تسجيل الدخول الموحد',
    domain: (env.VITE_SSO_DOMAIN as string | undefined)?.trim() || undefined,
    scopes: ssoScopes || undefined,
    only: env.VITE_SSO_ONLY === 'true',
  },
  externalLinks: [],
  footer: { copyright: `© ${new Date().getFullYear()} Causeway` },
};

export default brand;
