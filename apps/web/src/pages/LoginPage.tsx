import React, { useState } from 'react';
import { Eye, EyeOff, AlertCircle, CheckCircle, ArrowRight } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { Logo } from '../components/brand/Logo';

type Mode = 'signin' | 'signup';

export function LoginPage() {
  const [mode, setMode] = useState<Mode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const { signIn, signUp } = useAuth();

  function switchMode(next: Mode) {
    setMode(next);
    setError(null);
    setNotice(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);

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
      const { error, needsEmailConfirmation } = await signUp(email, password, displayName || undefined);
      if (error) {
        setError(error);
      } else if (needsEmailConfirmation) {
        setNotice('Account created. Check your email to confirm the address, then sign in.');
        setMode('signin');
      }
    } else {
      const { error } = await signIn(email, password);
      if (error) setError(error);
    }

    setIsLoading(false);
  }

  const isSignIn = mode === 'signin';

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
        <p className="text-text-secondary text-[15px] leading-relaxed mt-2 mb-8">
          {isSignIn
            ? 'Your autonomous clipping workspace.'
            : 'Free Creator account — start clipping in minutes.'}
        </p>

        {error && (
          <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-status-error/10 border border-status-error/25 mb-5">
            <AlertCircle size={17} className="text-status-error shrink-0 mt-0.5" />
            <p className="text-status-error text-sm leading-relaxed">{error}</p>
          </div>
        )}

        {notice && (
          <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-status-success/10 border border-status-success/25 mb-5">
            <CheckCircle size={17} className="text-status-success shrink-0 mt-0.5" />
            <p className="text-status-success text-sm leading-relaxed">{notice}</p>
          </div>
        )}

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
            disabled={isLoading}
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

        <p className="text-text-disabled text-xs text-center leading-relaxed mt-8">
          Forgot your password? Ask an admin to send a reset link from the Supabase dashboard.
          <br />
          Accounts are free. Anyone can join, and an existing admin can promote you later.
        </p>
      </div>
    </div>
  );
}
