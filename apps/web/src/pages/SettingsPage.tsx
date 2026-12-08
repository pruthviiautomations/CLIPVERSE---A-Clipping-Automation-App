import React, { useEffect, useState } from 'react';
import { CheckCircle, Link2, ChevronRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { PageHeader, Section, Toggle } from '../components/ui';
import { AccountPanel } from '../components/AccountPanel';
import { AppUpdatesPanel } from '../components/AppUpdatesPanel';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';

interface UserSettingsState {
  push_enabled: boolean;
  notify_clip_generated: boolean;
  notify_clip_published: boolean;
  notify_viral_alerts: boolean;
  notify_failures: boolean;
  notify_daily_summary: boolean;
  auto_publish: boolean;
  quality_threshold: number;
}

const DEFAULT_SETTINGS: UserSettingsState = {
  push_enabled: true,
  notify_clip_generated: true,
  notify_clip_published: true,
  notify_viral_alerts: true,
  notify_failures: true,
  notify_daily_summary: false,
  auto_publish: false,
  quality_threshold: 7.0,
};

export function SettingsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [settings, setSettings] = useState<UserSettingsState>(DEFAULT_SETTINGS);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (!user) return;
    supabase
      .from('user_settings')
      .select('*')
      .eq('user_id', user.id)
      .single()
      .then(({ data }) => {
        if (data) {
          setSettings({
            push_enabled: Boolean(data.push_enabled),
            notify_clip_generated: Boolean(data.notify_clip_generated),
            notify_clip_published: Boolean(data.notify_clip_published),
            notify_viral_alerts: Boolean(data.notify_viral_alerts),
            notify_failures: Boolean(data.notify_failures),
            notify_daily_summary: Boolean(data.notify_daily_summary),
            auto_publish: Boolean(data.auto_publish),
            quality_threshold: Number(data.quality_threshold ?? 7.0),
          });
        }
      });
  }, [user]);

  async function updateSetting<K extends keyof UserSettingsState>(key: K, value: UserSettingsState[K]) {
    const next = { ...settings, [key]: value };
    setSettings(next);
    if (!user) return;
    await supabase.from('user_settings').upsert(
      { user_id: user.id, ...next, updated_at: new Date().toISOString() },
      { onConflict: 'user_id' }
    );
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1800);
  }

  function ToggleRow({
    label,
    description,
    value,
    onChange,
  }: {
    label: string;
    description?: string;
    value: boolean;
    onChange: (v: boolean) => void;
  }) {
    return (
      <div className="flex items-center justify-between py-3 border-b border-border-default last:border-0">
        <div className="min-w-0">
          <p className="text-text-primary text-sm font-medium">{label}</p>
          {description && <p className="text-text-muted text-xs mt-0.5">{description}</p>}
        </div>
        <Toggle checked={value} onChange={onChange} label={label} />
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto">
      <PageHeader
        title="Settings"
        subtitle="Account, notifications and app updates"
        action={savedNotice ? (
          <span className="flex items-center gap-1.5 text-xs text-status-success font-medium">
            <CheckCircle size={14} /> Saved
          </span>
        ) : undefined}
      />

      <AccountPanel />

      {/* Quick Link to Connections */}
      <Section title="API & Backend">
        <button
          type="button"
          onClick={() => navigate('/connections')}
          className="card p-4 w-full flex items-center justify-between hover:border-brand-accent/40 transition-colors text-left"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-brand-accent/10 flex items-center justify-center">
              <Link2 size={18} className="text-brand-accent-soft" />
            </div>
            <div>
              <p className="text-text-primary text-sm font-semibold">API & Database Connection Manager</p>
              <p className="text-text-muted text-xs">Manage Supabase, OpenAI, Engine & Social API keys</p>
            </div>
          </div>
          <ChevronRight size={18} className="text-text-muted" />
        </button>
      </Section>

      {/* Notifications */}
      <Section title="Notifications">
        <div className="card px-4">
          <ToggleRow label="Push Notifications" description="Android push alerts for clips and publishing" value={settings.push_enabled} onChange={v => updateSetting('push_enabled', v)} />
          <ToggleRow label="Clip Generated" description="Alert when a new clip is ready" value={settings.notify_clip_generated} onChange={v => updateSetting('notify_clip_generated', v)} />
          <ToggleRow label="Clip Published" description="Alert when a clip is successfully published" value={settings.notify_clip_published} onChange={v => updateSetting('notify_clip_published', v)} />
          <ToggleRow label="Viral Alerts" description="Notify when a clip hits milestone views" value={settings.notify_viral_alerts} onChange={v => updateSetting('notify_viral_alerts', v)} />
          <ToggleRow label="Failure Alerts" description="Alert on processing or publishing errors" value={settings.notify_failures} onChange={v => updateSetting('notify_failures', v)} />
          <ToggleRow label="Daily Summary" description="Daily digest of automation activity" value={settings.notify_daily_summary} onChange={v => updateSetting('notify_daily_summary', v)} />
        </div>
      </Section>

      {/* Automation */}
      <Section title="Automation">
        <div className="card px-4">
          <ToggleRow label="Auto-Publish" description="Automatically publish clips without manual review" value={settings.auto_publish} onChange={v => updateSetting('auto_publish', v)} />
          <div className="py-3 border-b border-border-default last:border-0">
            <div className="flex items-center justify-between mb-2">
              <div>
                <p className="text-text-primary text-sm font-medium">Quality Threshold</p>
                <p className="text-text-muted text-xs">Minimum hook score to auto-publish ({settings.quality_threshold.toFixed(1)}+)</p>
              </div>
              <span className="text-brand-accent-soft font-bold">{settings.quality_threshold.toFixed(1)}</span>
            </div>
            <input type="range" min={5.0} max={10.0} step={0.5} value={settings.quality_threshold}
              aria-label="Quality threshold"
              onChange={e => updateSetting('quality_threshold', parseFloat(e.target.value))}
              className="w-full accent-brand-accent" />
          </div>
        </div>
      </Section>

      <AppUpdatesPanel />
    </div>
  );
}
