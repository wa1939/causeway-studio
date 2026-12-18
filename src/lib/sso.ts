/**
 * Single Sign-On helpers — pure, testable (see scripts/test-sso.mjs).
 *
 * Contract verified against @supabase/auth-js 2.120.0 (bundled with supabase-js):
 *   signInWithOAuth({ provider, options: { redirectTo?, scopes?, queryParams? } })
 *   signInWithSSO({ domain | providerId, options: { redirectTo?, captchaToken?, skipBrowserRedirect? } })
 *
 * The TypeScript `Provider` union lists first-party providers only; Supabase Auth
 * additionally accepts `okta`, `custom` (legacy) and `custom:<id>` (joined OIDC
 * providers) as provider ids on the server — there is no built-in `okta` id and no bare `custom` id. We pass the string through and warn
 * (never block) when it doesn't look like a known id, so a typo fails visibly in the
 * browser console instead of silently at the identity provider.
 */
import type { Provider } from '@supabase/supabase-js';
import type { BrandConfig } from '@/config/brand';

/** First-party provider ids from auth-js' `Provider` union (2.120.0). */
export const FIRST_PARTY_PROVIDERS = [
  'apple', 'azure', 'bitbucket', 'discord', 'facebook', 'figma', 'github', 'gitlab',
  'google', 'kakao', 'keycloak', 'linkedin', 'linkedin_oidc', 'notion', 'slack', 'slack_oidc', 'spotify', 'twitch',
] as const;

/** SAML is addressed through a different call (`signInWithSSO`). Okta and any other OIDC provider are dashboard *Custom* providers addressed as `custom:<id>` (free plan: up to three custom providers). */
export const EXTRA_PROVIDERS = ['saml'] as const;

export type SsoMode = 'off' | 'oauth' | 'saml';

export interface SsoClient {
  auth: {
    signInWithOAuth: (args: { provider: Provider; options?: Record<string, unknown> }) => Promise<{ error: { message: string } | null }>;
    signInWithSSO: (args: { domain?: string; providerId?: string; options?: Record<string, unknown> }) => Promise<{ error: { message: string } | null }>;
  };
}

export function getSsoMode(sso: BrandConfig['sso']): SsoMode {
  if (!sso.provider) return 'off';
  return sso.provider === 'saml' ? 'saml' : 'oauth';
}

/** What the login screen should render. SSO-only requires a provider — otherwise fall back to passwords. */
export function getLoginModes(sso: BrandConfig['sso']): { showSsoButton: boolean; showPasswordForm: boolean } {
  const mode = getSsoMode(sso);
  return {
    showSsoButton: mode !== 'off',
    showPasswordForm: mode === 'off' || !sso.only,
  };
}

/** Returns a console warning for an id that doesn't look like a known provider, else null. */
export function validateSsoProvider(provider: string): string | null {
  const p = provider.trim();
  if ((FIRST_PARTY_PROVIDERS as readonly string[]).includes(p) || (EXTRA_PROVIDERS as readonly string[]).includes(p) || /^custom:[a-z0-9_-]+$/i.test(p)) {
    return null;
  }
  return (
    `VITE_SSO_PROVIDER="${p}" is not a known Supabase provider id ` +
    `(${[...FIRST_PARTY_PROVIDERS, ...EXTRA_PROVIDERS, 'custom:<id>'].join(', ')}). ` +
    'The request will still be sent — if it fails at the identity provider, check the spelling.'
  );
}

/** Where the identity provider must send the user back: the login page performs role-based routing. */
export function ssoRedirectTarget(origin: string): string {
  return `${origin.replace(/\/+$/, '')}/login`;
}

/**
 * Start the sign-in flow. Resolves `{ error: null }` after handing control to the provider
 * (the browser is redirected by supabase-js), or `{ error }` when nothing was attempted.
 */
export async function signInWithSso(
  client: SsoClient,
  sso: BrandConfig['sso'],
  origin: string,
  providerOverride?: string,
): Promise<{ error: Error | null }> {
  const provider = (providerOverride ?? sso.provider)?.trim();
  if (!provider) {
    return { error: new Error('SSO is not configured. Set VITE_SSO_PROVIDER in .env — see docs/AUTHENTICATION.md.') };
  }

  const warning = validateSsoProvider(provider);
  if (warning) console.warn('[causeway:sso]', warning);

  const redirectTo = ssoRedirectTarget(origin);

  if (provider === 'saml') {
    if (!sso.domain) {
      return { error: new Error('VITE_SSO_DOMAIN is required when VITE_SSO_PROVIDER=saml — it selects the SAML connection for the user\'s organisation.') };
    }
    const { error } = await client.auth.signInWithSSO({ domain: sso.domain, options: { redirectTo } });
    return { error: error ? new Error(error.message) : null };
  }

  const { error } = await client.auth.signInWithOAuth({
    provider: provider as Provider,
    options: {
      redirectTo,
      ...(sso.scopes ? { scopes: sso.scopes } : {}),
      // `hd` is honoured by Google as a domain hint; other providers ignore it.
      ...(sso.domain ? { queryParams: { hd: sso.domain } } : {}),
    },
  });
  return { error: error ? new Error(error.message) : null };
}
