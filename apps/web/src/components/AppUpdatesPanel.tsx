import React from 'react';
import { Capacitor } from '@capacitor/core';
import { AlertCircle, CheckCircle, Download, RefreshCw } from 'lucide-react';
import { Section, Toggle } from './ui';
import { useUpdates } from '../contexts/UpdateContext';
import { formatRelativeTime, shortCommit } from '../lib/updates/core';
import { openExternal } from '../lib/external';

const PLATFORM_LABEL: Record<string, string> = {
  android: 'Android (Capacitor)',
  ios: 'iOS (Capacitor)',
  web: 'Web browser',
};

export function AppUpdatesPanel() {
  const {
    status,
    release,
    error,
    current,
    lastChecked,
    autoCheck,
    setAutoCheck,
    checkNow,
  } = useUpdates();

  const isChecking = status === 'checking';
  const downloadUrl = release?.downloadUrl ?? release?.releaseUrl ?? null;
  const buildLabel = current.number ? `build ${current.number}` : 'local build';
  const platform = Capacitor.getPlatform();

  return (
    <Section title="App updates">
      <div className="card p-4">
        <div className="flex items-center justify-between gap-3 py-1">
          <div>
            <p className="text-text-primary text-sm font-medium">Installed version</p>
            <p className="text-text-muted text-xs mt-0.5">
              {PLATFORM_LABEL[platform] ?? platform}
            </p>
          </div>
          <span className="text-text-primary text-sm font-mono text-right">
            v{current.version}
            <span className="text-text-muted"> · {buildLabel}</span>
            {current.commit && (
              <span className="block text-text-muted text-[11px]">
                {shortCommit(current.commit)}
              </span>
            )}
          </span>
        </div>

        <div className="flex items-center justify-between gap-3 py-3 mt-1 border-t border-border-default">
          <div>
            <p className="text-text-primary text-sm font-medium">Check automatically</p>
            <p className="text-text-muted text-xs mt-0.5">
              Checks shortly after launch, then every 6 hours.
            </p>
          </div>
          <Toggle
            checked={autoCheck}
            onChange={setAutoCheck}
            label="Check for updates automatically"
          />
        </div>

        <div className="pt-3 border-t border-border-default">
          <button
            type="button"
            onClick={() => void checkNow()}
            disabled={isChecking}
            className="btn-secondary w-full py-3 text-sm disabled:opacity-60"
          >
            <RefreshCw size={16} className={isChecking ? 'animate-spin' : undefined} />
            {isChecking ? 'Checking for updates…' : 'Check for updates'}
          </button>

          <p className="text-text-muted text-xs mt-2 text-center">
            Last checked: {formatRelativeTime(lastChecked)}
          </p>

          {status === 'available' && release && (
            <div className="mt-3 p-3 rounded-xl bg-brand-accent/10 border border-brand-accent/35">
              <p className="text-brand-accent text-sm font-semibold flex items-center gap-2">
                <Download size={15} />
                Update available{release.commit ? ` · ${shortCommit(release.commit)}` : ''}
              </p>
              {release.notes && (
                <p className="text-text-secondary text-xs leading-relaxed mt-2 whitespace-pre-line">
                  {release.notes}
                </p>
              )}
              {downloadUrl && (
                <button
                  type="button"
                  onClick={() => void openExternal(downloadUrl)}
                  className="btn-primary w-full py-2.5 text-sm mt-3"
                >
                  <Download size={16} />
                  Download update
                </button>
              )}
              {release.releaseUrl && (
                <button
                  type="button"
                  onClick={() => void openExternal(release.releaseUrl)}
                  className="text-text-muted hover:text-text-primary text-xs underline underline-offset-2 mt-2 mx-auto block"
                >
                  What changed
                </button>
              )}
            </div>
          )}

          {status === 'current' && (
            <p className="mt-3 flex items-center justify-center gap-2 text-status-success text-xs">
              <CheckCircle size={14} />
              You are on the latest build.
            </p>
          )}

          {status === 'error' && error && (
            <p className="mt-3 flex items-start justify-center gap-2 text-status-error text-xs leading-relaxed">
              <AlertCircle size={14} className="shrink-0 mt-0.5" />
              {error}
            </p>
          )}

          <p className="text-text-muted text-[11px] leading-relaxed mt-3">
            Updates arrive as a new APK. Your account, clips and settings stay in your Supabase
            project, so installing one does not sign you out.
          </p>
        </div>
      </div>
    </Section>
  );
}
