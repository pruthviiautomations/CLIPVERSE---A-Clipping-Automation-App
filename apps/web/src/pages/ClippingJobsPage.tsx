import React, { useEffect, useState } from 'react';
import { Scissors, RefreshCw, CheckCircle, XCircle, Clock, ChevronRight, AlertCircle } from 'lucide-react';
import { PageHeader, Section, Badge, EmptyState, LoadingSpinner } from '../components/ui';
import { supabase, Database } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';

type Job = Database['public']['Tables']['processing_jobs']['Row'];

function statusVariant(status: string): 'success' | 'info' | 'error' | 'warning' | 'default' {
  if (status === 'completed') return 'success';
  if (status === 'processing') return 'info';
  if (status === 'failed') return 'error';
  if (status === 'pending') return 'warning';
  return 'default';
}

export function ClippingJobsPage() {
  const { user } = useAuth();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [filter, setFilter] = useState<string>('all');

  useEffect(() => {
    fetchJobs();
    if (!user) return;

    // Scope the subscription to this user. A global channel would receive every
    // tenant's job changes and waste the Free plan's 2M realtime messages.
    const channel = supabase
      .channel(`jobs_realtime_${user.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'processing_jobs',
          filter: `owner_id=eq.${user.id}`,
        },
        fetchJobs
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [user?.id]);

  async function fetchJobs() {
    setIsLoading(true);
    const { data } = await supabase.from('processing_jobs').select('*').order('created_at', { ascending: false }).limit(50);
    setJobs((data || []) as Job[]);
    setIsLoading(false);
  }

  async function retryJob(id: string) {
    await supabase.from('processing_jobs').update({ status: 'pending', error_message: null, progress: 0 }).eq('id', id);
    fetchJobs();
  }

  async function cancelJob(id: string) {
    await supabase.from('processing_jobs').update({ status: 'cancelled' }).eq('id', id);
    fetchJobs();
  }

  const FILTERS = ['all', 'pending', 'processing', 'completed', 'failed'];
  const filtered = filter === 'all' ? jobs : jobs.filter(j => j.status === filter);

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto">
      <PageHeader
        title="Clipping Jobs"
        subtitle="Real-time status of all processing jobs"
        action={
          <button onClick={fetchJobs} className="btn-secondary py-2 px-4 text-sm">
            <RefreshCw size={15} /> Refresh
          </button>
        }
      />

      {/* Filter Tabs */}
      <div className="flex gap-2 mb-5 overflow-x-auto pb-1">
        {FILTERS.map(f => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-4 py-2 rounded-pill text-sm font-medium capitalize whitespace-nowrap transition-colors border ${
              filter === f ? 'bg-brand-accent/[0.10] border-brand-accent text-brand-accent' : 'bg-transparent border-border-strong/80 text-text-secondary hover:bg-bg-hover'
            }`}
          >
            {f}
            {f !== 'all' && <span className="ml-1.5 opacity-70">({jobs.filter(j => j.status === f).length})</span>}
            {f === 'all' && <span className="ml-1.5 opacity-70">({jobs.length})</span>}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="flex justify-center py-16"><LoadingSpinner size="lg" /></div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Scissors size={24} className="text-text-muted" />}
          title="No Jobs"
          description="Queue a video from the Discover page or add a Source to start automatic processing."
        />
      ) : (
        <div className="space-y-3">
          {filtered.map(job => (
            <div key={job.id} className="card p-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-bg-elevated flex items-center justify-center shrink-0">
                  {job.status === 'completed' && <CheckCircle size={18} className="text-status-success" />}
                  {job.status === 'processing' && <RefreshCw size={18} className="text-brand-blue animate-spin" />}
                  {job.status === 'failed' && <XCircle size={18} className="text-status-error" />}
                  {job.status === 'pending' && <Clock size={18} className="text-status-warning" />}
                  {job.status === 'cancelled' && <XCircle size={18} className="text-text-muted" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <p className="text-text-primary font-semibold text-sm truncate">{job.source_title || 'Untitled Job'}</p>
                    <Badge variant={statusVariant(job.status)}>{job.status}</Badge>
                  </div>
                  <p className="text-text-muted text-xs mb-2 truncate">{job.source_video_url}</p>
                  <div className="flex items-center gap-3 text-xs text-text-secondary">
                    <span>Engine: {job.engine}</span>
                    <span>·</span>
                    <span>{job.clips_generated} clips</span>
                    <span>·</span>
                    <span>{new Date(job.created_at).toLocaleDateString()}</span>
                  </div>
                  {/* Progress bar */}
                  {job.status === 'processing' && (
                    <div className="mt-2">
                      <div className="h-1.5 bg-bg-elevated rounded-full overflow-hidden">
                        <div className="h-full bg-brand-accent rounded-full transition-all" style={{ width: `${job.progress}%` }} />
                      </div>
                      <p className="text-text-muted text-xs mt-1">{job.progress}% complete</p>
                    </div>
                  )}
                  {/* Error */}
                  {job.status === 'failed' && job.error_message && (
                    <div className="mt-2 p-2 rounded-lg bg-status-error/5 border border-status-error/10">
                      <p className="text-status-error text-xs flex items-start gap-1">
                        <AlertCircle size={12} className="mt-0.5 shrink-0" />
                        {job.error_message}
                      </p>
                    </div>
                  )}
                </div>
                <div className="flex flex-col gap-1 shrink-0">
                  {job.status === 'failed' && (
                    <button onClick={() => retryJob(job.id)} className="p-1.5 rounded-lg bg-brand-blue/10 text-brand-blue hover:bg-brand-blue/20 transition-colors">
                      <RefreshCw size={14} />
                    </button>
                  )}
                  {(job.status === 'pending') && (
                    <button onClick={() => cancelJob(job.id)} className="p-1.5 rounded-lg bg-status-error/10 text-status-error hover:bg-status-error/20 transition-colors">
                      <XCircle size={14} />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
