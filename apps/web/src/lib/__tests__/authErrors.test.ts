import { describe, expect, it } from 'vitest';
import { describeAuthError, providerLabel } from '../authErrors';

describe('describeAuthError', () => {
  it('explains a provider that is not enabled', () => {
    const message = describeAuthError('Unsupported provider: provider is not enabled', 'google');
    expect(message).toContain('Google sign-in is not enabled');
    expect(message).toContain('Authentication → Providers');

    expect(describeAuthError('provider is not enabled', 'github')).toContain('GitHub sign-in');
  });

  it('explains disabled guest sign-in', () => {
    const message = describeAuthError('Anonymous sign-ins are disabled', 'guest');
    expect(message).toContain('Guest sign-in is disabled');
    expect(message).toContain('anonymous');
  });

  it('explains redirect URL problems', () => {
    const message = describeAuthError('redirect_uri is not allowed', 'google');
    expect(message).toContain('URL Configuration');
  });

  it('maps common email errors', () => {
    expect(describeAuthError('Email not confirmed', 'email')).toContain('Confirm your email');
    expect(describeAuthError('Invalid login credentials', 'email')).toContain('incorrect');
    expect(describeAuthError('User already registered', 'email')).toContain('already exists');
    expect(describeAuthError('Too many requests', 'email')).toContain('Wait a minute');
  });

  it('passes unknown messages through and never returns empty text', () => {
    expect(describeAuthError('Something odd happened')).toBe('Something odd happened');
    expect(describeAuthError(undefined)).toMatch(/try again/i);
  });
});

describe('providerLabel', () => {
  it('labels every supported identity', () => {
    expect(providerLabel('google')).toBe('Google');
    expect(providerLabel('github')).toBe('GitHub');
    expect(providerLabel('email')).toBe('Email & password');
    expect(providerLabel('anonymous')).toBe('Guest');
    expect(providerLabel(null)).toBe('Unknown');
  });
});
