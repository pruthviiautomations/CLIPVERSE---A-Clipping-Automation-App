import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, AlertCircle, CheckCircle, ArrowRight, Github, UserRound, X, Mail, Lock, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { Logo } from '../components/brand/Logo';
import { supabase, getSupabaseConfig } from '../lib/supabase';
import { NATIVE_AUTH_URL } from '../lib/oauth';

type Mode = 'signin' | 'signup' | 'forgot-password' | 'reset-password';
type PendingProvider = 'google' | 'github' | 'guest' | null;

const SWITCH_ACCOUNT_KEY = 'cv_switch_account';

/** Official four-colour Google mark, inline so no extra request is needed. */
function GoogleMark({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47a5.54 5.54 0 0 1-2.4 3.63v3h3.88c2.27-2.09 3.54-5.17 3.54-8.87Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.94-2.9l-3.88-3c-1.08.72-2.45 1.16-4.06 1.16-3.13 0-5.78-2.11-6.73-4.96H1.24v3.09A11.99 11.99 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.3a7.2 7.2 0 0 1 0-4.6V6.61H1.24a12 12 0 0 0 0 10.78l4.03-3.09Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.44-3.44A11.6 11.6 0 0 0 12 0 11.99 11.99 0 0 0 1.24 6.61l4.03 3.09C6.22 6.86 8.87 4.75 12 4.75Z"
      />
    </svg>
  );
}

