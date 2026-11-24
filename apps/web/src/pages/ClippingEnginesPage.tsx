import React, { useEffect, useState } from 'react';
import { Cpu, CheckCircle, AlertCircle, ExternalLink, ChevronDown, ChevronUp, Star, Shield } from 'lucide-react';
import { PageHeader, Badge } from '../components/ui';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';

interface EngineConfig {
  id: string;
  name: string;
  provider: string;
  description: string;
  apiStatus: 'available' | 'manual_only' | 'unverified';
  isPrimary: boolean;
  isFallback: boolean;
  isEnabled: boolean;
  jobsCompleted: number;
  failuresCount: number;
  quotaUsed: number;
  quotaLimit: number;
  estimatedCostUsd: number;
  docsUrl: string;
  features: string[];
  limitations?: string;
}

const DEFAULT_ENGINES: EngineConfig[] = [
  {
    id: 'clipverse_native',
    name: 'CLIPVERSE Native Engine (FFmpeg + GPT-4o + Whisper)',
    provider: 'Built-in Cloud Worker',
    description: 'Full automated clipping pipeline using FFmpeg, Whisper/Deepgram transcription, and GPT-4o hook scoring.',
    apiStatus: 'available',
    isPrimary: true,
    isFallback: false,
    isEnabled: true,
    jobsCompleted: 0,
    failuresCount: 0,
    quotaUsed: 0,
    quotaLimit: 1000,
    estimatedCostUsd: 0,
    docsUrl: 'https://platform.openai.com/docs',
    features: ['9:16 Smart Reframe', 'Karaoke Subtitles', 'Audio Normalization', 'Hook Scoring'],
  },
  {
    id: 'openshorts',
    name: 'OpenShorts',
    provider: 'OpenShorts',
    description: 'External short-form video clipping service adapter.',
    apiStatus: 'manual_only',
    isPrimary: false,
    isFallback: false,
    isEnabled: false,
    jobsCompleted: 0,
    failuresCount: 0,
    quotaUsed: 0,
    quotaLimit: 0,
    estimatedCostUsd: 0,
    docsUrl: 'https://openshorts.ai',
    features: ['External Highlight Detection'],
    limitations: 'No verified public automation API endpoint documented yet — marked manual/unavailable for automated runs until official API docs are confirmed.',
  },
  {
    id: 'clipsdk',
    name: 'ClipSDK',
    provider: 'ClipSDK',
    description: 'Developer SDK adapter for cloud video clipping.',
    apiStatus: 'unverified',
    isPrimary: false,
    isFallback: false,
    isEnabled: false,
    jobsCompleted: 0,
    failuresCount: 0,
    quotaUsed: 0,
    quotaLimit: 0,
    estimatedCostUsd: 0,
    docsUrl: 'https://clipsdk.com',
    features: ['SDK Clipping Adapter'],
    limitations: 'Awaiting verified API documentation and developer credentials before enabling automated jobs.',
  },
  {
    id: 'cutawan',
    name: 'Cutawan',
    provider: 'Cutawan',
    description: 'Future candidate clipping provider adapter.',
    apiStatus: 'unverified',
    isPrimary: false,
    isFallback: false,
    isEnabled: false,
    jobsCompleted: 0,
    failuresCount: 0,
    quotaUsed: 0,
    quotaLimit: 0,
    estimatedCostUsd: 0,
    docsUrl: 'https://github.com',
    features: ['Future Adapter Slot'],
    limitations: 'Marked unavailable for automated integration pending API verification.',
  },
  {
    id: 'supoclip',
    name: 'SupoClip',
    provider: 'SupoClip',
    description: 'Future candidate clipping provider adapter (pending exact product verification).',
    apiStatus: 'unverified',
    isPrimary: false,
    isFallback: false,
    isEnabled: false,
    jobsCompleted: 0,
    failuresCount: 0,
    quotaUsed: 0,
    quotaLimit: 0,
    estimatedCostUsd: 0,
    docsUrl: 'https://github.com',
    features: ['Future Adapter Slot'],
    limitations: 'Marked unavailable until exact product and official API endpoints are verified.',
  },
];

