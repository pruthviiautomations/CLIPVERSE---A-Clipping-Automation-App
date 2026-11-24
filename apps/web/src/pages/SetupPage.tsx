import React, { useState } from 'react';
import { Scissors, AlertCircle, ExternalLink, CheckCircle, Database } from 'lucide-react';

export function SetupPage() {
  const [supabaseUrl, setSupabaseUrl] = useState('');
  const [supabaseKey, setSupabaseKey] = useState('');
  const [isSaved, setIsSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!supabaseUrl.startsWith('https://') || !supabaseKey) {
      setError('Please enter a valid Supabase URL (starting with https://) and anon key.');
      return;
    }

    // Store in localStorage for use by Vite env override pattern
    // In production builds these come from GitHub Secrets → build env
    localStorage.setItem('cv_supabase_url', supabaseUrl.trim());
    localStorage.setItem('cv_supabase_key', supabaseKey.trim());
    setIsSaved(true);
    setTimeout(() => window.location.reload(), 1500);
  }

  return (
    <div className="min-h-full flex flex-col items-center justify-center bg-bg-primary p-6 safe-top safe-bottom">
      <div className="mb-8 text-center">
        <div className="w-20 h-20 rounded-3xl bg-gradient-brand flex items-center justify-center mx-auto mb-4 shadow-glow">
          <Scissors size={36} className="text-white" />
        </div>
        <h1 className="text-3xl font-bold text-text-primary tracking-wide">CLIPVERSE</h1>
        <p className="text-text-secondary mt-1 text-sm">Initial Setup — Connect Your Backend</p>
      </div>

      <div className="w-full max-w-sm">
        <div className="card-elevated p-6 mb-4">
          <div className="flex items-center gap-2 mb-4">
            <Database size={18} className="text-brand-purple-light" />
            <h2 className="text-base font-bold text-text-primary">Supabase Connection</h2>
          </div>

          <div className="p-3 bg-status-info/10 border border-status-info/20 rounded-xl mb-5">
            <p className="text-status-info text-xs leading-relaxed">
              You need a Supabase project to use CLIPVERSE.
              Create a free project at <span className="font-semibold">supabase.com</span>,
              then paste your project URL and anon key below.
            </p>
          </div>

          {error && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-status-error/10 border border-status-error/20 mb-4">
              <AlertCircle size={16} className="text-status-error shrink-0 mt-0.5" />
              <p className="text-status-error text-sm">{error}</p>
            </div>
          )}

          {isSaved && (
            <div className="flex items-center gap-2 p-3 rounded-xl bg-status-success/10 border border-status-success/20 mb-4">
              <CheckCircle size={16} className="text-status-success" />
              <p className="text-status-success text-sm">Saved! Reloading app...</p>
            </div>
          )}

          <form onSubmit={handleSave} className="space-y-4">
            <div>
              <label className="block text-text-secondary text-xs font-medium mb-1.5 uppercase tracking-wider">
                Supabase Project URL
              </label>
              <input
                type="url"
                value={supabaseUrl}
                onChange={e => setSupabaseUrl(e.target.value)}
                placeholder="https://xxxx.supabase.co"
                className="input-field font-mono text-sm"
              />
              <p className="text-text-muted text-xs mt-1">Found in: Supabase → Project Settings → API</p>
            </div>
            <div>
              <label className="block text-text-secondary text-xs font-medium mb-1.5 uppercase tracking-wider">
                Anon / Public Key
              </label>
              <input
                type="password"
                value={supabaseKey}
                onChange={e => setSupabaseKey(e.target.value)}
                placeholder="eyJ..."
                className="input-field font-mono text-sm"
              />
              <p className="text-text-muted text-xs mt-1">The safe, public anon key — not the service role key</p>
            </div>
            <button type="submit" className="btn-primary w-full mt-2">
              Connect & Continue
            </button>
          </form>
        </div>

        <a
          href="https://supabase.com/dashboard"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl border border-border-default text-text-secondary text-sm hover:bg-bg-hover transition-colors"
        >
          <ExternalLink size={15} />
          Open Supabase Dashboard
        </a>
      </div>
    </div>
  );
}
