import React, { useEffect, useState } from 'react';
import { Send, CheckCircle, XCircle, Clock, RefreshCw, Calendar } from 'lucide-react';
import { PageHeader, Badge, EmptyState, LoadingSpinner } from '../components/ui';
import { supabase, Database } from '../lib/supabase';

type PubJob = Database['public']['Tables']['publishing_jobs']['Row'];

function statusVariant(status: string): 'success' | 'info' | 'error' | 'warning' | 'default' {
  if (status === 'published') return 'success';
  if (status === 'publishing') return 'info';
  if (status === 'failed') return 'error';
  if (status === 'scheduled') return 'warning';
  return 'default';
}

const PLATFORM_COLORS: Record<string, string> = {
  youtube_shorts: 'text-red-400',
  tiktok: 'text-pink-400',
  instagram_reels: 'text-purple-400',
  facebook_reels: 'text-blue-400',
};

export function PublishingPage() {
  const [jobs, setJobs] = useState<PubJob[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    fetchJobs();
  }, []);

  async function fetchJobs() {
    setIsLoading(true);
    const { data } = await supabase.from('publishing_jobs').select('*').order('created_at', { ascending: false }).limit(50);
    setJobs((data || []) as PubJob[]);
    setIsLoading(false);
  }

  async function retryJob(id: string) {
    await supabase.from('publishing_jobs').update({ status: 'scheduled', error_message: null, retry_count: 0 }).eq('id', id);
    fetchJobs();
  }

  const FILTERS = ['all', 'scheduled', 'publishing', 'published', 'failed'];
  const filtered = filter === 'all' ? jobs : jobs.filter(j => j.status === filter);

  function platformLabel(platform: string) {
    return platform.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase());
  }

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto">
      <PageHeader
        title="Publishing"
        subtitle="Track all publishing jobs across platforms"
        action={
          <button onClick={fetchJobs} className="btn-secondary py-2 px-4 text-sm">
            <RefreshCw size={15} /> Refresh
          </button>
        }
      />

      <div className="flex gap-2 mb-5 overflow-x-auto pb-1">
        {FILTERS.map(f => (
          <button key={f} onClick={() => setFilter(f)}
            className={`px-4 py-2 rounded-pill text-sm font-medium capitalize whitespace-nowrap transition-colors border ${
              filter === f ? 'bg-brand-accent/[0.10] border-brand-accent text-brand-accent' : 'bg-transparent border-border-strong/80 text-text-secondary hover:bg-bg-hover'
            }`}>
            {f} ({f === 'all' ? jobs.length : jobs.filter(j => j.status === f).length})
          </button>
        ))}
      </div>

      {/* Platform Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-5">
        {['youtube_shorts', 'tiktok', 'instagram_reels', 'facebook_reels'].map(platform => {
          const count = jobs.filter(j => j.platform === platform && j.status === 'published').length;
          return (
            <div key={platform} className="card p-3">
              <p className={`text-xs font-semibold uppercase tracking-wider ${PLATFORM_COLORS[platform]}`}>{platformLabel(platform)}</p>
              <p className="text-text-primary text-xl font-bold mt-1">{count}</p>
              <p className="text-text-muted text-xs">published</p>
            </div>
          );
        })}
      </div>

      {isLoading ? (
        <div className="flex justify-center py-16"><LoadingSpinner size="lg" /></div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Send size={24} className="text-text-muted" />}
          title="No Publishing Jobs"
          description="Publish clips from the Clips Library to start seeing results here."
        />
      ) : (
        <div className="space-y-3">
          {filtered.map(job => (
            <div key={job.id} className="card p-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-bg-elevated flex items-center justify-center shrink-0">
                  {job.status === 'published' && <CheckCircle size={18} className="text-status-success" />}
                  {job.status === 'publishing' && <RefreshCw size={18} className="text-brand-blue animate-spin" />}
                  {job.status === 'failed' && <XCircle size={18} className="text-status-error" />}
                  {job.status === 'scheduled' && <Calendar size={18} className="text-status-warning" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className={`text-xs font-bold uppercase ${PLATFORM_COLORS[job.platform] || 'text-text-secondary'}`}>{platformLabel(job.platform)}</span>
                    <Badge variant={statusVariant(job.status)}>{job.status}</Badge>
                    {job.retry_count > 0 && <Badge variant="warning">Retry #{job.retry_count}</Badge>}
                  </div>
                  {job.caption && <p className="text-text-secondary text-xs line-clamp-2 mb-1">{job.caption}</p>}
                  <div className="flex items-center gap-2 text-xs text-text-muted">
                    {job.published_at && <span>Published {new Date(job.published_at).toLocaleDateString()}</span>}
                    {job.scheduled_at && !job.published_at && <span>Scheduled {new Date(job.scheduled_at).toLocaleString()}</span>}
                    {job.platform_post_id && <span>ID: {job.platform_post_id}</span>}
                  </div>
                  {job.error_message && (
                    <p className="text-status-error text-xs mt-1">{job.error_message}</p>
                  )}
                </div>
                {job.status === 'failed' && (
                  <button onClick={() => retryJob(job.id)} className="p-1.5 rounded-lg bg-brand-blue/10 text-brand-blue hover:bg-brand-blue/20 shrink-0">
                    <RefreshCw size={14} />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
