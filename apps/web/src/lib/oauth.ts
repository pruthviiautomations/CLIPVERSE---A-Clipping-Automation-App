import { Capacitor } from '@capacitor/core';
import { Browser } from '@capacitor/browser';
import { App as CapacitorApp } from '@capacitor/app';
import { supabase } from './supabase';
import { describeAuthError } from './authErrors';

export type SocialProvider = 'google' | 'github';

/**
 * Custom scheme the Android shell registers for the OAuth return trip.
 * It must also be listed in Supabase → Authentication → URL Configuration.
 */
export const NATIVE_AUTH_URL = 'clipverse://auth-callback';

export function isNativeShell(): boolean {
  return Capacitor.isNativePlatform();
}

/**
 * Starts an OAuth flow.
 *
 * Web: a normal full-page redirect; supabase-js picks the code up on return.
 * Android: Chrome Custom Tabs, because Google refuses OAuth inside an embedded
 * WebView. The app is reopened through the `clipverse://` deep link.
 */
export async function startOAuth(provider: SocialProvider): Promise<{ error: string | null }> {
  if (isNativeShell()) {
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: NATIVE_AUTH_URL,
        skipBrowserRedirect: true,
      },
    });

    if (error) return { error: describeAuthError(error.message, provider) };
    if (!data?.url) return { error: 'Could not start sign-in. Try again.' };

    try {
      await Browser.open({ url: data.url, presentationStyle: 'popover' });
    } catch {
      return { error: 'Could not open the browser. Install a browser and try again.' };
    }
    return { error: null };
  }

  const { error } = await supabase.auth.signInWithOAuth({
    provider,
    options: { redirectTo: window.location.origin },
  });
  return { error: error ? describeAuthError(error.message, provider) : null };
}

/**
 * Native only: exchanges the one-time code delivered by the deep link.
 * Returns a disposer so the listener lives exactly as long as the app.
 */
export async function installNativeAuthListener(
  onError?: (message: string) => void
): Promise<() => void> {
  if (!isNativeShell()) return () => {};

  let disposed = false;

  const handleUrl = async (url: string) => {
    if (disposed || !url.startsWith('clipverse://')) return;
    try {
      await Browser.close();
    } catch {
      /* the browser may already be closed */
    }
    const { error } = await supabase.auth.exchangeCodeForSession(url);
    if (error && !disposed) onError?.(describeAuthError(error.message, 'google')); // provider unknown at callback time
  };

  const listener = await CapacitorApp.addListener('appUrlOpen', ({ url }) => {
    void handleUrl(url);
  });

  // The link may have cold-started the app before the listener existed.
  try {
    const launch = await CapacitorApp.getLaunchUrl();
    if (launch?.url) void handleUrl(launch.url);
  } catch {
    /* no launch URL */
  }

  return () => {
    disposed = true;
    void listener.remove();
  };
}
