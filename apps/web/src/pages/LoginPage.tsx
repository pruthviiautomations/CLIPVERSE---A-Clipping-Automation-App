import React, { useState } from 'react';
import { Eye, EyeOff, Scissors, AlertCircle, ExternalLink } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

export function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { signIn } = useAuth();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email || !password) { setError('Please enter your email and password.'); return; }
    setIsLoading(true);
    setError(null);
    const { error } = await signIn(email, password);
    if (error) setError(error);
    setIsLoading(false);
  }

  return (
    <div className="min-h-full flex flex-col items-center justify-center bg-bg-primary p-6 safe-top safe-bottom">
      {/* Logo */}
      <div className="mb-10 text-center">
        <div className="w-20 h-20 rounded-3xl bg-gradient-brand flex items-center justify-center mx-auto mb-4 shadow-glow">
          <Scissors size={36} className="text-white" />
        </div>
        <h1 className="text-3xl font-bold text-text-primary tracking-wide">CLIPVERSE</h1>
        <p className="text-text-secondary mt-1 text-sm">AI-Powered Autonomous Clipping Platform</p>
      </div>

      {/* Form */}
      <div className="w-full max-w-sm">
        <div className="card-elevated p-6">
          <h2 className="text-lg font-bold text-text-primary mb-1">Welcome back</h2>
          <p className="text-text-secondary text-sm mb-6">Sign in to your CLIPVERSE account</p>

          {error && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-status-error/10 border border-status-error/20 mb-4">
              <AlertCircle size={16} className="text-status-error shrink-0 mt-0.5" />
              <p className="text-status-error text-sm">{error}</p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-text-secondary text-xs font-medium mb-1.5 uppercase tracking-wider">Email</label>
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="admin@clipverse.app"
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
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-text-muted hover:text-text-secondary"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
            <button
              type="submit"
              disabled={isLoading}
              className="btn-primary w-full mt-2"
            >
              {isLoading ? (
                <span className="flex items-center gap-2">
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Signing in...
                </span>
              ) : 'Sign In'}
            </button>
          </form>
        </div>

        {/* Note */}
        <div className="mt-5 p-4 rounded-xl bg-bg-card border border-border-default">
          <p className="text-text-muted text-xs text-center leading-relaxed">
            CLIPVERSE uses invite-only access.
            <br />
            Contact your Super Admin to get access.
          </p>
        </div>
      </div>

      <p className="text-text-disabled text-xs mt-8">CLIPVERSE v0.1.0 · Autonomous Clipping Platform</p>
    </div>
  );
}
