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

  if (lower.includes('provider is not enabled') || lower.includes('unsupported provider')) {
    return `${methodLabel(method)} sign-in is not enabled for this Supabase project yet. Enable it under Authentication → Providers.`;
  }

  if (lower.includes('anonymous') && (lower.includes('disabled') || lower.includes('not enabled'))) {
    return 'Guest sign-in is disabled for this project. Enable anonymous sign-ins under Authentication → Sign In / Providers.';
  }

  if (
    lower.includes('redirect') &&
    (lower.includes('not allowed') || lower.includes('invalid') || lower.includes('mismatch'))
  ) {
    return 'This app URL is not allowed to receive sign-in redirects. Add it under Authentication → URL Configuration in the Supabase dashboard.';
  }

  if (lower.includes('email not confirmed')) {
    return 'Confirm your email address first, then sign in.';
  }

  if (lower.includes('invalid login credentials')) {
    return 'Email or password is incorrect.';
  }

  if (lower.includes('already registered') || lower.includes('user already exists')) {
    return 'An account with this email already exists. Sign in instead.';
  }

  if (lower.includes('rate limit') || lower.includes('too many requests')) {
    return 'Too many attempts. Wait a minute and try again.';
  }

  if (lower.includes('network') || lower.includes('fetch')) {
    return 'Could not reach the server. Check your connection and try again.';
  }

  return raw;
}
