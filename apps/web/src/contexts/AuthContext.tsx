import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { Session, User } from '@supabase/supabase-js';
import { supabase, getSupabaseConfig, Database } from '../lib/supabase';
import { describeAuthError } from '../lib/authErrors';
import {
  installNativeAuthListener,
  isNativeShell,
  NATIVE_AUTH_URL,
  startOAuth,
  type SocialProvider,
} from '../lib/oauth';
import { saveConnectionForAccount, type ConnectionSaveResult } from '../lib/accountConnection';

type Profile = Database['public']['Tables']['profiles']['Row'];

interface AuthContextType {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  isLoading: boolean;
  isConfigured: boolean;
  /** True when the account exists but an Admin revoked access. */
  isRevoked: boolean;
  /** `google`, `github`, `email`, `anonymous` — the identity provider in use. */
  authProvider: string | null;
  /** True for an anonymous (guest) account, which cannot be recovered after sign-out. */
  isGuest: boolean;
  /** Error raised by an OAuth return trip, shown on the login screen. */
  authError: string | null;
  /** Where the workspace connection was persisted for this account. */
  connectionSync: ConnectionSaveResult | 'saving' | 'idle';
  clearAuthError: () => void;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signUp: (
    email: string,
    password: string,
    displayName?: string
  ) => Promise<{ error: string | null; needsEmailConfirmation: boolean }>;
  signInWithProvider: (provider: SocialProvider) => Promise<{ error: string | null }>;
  continueAsGuest: () => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

function isAnonymousUser(user: User | null): boolean {
  if (!user) return false;
  const candidate = user as User & { is_anonymous?: boolean };
  return candidate.is_anonymous === true || user.app_metadata?.provider === 'anonymous';
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [connectionSync, setConnectionSync] = useState<ConnectionSaveResult | 'saving' | 'idle'>('idle');

  const { isConfigured } = getSupabaseConfig();

  async function fetchProfile(userId: string) {
    try {
      const { data } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();
      if (data) setProfile(data as Profile);
    } catch {
      // Missing optional table or failed settings query must not crash the app.
    }
  }

  async function refreshProfile() {
    if (user) await fetchProfile(user.id);
  }

  useEffect(() => {
    if (!isConfigured) {
      setIsLoading(false);
      return;
    }

    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) fetchProfile(session.user.id);
      setIsLoading(false);
    }).catch(() => {
      setIsLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        fetchProfile(session.user.id);
      } else {
        setProfile(null);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  // Native OAuth: the browser hands control back through `clipverse://auth-callback`.
  useEffect(() => {
    if (!isNativeShell()) return;
    let dispose: (() => void) | undefined;
    let active = true;

    installNativeAuthListener(message => {
      if (active) setAuthError(describeAuthError(message));
    })
      .then(fn => {
        if (active) dispose = fn;
        else fn();
      })
      .catch(() => {
        /* listener unavailable — the email/guest paths still work */
      });

    return () => {
      active = false;
      dispose?.();
    };
  }, []);

  // Access can be revoked at any time by an Admin, so re-check the profile
  // whenever the app comes back to the foreground instead of trusting a stale
  // cached role/status.
  useEffect(() => {
    if (!isConfigured || !user) return;

    function handleVisibility() {
      if (document.visibilityState === 'visible') {
        fetchProfile(user!.id);
      }
    }

    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [isConfigured, user?.id]);

  // Keep the workspace connection attached to the signed-in account so a second
  // device can show which project this account belongs to.
  useEffect(() => {
    if (!isConfigured || !user) {
      setConnectionSync('idle');
      return;
    }
    let active = true;
    setConnectionSync('saving');
    saveConnectionForAccount(user.id).then(result => {
      if (active) setConnectionSync(result);
    }).catch(() => {
      // Connection sync failure must not crash the app.
    });
    return () => {
      active = false;
    };
  }, [isConfigured, user?.id]);

  async function signIn(email: string, password: string) {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error: error ? describeAuthError(error.message, 'email') : null };
  }

  async function signUp(email: string, password: string, displayName?: string) {
    const redirectTo = isNativeShell() ? NATIVE_AUTH_URL : window.location.origin;
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: displayName ? { display_name: displayName } : undefined,
        emailRedirectTo: redirectTo,
      },
    });

    if (error) {
      return { error: describeAuthError(error.message, 'email'), needsEmailConfirmation: false };
    }
    return { error: null, needsEmailConfirmation: !data.session };
  }

  async function signInWithProvider(provider: SocialProvider) {
    const { error } = await startOAuth(provider);
    return { error: error ? describeAuthError(error, provider) : null };
  }

  async function continueAsGuest() {
    const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
    const { error } = await supabase.auth.signInAnonymously({
      options: { data: { display_name: `Guest ${suffix}` } },
    });
    return { error: error ? describeAuthError(error.message, 'guest') : null };
  }

  async function signOut() {
    await supabase.auth.signOut();
    setProfile(null);
  }

  const isRevoked = Boolean(profile && profile.is_active === false);
  const authProvider = (user?.app_metadata?.provider as string | undefined) ?? null;
  const isGuest = isAnonymousUser(user);

  return (
    <AuthContext.Provider value={{
      session, user, profile, isLoading, isConfigured, isRevoked,
      authProvider, isGuest, authError, connectionSync,
      clearAuthError: () => setAuthError(null),
      signIn, signUp, signInWithProvider, continueAsGuest, signOut, refreshProfile
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
