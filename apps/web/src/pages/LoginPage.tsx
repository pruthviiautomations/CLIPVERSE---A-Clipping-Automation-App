import React, { useState } from 'react';
import { Eye, EyeOff, Scissors, AlertCircle, CheckCircle, MailCheck } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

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

  return (
    <div className="min-h-full flex flex-col items-center justify-center bg-bg-primary p-6 safe-top safe-bottom">
      {/* Logo */}
      <div className="mb-8 text-center">
        <div className="w-20 h-20 rounded-3xl bg-gradient-brand flex items-center justify-center mx-auto mb-4 shadow-glow">
          <Scissors size={36} className="text-white" />
        </div>
        <h1 className="text-3xl font-bold text-text-primary tracking-wide">CLIPVERSE</h1>
        <p className="text-text-secondary mt-1 text-sm">AI-Powered Autonomous Clipping Platform</p>
      </div>

      <div className="w-full max-w-sm">
        <div className="card-elevated p-6">
          {/* Tabs */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-bg-primary rounded-xl border border-border-default mb-5">
            <button
              type="button"
              onClick={() => switchMode('signin')}
              className={`py-2 rounded-lg text-sm font-semibold transition-colors ${
                mode === 'signin' ? 'bg-brand-purple text-white' : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => switchMode('signup')}
              className={`py-2 rounded-lg text-sm font-semibold transition-colors ${
                mode === 'signup' ? 'bg-brand-purple text-white' : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              Create Account
            </button>
          </div>

          <h2 className="text-lg font-bold text-text-primary mb-1">
            {mode === 'signin' ? 'Welcome back' : 'Create your account'}
          </h2>
          <p className="text-text-secondary text-sm mb-5">
            {mode === 'signin'
              ? 'Sign in to your CLIPVERSE account'
              : 'Free Creator account — no invite needed'}
          </p>

          {error && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-status-error/10 border border-status-error/20 mb-4">
              <AlertCircle size={16} className="text-status-error shrink-0 mt-0.5" />
              <p className="text-status-error text-sm">{error}</p>
            </div>
          )}

          {notice && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-status-success/10 border border-status-success/20 mb-4">
              <CheckCircle size={16} className="text-status-success shrink-0 mt-0.5" />
              <p className="text-status-success text-sm">{notice}</p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <div>
                <label className="block text-text-secondary text-xs font-medium mb-1.5 uppercase tracking-wider">Name</label>
                <input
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
              <label className="block text-text-secondary text-xs font-medium mb-1.5 uppercase tracking-wider">Email</label>
              <input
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
              <label className="block text-text-secondary text-xs font-medium mb-1.5 uppercase tracking-wider">Password</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="input-field pr-12"
                  autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-text-muted hover:text-text-secondary"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {mode === 'signup' && (
                <p className="text-text-disabled text-[11px] mt-1.5">Minimum 8 characters.</p>
              )}
            </div>

            <button type="submit" disabled={isLoading} className="btn-primary w-full mt-2">
              {isLoading ? (
                <span className="flex items-center gap-2">
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  {mode === 'signin' ? 'Signing in...' : 'Creating account...'}
                </span>
              ) : (mode === 'signin' ? 'Sign In' : 'Create Account')}
            </button>
          </form>
        </div>

        <div className="mt-5 p-4 rounded-xl bg-bg-card border border-border-default">
          <p className="text-text-muted text-xs text-center leading-relaxed flex items-start justify-center gap-2">
            <MailCheck size={14} className="shrink-0 mt-0.5" />
            <span>
              New accounts are Creators. Platform management and usage reporting stay with the Super Admin.
              <br />
              Forgot your password? Ask your Super Admin to reset it from the Supabase dashboard.
            </span>
          </p>
        </div>
      </div>

      <p className="text-text-disabled text-xs mt-8">CLIPVERSE v0.1.0 · Autonomous Clipping Platform</p>
    </div>
  );
}