export function ClippingEnginesPage() {
  const { profile } = useAuth();
  const isAdmin = profile?.role === 'super_admin';
  const [expanded, setExpanded] = useState<string | null>(null);
  const [engines, setEngines] = useState<EngineConfig[]>(DEFAULT_ENGINES);

  useEffect(() => {
    supabase
      .from('clipping_engines')
      .select('*')
      .then(({ data }) => {
        if (!data || data.length === 0) return;
        setEngines(prev =>
          prev.map(eng => {
            const dbRow = data.find(r => r.id === eng.id);
            if (!dbRow) return eng;
            return {
              ...eng,
              isEnabled: Boolean(dbRow.is_enabled),
              isPrimary: Boolean(dbRow.is_primary),
              isFallback: Boolean(dbRow.is_fallback),
              jobsCompleted: Number(dbRow.jobs_completed || 0),
              failuresCount: Number(dbRow.failures_count || 0),
              quotaUsed: Number(dbRow.quota_used || 0),
              quotaLimit: Number(dbRow.quota_limit || eng.quotaLimit),
              estimatedCostUsd: Number(dbRow.estimated_cost_usd || 0),
            };
          })
        );
      });
  }, []);

  async function syncEngineRow(eng: EngineConfig) {
    if (!isAdmin) return;
    await supabase.from('clipping_engines').upsert({
      id: eng.id,
      name: eng.name,
      provider: eng.provider,
      api_status: eng.apiStatus,
      is_enabled: eng.isEnabled,
      is_primary: eng.isPrimary,
      is_fallback: eng.isFallback,
      updated_at: new Date().toISOString(),
    });
  }

  async function toggleEngine(id: string) {
    if (!isAdmin) return;
    const target = engines.find(e => e.id === id);
    if (!target) return;
    const updated = { ...target, isEnabled: !target.isEnabled };
    setEngines(prev => prev.map(e => (e.id === id ? updated : e)));
    await syncEngineRow(updated);
  }

  async function setPrimaryEngine(id: string) {
    if (!isAdmin) return;
    const next = engines.map(e => ({
      ...e,
      isPrimary: e.id === id,
      isFallback: e.id === id ? false : e.isFallback,
      isEnabled: e.id === id ? true : e.isEnabled,
    }));
    setEngines(next);
    await Promise.all(next.map(syncEngineRow));
  }

  async function setFallbackEngine(id: string) {
    if (!isAdmin) return;
    const next = engines.map(e => ({
      ...e,
      isFallback: e.id === id,
      isPrimary: e.id === id ? false : e.isPrimary,
    }));
    setEngines(next);
    await Promise.all(next.map(syncEngineRow));
  }

  function statusBadge(status: EngineConfig['apiStatus']) {
    if (status === 'available') return <Badge variant="success">API Ready</Badge>;
    if (status === 'manual_only') return <Badge variant="warning">Manual / No Auto API</Badge>;
    return <Badge variant="default">Unverified API</Badge>;
  }

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto">
      <PageHeader
        title="Clipping Engines"
        subtitle="Modular clipping engine adapters, quotas, and fallback routing"
      />

      <div className="p-3 rounded-xl bg-status-info/10 border border-status-info/20 mb-6">
        <p className="text-status-info text-xs leading-relaxed">
          <strong>Modular Adapter Contract:</strong> Disabling an engine preserves all historical clips and analytics. Only verified APIs can run automated cloud jobs. Configure keys in Connections.
        </p>
      </div>

      <div className="space-y-3">
        {engines.map(engine => (
          <div key={engine.id} className="card">
            <div
              className="p-4 cursor-pointer"
              onClick={() => setExpanded(expanded === engine.id ? null : engine.id)}
            >
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-bg-elevated flex items-center justify-center shrink-0">
                  <Cpu size={18} className="text-brand-purple-light" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <p className="text-text-primary font-semibold text-sm">{engine.name}</p>
                    {engine.isPrimary && <Badge variant="info">Primary</Badge>}
                    {engine.isFallback && <Badge variant="warning">Fallback</Badge>}
                    {statusBadge(engine.apiStatus)}
                  </div>
                  <p className="text-text-secondary text-xs leading-relaxed">{engine.description}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={!isAdmin || engine.apiStatus !== 'available'}
                    onClick={e => { e.stopPropagation(); toggleEngine(engine.id); }}
                    className={`w-10 h-5 rounded-full transition-colors ${engine.isEnabled ? 'bg-brand-purple' : 'bg-bg-hover'} ${(!isAdmin || engine.apiStatus !== 'available') ? 'opacity-50 cursor-not-allowed' : ''}`}
                  >
                    <div className={`w-4 h-4 rounded-full bg-white shadow transition-transform mx-0.5 ${engine.isEnabled ? 'translate-x-5' : 'translate-x-0'}`} />
                  </button>
                  {expanded === engine.id ? <ChevronUp size={16} className="text-text-muted" /> : <ChevronDown size={16} className="text-text-muted" />}
                </div>
              </div>
            </div>

            {expanded === engine.id && (
              <div className="px-4 pb-4 border-t border-border-default pt-3 space-y-3">
                {/* Usage & Cost Stats */}
                <div className="grid grid-cols-4 gap-2 text-center">
                  <div className="p-2 rounded-lg bg-bg-elevated">
                    <p className="text-text-muted text-[10px] uppercase">Jobs</p>
                    <p className="text-text-primary font-bold text-sm">{engine.jobsCompleted}</p>
                  </div>
                  <div className="p-2 rounded-lg bg-bg-elevated">
                    <p className="text-text-muted text-[10px] uppercase">Failures</p>
                    <p className="text-status-error font-bold text-sm">{engine.failuresCount}</p>
                  </div>
                  <div className="p-2 rounded-lg bg-bg-elevated">
                    <p className="text-text-muted text-[10px] uppercase">Quota</p>
                    <p className="text-text-primary font-bold text-sm">{engine.quotaUsed}/{engine.quotaLimit || '—'}</p>
                  </div>
                  <div className="p-2 rounded-lg bg-bg-elevated">
                    <p className="text-text-muted text-[10px] uppercase">Est. Cost</p>
                    <p className="text-text-primary font-bold text-sm">${engine.estimatedCostUsd.toFixed(2)}</p>
                  </div>
                </div>

                <div>
                  <p className="text-text-secondary text-xs font-semibold uppercase tracking-wider mb-2">Capabilities</p>
                  <div className="flex flex-wrap gap-2">
                    {engine.features.map(f => (
                      <span key={f} className="text-xs px-2 py-1 rounded-lg bg-bg-elevated text-text-secondary flex items-center gap-1">
                        <CheckCircle size={10} className="text-status-success" /> {f}
                      </span>
                    ))}
                  </div>
                </div>

                {engine.limitations && (
                  <div className="p-3 rounded-xl bg-status-warning/10 border border-status-warning/20">
                    <p className="text-status-warning text-xs flex items-start gap-1.5">
                      <AlertCircle size={12} className="mt-0.5 shrink-0" />
                      {engine.limitations}
                    </p>
                  </div>
                )}

                {isAdmin && engine.apiStatus === 'available' && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setPrimaryEngine(engine.id)}
                      disabled={engine.isPrimary}
                      className="btn-primary py-1.5 px-3 text-xs disabled:opacity-50"
                    >
                      <Star size={12} /> {engine.isPrimary ? 'Primary Engine' : 'Set as Primary'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setFallbackEngine(engine.id)}
                      disabled={engine.isFallback}
                      className="btn-secondary py-1.5 px-3 text-xs disabled:opacity-50"
                    >
                      <Shield size={12} /> {engine.isFallback ? 'Fallback Engine' : 'Set as Fallback'}
                    </button>
                  </div>
                )}

                <a href={engine.docsUrl} target="_blank" rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs text-brand-blue hover:underline">
                  <ExternalLink size={12} /> View Provider Portal
                </a>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
