import React, { useEffect, useState } from 'react';
import { User, CheckCircle, Link2, ChevronRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { PageHeader, Section, Badge } from '../components/ui';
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
  const { profile, user } = useAuth();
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

  function ToggleRow({ label, description, value, onChange }: { label: string; description?: string; value: boolean; onChange: (v: boolean) => void }) {
    return (
      <div className="flex items-center justify-between py-3 border-b border-border-default last:border-0">
        <div>
          <p className="text-text-primary text-sm font-medium">{label}</p>
          {description && <p className="text-text-muted text-xs mt-0.5">{description}</p>}
        </div>
        <button
          type="button"
          onClick={() => onChange(!value)}
          className={`w-11 h-6 rounded-full transition-colors shrink-0 ml-4 ${value ? 'bg-brand-purple' : 'bg-bg-hover'}`}
        >
          <div className={`w-5 h-5 rounded-full bg-white shadow transition-transform mx-0.5 ${value ? 'translate-x-5' : 'translate-x-0'}`} />
        </button>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto">
      <PageHeader
        title="Settings"
        subtitle="Configure your CLIPVERSE experience"
        action={savedNotice ? (
          <span className="flex items-center gap-1.5 text-xs text-status-success font-medium">
            <CheckCircle size={14} /> Saved
          </span>
        ) : undefined}
      />

      {/* Profile */}
      <Section title="Profile">
        <div className="card p-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-brand-purple/10 flex items-center justify-center">
              <User size={22} className="text-brand-purple-light" />
            </div>
            <div>
              <p className="text-text-primary font-semibold">{profile?.display_name || 'User'}</p>
              <p className="text-text-muted text-sm">{profile?.email}</p>
              <div className="mt-1">
                <Badge variant={profile?.role === 'super_admin' ? 'info' : 'default'}>
                  {profile?.role === 'super_admin' ? 'Super Admin' : 'Creator'}
                </Badge>
              </div>
            </div>
          </div>
        </div>
      </Section>

      {/* Quick Link to Connections */}
      <Section title="API & Backend">
        <button
          type="button"
          onClick={() => navigate('/connections')}
          className="card p-4 w-full flex items-center justify-between hover:border-brand-purple/40 transition-colors text-left"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-brand-purple/10 flex items-center justify-center">
              <Link2 size={18} className="text-brand-purple-light" />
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
              <span className="text-brand-purple-light font-bold">{settings.quality_threshold.toFixed(1)}</span>
            </div>
            <input type="range" min={5.0} max={10.0} step={0.5} value={settings.quality_threshold}
              onChange={e => updateSetting('quality_threshold', parseFloat(e.target.value))}
              className="w-full accent-brand-purple" />
          </div>
        </div>
      </Section>

      {/* App Info */}
      <Section title="App Info">
        <div className="card p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-text-secondary text-sm">Version</span>
            <span className="text-text-primary text-sm font-mono">0.1.0</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-text-secondary text-sm">Platform</span>
            <span className="text-text-primary text-sm">Android (Capacitor)</span>
          </div>
        </div>
      </Section>
    </div>
  );
}