export function LoginPage() {
  const [mode, setMode] = useState<Mode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [pending, setPending] = useState<PendingProvider>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [resetToken, setResetToken] = useState<string | null>(null);
  const [resendEmail, setResendEmail] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resending, setResending] = useState(false);
  const {
    signIn,
    signUp,
    signInWithProvider,
    continueAsGuest,
    authError,
    clearAuthError,
  } = useAuth();

  useEffect(() => {
    if (localStorage.getItem(SWITCH_ACCOUNT_KEY)) {
      localStorage.removeItem(SWITCH_ACCOUNT_KEY);
      setNotice('You are signed out. Choose an account to continue.');
    }
  }, []);

  const combinedError = error || (authError ?? null);
  const isBusy = isLoading || pending !== null;
  const isForgotPassword = mode === 'forgot-password';
  const isResetPassword = mode === 'reset-password';

  function switchMode(next: Mode) {
    setMode(next);
    setError(null);
    setNotice(null);
  }

  function clearErrors() {
    setError(null);
    setNotice(null);
    if (authError) clearAuthError();
  }

  function isValidEmail(value: string): boolean {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  }

  /** Call the auth-email-guard Edge Function to check/increment the rate limit. */
  async function checkEmailRateLimit(email: string, emailType: string): Promise<{ allowed: boolean; remaining: number; retryAfterSeconds: number; error?: string }> {
    const config = getSupabaseConfig();
    if (!config.isConfigured) {
      return { allowed: true, remaining: 10, retryAfterSeconds: 0 }; // skip guard if not configured
    }

    try {
      const response = await fetch(`${config.url}/functions/v1/auth-email-guard`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${config.anonKey}`,
        },
        body: JSON.stringify({ email, email_type: emailType }),
      });

      const data = await response.json();

      if (response.status === 429) {
        return {
          allowed: false,
          remaining: data.remaining ?? 0,
          retryAfterSeconds: data.retry_after_seconds ?? 0,
          error: data.error ?? 'You have reached the daily authentication email limit. Try again tomorrow.',
        };
      }

      if (!response.ok) {
        return {
          allowed: false,
          remaining: 0,
          retryAfterSeconds: 0,
          error: data.error ?? 'Could not process request.',
        };
      }

      return {
        allowed: data.allowed ?? true,
        remaining: data.remaining ?? 10,
        retryAfterSeconds: data.retry_after_seconds ?? 0,
      };
    } catch {
      // If the Edge Function is unreachable, fail open but log safely
      return { allowed: true, remaining: 10, retryAfterSeconds: 0 };
    }
  }

  async function handleForgotPassword() {
    clearErrors();

    if (!email) {
      setError('Please enter your email address.');
      return;
    }
    if (!isValidEmail(email)) {
      setError('Please enter a valid email address.');
      return;
    }

    // Check auth email rate limit before sending
    const rateLimit = await checkEmailRateLimit(email, 'password_reset');
    if (!rateLimit.allowed) {
      setError(rateLimit.error ?? 'You have reached the daily authentication email limit. Try again tomorrow.');
      return;
    }

    setIsLoading(true);
    try {
      const isNative = typeof window !== 'undefined' && !!(window as any).Capacitor;
      const redirectTo = isNative ? NATIVE_AUTH_URL : window.location.origin;
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo,
      });
      if (error) {
        setError(error.message);
      } else {
        setNotice('If an account exists for that email, a password reset link has been sent.');
        setMode('signin');
      }
    } catch {
      setError('Could not send reset link. Try again later.');
    } finally {
      setIsLoading(false);
    }
  }

  async function handleResendConfirmation() {
    clearErrors();

    if (!resendEmail) {
      setError('Please enter your email address.');
      return;
    }
    if (!isValidEmail(resendEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    // Check auth email rate limit before sending
    const rateLimit = await checkEmailRateLimit(resendEmail, 'email_confirmation_resend');
    if (!rateLimit.allowed) {
      setError(rateLimit.error ?? 'You have reached the daily authentication email limit. Try again tomorrow.');
      return;
    }

    setResending(true);
    try {
      const isNative = typeof window !== 'undefined' && !!(window as any).Capacitor;
      const redirectTo = isNative ? NATIVE_AUTH_URL : window.location.origin;
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: resendEmail,
        options: { emailRedirectTo: redirectTo },
      });
      if (error) {
        if (error.message.includes('already confirmed') || error.message.includes('already verified')) {
          setNotice('This email may already be confirmed. Try signing in instead.');
        } else {
          setError(error.message);
        }
      } else {
        setNotice('Confirmation email resent. Check your inbox.');
        setResendCooldown(60);
        const interval = setInterval(() => {
          setResendCooldown((c) => {
            if (c <= 0) {
              clearInterval(interval);
              return 0;
            }
            return c - 1;
          });
        }, 1000);
      }
    } catch {
      setError('Could not resend confirmation. Try again later.');
    } finally {
      setResending(false);
    }
  }

  async function handleResetPassword() {
    clearErrors();

    if (!password) {
      setError('Please enter a new password.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setIsLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) {
        if (error.message.includes('invalid link') || error.message.includes('expired')) {
          setError('This reset link is expired or invalid. Request a new one.');
        } else {
          setError(error.message);
        }
      } else {
        setNotice('Password reset successfully. You can now sign in.');
        setMode('signin');
      }
    } catch {
      setError('Could not reset password. Try again later.');
    } finally {
      setIsLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    clearErrors();

    if (!email || !password) {
      setError('Please enter your email and password.');
      return;
    }
    if (mode === 'signup' && password.length < 8) {
      setError('Choose a password with at least 8 characters.');
      return;
    }

    setIsLoading(true);

    if (mode === 'signup') {
      const { error: signUpError, needsEmailConfirmation } = await signUp(
        email,
        password,
        displayName || undefined
      );
      if (signUpError) {
        setError(signUpError);
      } else if (needsEmailConfirmation) {
        setResendEmail(email);
        setNotice('Account created. Check your email to confirm your address.');
      }
    } else {
      const { error: signInError } = await signIn(email, password);
      if (signInError) setError(signInError);
    }

    setIsLoading(false);
  }

  async function handleProvider(provider: 'google' | 'github') {
    clearErrors();
    setPending(provider);
    const { error: providerError } = await signInWithProvider(provider);
    if (providerError) {
      setError(providerError);
      setPending(null);
    }
    // On success the web build navigates away and Android leaves the app for
    // the browser, so the button stays in its busy state on purpose.
  }

  async function handleGuest() {
    clearErrors();
    setPending('guest');
    const { error: guestError } = await continueAsGuest();
    if (guestError) {
      setError(guestError);
      setPending(null);
    }
  }

  const isSignIn = mode === 'signin';

  // Render forgot password / reset password modes instead of the main form.
  if (isForgotPassword) {
    return (
      <ForgotPasswordForm
        email={email}
        setEmail={setEmail}
        isLoading={isLoading}
        onSubmit={handleForgotPassword}
        onBack={() => setMode('signin')}
        error={error}
        notice={notice}
        clearErrors={clearErrors}
      />
    );
  }

  if (isResetPassword) {
    return (
      <ResetPasswordForm
        password={password}
        setPassword={setPassword}
        confirmPassword={confirmPassword}
        setConfirmPassword={setConfirmPassword}
        isLoading={isLoading}
        onSubmit={handleResetPassword}
        onBack={() => setMode('signin')}
        error={error}
        notice={notice}
        clearErrors={clearErrors}
      />
    );
  }

  return (
    <div className="relative min-h-full bg-bg-primary overflow-y-auto">
      {/* Ambient light from the design: lime top-left, cool blue right. */}
      <div className="pointer-events-none absolute inset-0 bg-glow-lime" aria-hidden="true" />
      <div className="pointer-events-none absolute inset-0 bg-glow-blue" aria-hidden="true" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-bg-primary" aria-hidden="true" />

      <div className="relative z-10 w-full max-w-md mx-auto px-6 pt-[calc(3rem+env(safe-area-inset-top,0px))] pb-[calc(2.5rem+env(safe-area-inset-bottom,0px))]">
        <Logo size="lg" />

        <h1 className="display-text text-[2.75rem] text-text-primary mt-10">
          {isSignIn ? 'Sign in' : 'Create account'}
        </h1>
        <p className="text-text-secondary text-[15px] leading-relaxed mt-2 mb-7">
          {isSignIn
            ? 'Your autonomous clipping workspace.'
            : 'Free Creator account — start clipping in minutes.'}
        </p>

        {combinedError && (
          <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-status-error/10 border border-status-error/25 mb-5">
            <AlertCircle size={17} className="text-status-error shrink-0 mt-0.5" />
            <p className="text-status-error text-sm leading-relaxed flex-1">{combinedError}</p>
            <button
              type="button"
              onClick={clearErrors}
              className="text-status-error/80 hover:text-status-error p-1 -m-1"
              aria-label="Dismiss error"
            >
              <X size={15} />
            </button>
          </div>
        )}

        {notice && (
          <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-status-success/10 border border-status-success/25 mb-5">
            <CheckCircle size={17} className="text-status-success shrink-0 mt-0.5" />
            <p className="text-status-success text-sm leading-relaxed">{notice}</p>
          </div>
        )}

        {/* Three account options: Google, GitHub, guest. */}
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => handleProvider('google')}
            disabled={isBusy}
            className="w-full flex items-center justify-center gap-3 py-3.5 px-5 rounded-pill border border-border-strong bg-bg-card hover:bg-bg-hover text-text-primary font-medium transition-colors disabled:opacity-60"
          >
            {pending === 'google' ? (
              <span className="w-[18px] h-[18px] border-2 border-brand-accent/25 border-t-brand-accent rounded-full animate-spin" />
            ) : (
              <GoogleMark />
            )}
            <span>Continue with Google</span>
          </button>

          <button
            type="button"
            onClick={() => handleProvider('github')}
            disabled={isBusy}
            className="w-full flex items-center justify-center gap-3 py-3.5 px-5 rounded-pill border border-border-strong bg-bg-card hover:bg-bg-hover text-text-primary font-medium transition-colors disabled:opacity-60"
          >
            {pending === 'github' ? (
              <span className="w-[18px] h-[18px] border-2 border-brand-accent/25 border-t-brand-accent rounded-full animate-spin" />
            ) : (
              <Github size={18} />
            )}
            <span>Continue with GitHub</span>
          </button>

          <button
            type="button"
            onClick={handleGuest}
            disabled={isBusy}
            className="w-full flex items-center justify-center gap-3 py-3 px-5 rounded-pill border border-border-default bg-transparent hover:bg-bg-hover text-text-secondary hover:text-text-primary font-medium transition-colors disabled:opacity-60"
          >
            {pending === 'guest' ? (
              <span className="w-4 h-4 border-2 border-brand-accent/25 border-t-brand-accent rounded-full animate-spin" />
            ) : (
              <UserRound size={18} />
            )}
            <span>Continue as guest</span>
          </button>
        </div>

        <p className="text-text-muted text-[11px] leading-relaxed text-center mt-2.5">
          Guest accounts stay on this device and cannot be recovered after sign-out.
        </p>

        <div className="flex items-center gap-3 my-6" aria-hidden="true">
          <span className="h-px flex-1 bg-border-default" />
          <span className="text-text-muted text-xs">or use email</span>
          <span className="h-px flex-1 bg-border-default" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {!isSignIn && (
            <div>
              <label
                htmlFor="name"
                className="block text-text-primary text-sm font-semibold mb-2"
              >
                Name
              </label>
              <input
                id="name"
                type="text"
                value={displayName}
                onChange={e => setDisplayName(e.target.value)}
                placeholder="Your name"
                className="input-field"
                autoComplete="name"
                autoCapitalize="words"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="email"
              className="block text-text-primary text-sm font-semibold mb-2"
            >
              Email
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="input-field"
              autoComplete="email"
              autoCapitalize="none"
            />
          </div>

          <div>
            <label
              htmlFor="password"
              className="block text-text-primary text-sm font-semibold mb-2"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="••••••••"
                className="input-field pr-14"
                autoComplete={isSignIn ? 'current-password' : 'new-password'}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-4 top-1/2 -translate-y-1/2 p-1 text-text-muted hover:text-text-primary"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            {!isSignIn && (
              <p className="text-text-muted text-xs mt-2 ml-1">At least 8 characters.</p>
            )}
          </div>

          <button
            type="submit"
            disabled={isBusy}
            className="btn-primary w-full text-base py-4 mt-2 disabled:opacity-60"
          >
            {isLoading ? (
              <span className="flex items-center gap-2">
                <span className="w-4 h-4 border-2 border-black/25 border-t-black rounded-full animate-spin" />
                {isSignIn ? 'Signing in…' : 'Creating account…'}
              </span>
            ) : (
              <>
                {isSignIn ? 'Sign in' : 'Create account'}
                <ArrowRight size={18} strokeWidth={2.5} />
              </>
            )}
          </button>
        </form>

        <div className="mt-6 text-center">
          <button
            type="button"
            onClick={() => switchMode(isSignIn ? 'signup' : 'signin')}
            className="text-text-secondary hover:text-text-primary text-sm transition-colors"
          >
            {isSignIn ? (
              <>New to CLIPVERSE? <span className="text-brand-accent font-semibold">Create an account</span></>
            ) : (
              <>Already have an account? <span className="text-brand-accent font-semibold">Sign in</span></>
            )}
          </button>
        </div>

        <div className="mt-6 text-center">
          <button
            type="button"
            onClick={() => {
              setMode('forgot-password');
              setError(null);
              setNotice(null);
            }}
            className="text-brand-accent hover:underline text-sm font-medium transition-colors"
          >
            Forgot password?
          </button>

          {resendEmail && (
            <div className="mt-4">
              <button
                type="button"
                disabled={resending || resendCooldown > 0}
                onClick={handleResendConfirmation}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-border-default bg-bg-card hover:bg-bg-hover text-text-secondary disabled:opacity-50 text-sm font-medium transition-colors"
              >
                {resending ? (
                  <span className="flex items-center gap-2">
                    <span className="w-3 h-3 border-2 border-brand-accent/25 border-t-brand-accent rounded-full animate-spin" />
                    Sending…
                  </span>
                ) : resendCooldown > 0 ? (
                  <>
                    Resend confirmation email ({resendCooldown}s)
                  </>
                ) : (
                  'Resend confirmation email'
                )}
              </button>
              <p className="text-text-muted text-xs mt-1 text-center">
                Use the same email address. Limit: 10 confirmation emails per day per recipient.
              </p>
            </div>
          )}

          <p className="text-text-muted text-xs mt-1">
            Accounts are free. Google, GitHub and guest sign-in work as soon as the
            providers are enabled in your Supabase project.
          </p>
        </div>
      </div>
    </div>
  );
}

/** Forgot password form: email input + send reset link. */
function ForgotPasswordForm({
  email,
  setEmail,
  isLoading,
  onSubmit,
  onBack,
  error,
  notice,
  clearErrors,
}: {
  email: string;
  setEmail: (v: string) => void;
  isLoading: boolean;
  onSubmit: () => void;
  onBack: () => void;
  error: string | null;
  notice: string | null;
  clearErrors: () => void;
}) {
  return (
    <div className="relative z-10 w-full max-w-md mx-auto px-6 pt-[calc(3rem+env(safe-area-inset-top,0px))] pb-[calc(2.5rem+env(safe-area-inset-bottom,0px))]">
      <Logo size="lg" />

      <h1 className="display-text text-[2.75rem] text-text-primary mt-10">
        Forgot password
      </h1>
      <p className="text-text-secondary text-[15px] leading-relaxed mt-2 mb-7">
        Enter your email and we’ll send a password reset link.
      </p>

      {error && (
        <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-status-error/10 border border-status-error/25 mb-5">
          <AlertCircle size={17} className="text-status-error shrink-0 mt-0.5" />
          <p className="text-status-error text-sm leading-relaxed flex-1">{error}</p>
          <button
            type="button"
            onClick={clearErrors}
            className="text-status-error/80 hover:text-status-error p-1 -m-1"
            aria-label="Dismiss error"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {notice && (
        <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-status-success/10 border border-status-success/25 mb-5">
          <CheckCircle size={17} className="text-status-success shrink-0 mt-0.5" />
          <p className="text-status-success text-sm leading-relaxed">{notice}</p>
        </div>
      )}

      <form onSubmit={(e) => { e.preventDefault(); onSubmit(); }} className="space-y-5">
        <div>
          <label htmlFor="reset-email" className="block text-text-primary text-sm font-semibold mb-2">
            Email
          </label>
          <input
            id="reset-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="input-field"
            autoComplete="email"
            autoCapitalize="none"
          />
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="btn-primary w-full text-base py-4 disabled:opacity-60"
        >
          {isLoading ? (
            <span className="flex items-center gap-2">
              <span className="w-4 h-4 border-2 border-black/25 border-t-black rounded-full animate-spin" />
              Sending…
            </span>
          ) : (
            <>
              Send reset link <ArrowRight size={18} strokeWidth={2.5} />
            </>
          )}
        </button>
      </form>

      <div className="mt-6 text-center">
        <button
          type="button"
          onClick={onBack}
          className="text-text-secondary hover:text-text-primary text-sm transition-colors"
        >
          <ArrowLeft size={14} /> Back to sign in
        </button>
      </div>
    </div>
  );
}

/** Reset password form: new password + confirm. */
function ResetPasswordForm({
  password,
  setPassword,
  confirmPassword,
  setConfirmPassword,
  isLoading,
  onSubmit,
  onBack,
  error,
  notice,
  clearErrors,
}: {
  password: string;
  setPassword: (v: string) => void;
  confirmPassword: string;
  setConfirmPassword: (v: string) => void;
  isLoading: boolean;
  onSubmit: () => void;
  onBack: () => void;
  error: string | null;
  notice: string | null;
  clearErrors: () => void;
}) {
  return (
    <div className="relative z-10 w-full max-w-md mx-auto px-6 pt-[calc(3rem+env(safe-area-inset-top,0px))] pb-[calc(2.5rem+env(safe-area-inset-bottom,0px))]">
      <Logo size="lg" />

      <h1 className="display-text text-[2.75rem] text-text-primary mt-10">
        Reset password
      </h1>
      <p className="text-text-secondary text-[15px] leading-relaxed mt-2 mb-7">
        Enter your new password below.
      </p>

      {error && (
        <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-status-error/10 border border-status-error/25 mb-5">
          <AlertCircle size={17} className="text-status-error shrink-0 mt-0.5" />
          <p className="text-status-error text-sm leading-relaxed flex-1">{error}</p>
          <button
            type="button"
            onClick={clearErrors}
            className="text-status-error/80 hover:text-status-error p-1 -m-1"
            aria-label="Dismiss error"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {notice && (
        <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-status-success/10 border border-status-success/25 mb-5">
          <CheckCircle size={17} className="text-status-success shrink-0 mt-0.5" />
          <p className="text-status-success text-sm leading-relaxed">{notice}</p>
        </div>
      )}

      <form onSubmit={(e) => { e.preventDefault(); onSubmit(); }} className="space-y-5">
        <div>
          <label htmlFor="reset-password" className="block text-text-primary text-sm font-semibold mb-2">
            New password
          </label>
          <input
            id="reset-password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            className="input-field pr-14"
            autoComplete="new-password"
          />
          <p className="text-text-muted text-xs mt-2 ml-1">At least 8 characters.</p>
        </div>

        <div>
          <label htmlFor="reset-confirm-password" className="block text-text-primary text-sm font-semibold mb-2">
            Confirm password
          </label>
          <input
            id="reset-confirm-password"
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="••••••••"
            className="input-field pr-14"
            autoComplete="new-password"
          />
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="btn-primary w-full text-base py-4 disabled:opacity-60"
        >
          {isLoading ? (
            <span className="flex items-center gap-2">
              <span className="w-4 h-4 border-2 border-black/25 border-t-black rounded-full animate-spin" />
              Resetting…
            </span>
          ) : (
            <>
              Reset password <CheckCircle2 size={18} strokeWidth={2.5} />
            </>
          )}
        </button>
      </form>

      <div className="mt-6 text-center">
        <button
          type="button"
          onClick={onBack}
          className="text-text-secondary hover:text-text-primary text-sm transition-colors"
        >
          <ArrowLeft size={14} /> Back to sign in
        </button>
      </div>
    </div>
  );
}
