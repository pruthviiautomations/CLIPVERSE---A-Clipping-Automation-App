export type AuthMethod = 'google' | 'github' | 'guest' | 'email';

export function providerLabel(provider?: string | null): string {
  switch ((provider || '').toLowerCase()) {
    case 'google':
      return 'Google';
    case 'github':
      return 'GitHub';
    case 'anonymous':
      return 'Guest';
    case 'email':
    case 'email_password':
      return 'Email & password';
    default:
      return provider ? provider : 'Unknown';
  }
}

function methodLabel(method?: AuthMethod): string {
  if (method === 'guest') return 'Guest';
  if (method === 'google') return 'Google';
  if (method === 'github') return 'GitHub';
  return 'This';
}

/**
 * Turns Supabase's terse auth errors into something a user can act on.
 *
 * The most common failure is a provider that is not enabled in the project's
 * dashboard yet; the raw message ("Unsupported provider: provider is not
 * enabled") does not tell anyone what to do.
 */
export function describeAuthError(message?: string | null, method?: AuthMethod): string {
  const raw = (message || '').trim();
  if (!raw) return 'Something went wrong. Please try again.';

  const lower = raw.toLowerCase();

  // Provider not enabled / unsupported provider
  if (lower.includes('provider is not enabled') || lower.includes('unsupported provider')) {
    const providerName = methodLabel(method);
    return `${providerName} sign-in is not enabled for this Supabase project. Enable ${providerName} under Authentication → Providers and add the OAuth callback URL: https://<your-project-ref>.supabase.co/auth/v1/callback`;
  }

  // Guest / anonymous sign-in disabled
  if (lower.includes('anonymous') && (lower.includes('disabled') || lower.includes('not enabled'))) {
    return 'Guest sign-in is disabled for this Supabase project. Enable anonymous sign-ins under Authentication → Sign In / Providers.';
  }

  // OAuth callback failed
  if (lower.includes('oauth callback failed') || lower.includes('callback failed')) {
    return 'OAuth callback failed. This usually means the provider is not configured correctly. Check Authentication → Providers in your Supabase dashboard and ensure the redirect URL is allowed.';
  }

  // Redirect not allowed / invalid redirect URI
  if (
    lower.includes('redirect') &&
    (lower.includes('not allowed') || lower.includes('invalid') || lower.includes('mismatch'))
  ) {
    return 'This app URL is not allowed to receive sign-in redirects. Add it under Authentication → URL Configuration in the Supabase dashboard. Required: clipverse://auth-callback, http://localhost:3000 (dev), and your production domain.';
  }

  // Email not confirmed
  if (lower.includes('email not confirmed')) {
    return 'Confirm your email address first, then sign in.';
  }

  // Invalid login credentials
  if (lower.includes('invalid login credentials')) {
    return 'Email or password is incorrect.';
  }

  // Already registered
  if (lower.includes('already registered') || lower.includes('user already exists')) {
    return 'An account with this email already exists. Sign in instead.';
  }

  // Rate limit - general
  if (lower.includes('rate limit') || lower.includes('too many requests')) {
    return 'Too many attempts. Wait a minute and try again.';
  }

  // Auth email rate limit (our custom guard)
  if (lower.includes('daily authentication email limit') || lower.includes('email limit reached')) {
    return 'You have reached the daily authentication email limit. Try again tomorrow.';
  }

  // Network errors
  if (lower.includes('network') || lower.includes('fetch') || lower.includes('connection')) {
    return 'Could not reach the server. Check your connection and try again.';
  }

  return raw;
}