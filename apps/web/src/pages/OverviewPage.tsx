import React, { useEffect, useState } from 'react';
import {
  Scissors, Film, Send, Zap, Clock, Compass,
  CheckCircle, AlertCircle, RefreshCw, ChevronRight,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { StatCard, Badge, Section, LoadingSpinner } from '../components/ui';
import { AreaChart, Area, ResponsiveContainer, XAxis, YAxis, Tooltip } from 'recharts';

interface DayPoint {
  day: string;
  clips: number;
  published: number;
}

interface Stats {
  totalJobs: number;
  totalClips: number;
  totalPublished: number;
  pendingJobs: number;
  failedJobs: number;
  discovered: number;
  enabledEngines: number;
  workerOnline: boolean;
  chartData: DayPoint[];
  recentJobs: Array<{
    id: string;
    source_title: string | null;
    status: string;
    clips_generated: number;
    created_at: string;
  }>;
}

function buildLast7Days(clipDates: string[], publishDates: string[]): DayPoint[] {
  const days: DayPoint[] = [];
  const now = new Date();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString('en-US', { weekday: 'short' });
    days.push({
      day: label,
      clips: clipDates.filter(c => c.startsWith(key)).length,
      published: publishDates.filter(p => p.startsWith(key)).length,
    });
  }
  return days;
}

function statusVariant(status: string): 'success' | 'warning' | 'error' | 'info' | 'default' {
  if (status === 'completed') return 'success';
  if (status === 'processing') return 'info';
  if (status === 'failed') return 'error';
  if (status === 'pending') return 'warning';
  return 'default';
}

export function OverviewPage() {
  const { profile } = useAuth();
  const [stats, setStats] = useState<Stats | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function fetchStats() {
      const sevenDaysAgo = new Date(Date.now() - 7 * 86400000).toISOString();
      try {
        const [jobsRes, clipsCountRes, publishedCountRes, recentClipsRes, recentPubsRes, workerRes, discoveredRes, enginesRes] =
          await Promise.all([
            supabase.from('processing_jobs').select('id, source_title, status, clips_generated, created_at').order('created_at', { ascending: false }).limit(20),
            supabase.from('clips').select('id', { count: 'exact', head: true }),
            supabase.from('publishing_jobs').select('id', { count: 'exact', head: true }).eq('status', 'published'),
            supabase.from('clips').select('created_at').gte('created_at', sevenDaysAgo),
            supabase.from('publishing_jobs').select('published_at').eq('status', 'published').gte('published_at', sevenDaysAgo),
            supabase.from('worker_heartbeats').select('last_seen_at').order('last_seen_at', { ascending: false }).limit(1),
            supabase.from('discovered_videos').select('id', { count: 'exact', head: true }),
            supabase.from('clipping_engines').select('id', { count: 'exact', head: true }).eq('is_enabled', true),
          ]);

        const jobs = jobsRes.data || [];
        const clipDates = (recentClipsRes.data || []).map(r => r.created_at as string);
        const pubDates = (recentPubsRes.data || []).map(r => (r.published_at || '') as string);
        const lastBeat = workerRes.data?.[0]?.last_seen_at as string | undefined;
        const workerOnline = Boolean(lastBeat && Date.now() - new Date(lastBeat).getTime() < 5 * 60 * 1000);

        setStats({
          totalJobs: jobs.length,
          totalClips: clipsCountRes.count || 0,
          totalPublished: publishedCountRes.count || 0,
          pendingJobs: jobs.filter(j => j.status === 'pending' || j.status === 'processing').length,
          failedJobs: jobs.filter(j => j.status === 'failed').length,
          discovered: discoveredRes.count || 0,
          enabledEngines: enginesRes.count || 0,
          workerOnline,
          chartData: buildLast7Days(clipDates, pubDates),
          recentJobs: jobs.slice(0, 5) as Stats['recentJobs'],
        });
      } catch {
        setStats({
          totalJobs: 0,
          totalClips: 0,
          totalPublished: 0,
          pendingJobs: 0,
          failedJobs: 0,
          discovered: 0,
          enabledEngines: 0,
          workerOnline: false,
          chartData: buildLast7Days([], []),
          recentJobs: [],
        });
      } finally {
        setIsLoading(false);
      }
    }
    fetchStats();
  }, []);

  const firstName = (profile?.display_name || profile?.email || '').trim().split(/[\s@]/)[0];
  const roleLabel = profile?.role === 'admin' ? 'Admin · whole operation' : 'Creator · your clipping workspace';

  return (
    <div className="px-4 md:px-8 pt-6 md:pt-9 pb-8 max-w-5xl mx-auto">
      {/* Hero */}
      <header className="mb-7">
        <h1 className="display-text text-[2.5rem] sm:text-[3rem] text-text-primary">
          Hey{firstName ? ` ${firstName}` : ''}
        </h1>
        <p className="text-text-secondary text-[15px] mt-2">{roleLabel}</p>
      </header>

      {isLoading ? (
        <div className="flex items-center justify-center py-20"><LoadingSpinner size="lg" /></div>
      ) : (
        <>
          {/* Metric cards */}
          <div className="grid grid-cols-2 gap-3 sm:gap-4 mb-4">
            <StatCard
              label="Clips ready"
              value={stats?.totalClips || 0}
              hint="Generated by the pipeline"
              accent
            />
            <StatCard
              label="Published"
              value={stats?.totalPublished || 0}
              hint="Live on connected platforms"
            />
            <StatCard
              label="In pipeline"
              value={stats?.pendingJobs || 0}
              hint="Queued or processing"
            />
            <StatCard
              label="Failed"
              value={stats?.failedJobs || 0}
              hint={stats?.failedJobs ? 'Open jobs to retry' : 'No failures'}
            />
          </div>

          {/* System status */}
          <section className="card p-5 mb-4">
            <h2 className="label-caps text-text-secondary mb-1">System status</h2>
            <div className="divide-y divide-border-subtle">
              <StatusRow
                label="Cloud automation"
                value="hourly schedule"
                tone="success"
              />
              <StatusRow
                label="Processing worker"
                value={stats?.workerOnline ? 'online' : 'not deployed'}
                tone={stats?.workerOnline ? 'success' : 'muted'}
              />
              <StatusRow
                label="Clipping engines"
                value={`${stats?.enabledEngines || 0} enabled`}
                tone={stats?.enabledEngines ? 'success' : 'muted'}
              />
              <StatusRow
                label="Videos discovered"
                value={String(stats?.discovered || 0)}
                tone="plain"
              />
            </div>
          </section>

          {/* Chart */}
          <Section title="Clips this week" subtitle="Generated vs published — last 7 days">
            <div className="card p-4 sm:p-5">
              <ResponsiveContainer width="100%" height={170}>
                <AreaChart data={stats?.chartData || []}>
                  <defs>
                    <linearGradient id="gClips" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#C6F63C" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#C6F63C" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="gPublished" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#5B8DEF" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#5B8DEF" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="day" stroke="#71717A" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis stroke="#71717A" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} width={24} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#101112', border: '1px solid #2C3033', borderRadius: '14px', fontSize: '12px' }}
                    labelStyle={{ color: '#A1A1AA' }}
                  />
                  <Area type="monotone" dataKey="clips" stroke="#C6F63C" strokeWidth={2} fill="url(#gClips)" name="Clips" />
                  <Area type="monotone" dataKey="published" stroke="#5B8DEF" strokeWidth={2} fill="url(#gPublished)" name="Published" />
                </AreaChart>
              </ResponsiveContainer>
              <div className="flex items-center gap-4 mt-3">
                <span className="flex items-center gap-1.5 text-xs text-text-secondary">
                  <span className="w-2.5 h-2.5 rounded-full bg-brand-accent" /> Clips
                </span>
                <span className="flex items-center gap-1.5 text-xs text-text-secondary">
                  <span className="w-2.5 h-2.5 rounded-full bg-brand-blue" /> Published
                </span>
              </div>
            </div>
          </Section>

          {/* Recent jobs */}
          <Section
            title="Recent jobs"
            action={
              <Link to="/jobs" className="text-xs font-semibold text-brand-accent flex items-center gap-1">
                View all <ChevronRight size={14} />
              </Link>
            }
          >
            {stats?.recentJobs.length === 0 ? (
              <div className="card-dashed p-8 text-center">
                <Scissors size={26} className="text-text-muted mx-auto mb-3" />
                <p className="text-text-primary font-semibold">No jobs yet</p>
                <p className="text-text-secondary text-sm mt-1">
                  Add a source or paste a video link in Clipping Jobs.
                </p>
                <Link to="/jobs" className="btn-primary mt-4 py-2.5 px-5 text-sm inline-flex">
                  Create a job
                </Link>
              </div>
            ) : (
              <div className="space-y-2">
                {stats?.recentJobs.map(job => (
                  <div key={job.id} className="card p-3.5 flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-bg-elevated border border-border-default flex items-center justify-center shrink-0">
                      {job.status === 'completed' ? <CheckCircle size={16} className="text-status-success" />
                        : job.status === 'processing' ? <RefreshCw size={16} className="text-brand-blue animate-spin" />
                        : job.status === 'failed' ? <AlertCircle size={16} className="text-status-error" />
                        : <Clock size={16} className="text-status-warning" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-text-primary text-sm font-semibold truncate">
                        {job.source_title || 'Untitled job'}
                      </p>
                      <p className="text-text-muted text-xs mt-0.5">
                        {job.clips_generated} clips · {new Date(job.created_at).toLocaleDateString()}
                      </p>
                    </div>
                    <Badge variant={statusVariant(job.status)}>{job.status}</Badge>
                  </div>
                ))}
              </div>
            )}
          </Section>

          {/* Quick actions */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <QuickLink to="/discover" icon={<Compass size={18} />} title="Discover" text="Fresh uploads scored by AI" />
            <QuickLink to="/clips" icon={<Film size={18} />} title="Clips library" text="Review and publish" />
            <QuickLink to="/analytics" icon={<Send size={18} />} title="Analytics" text="Views and engagement" />
          </div>
        </>
      )}
    </div>
  );
}

function StatusRow({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: 'success' | 'muted' | 'plain';
}) {
  const toneClass = {
    success: 'text-status-success border-status-success/30 bg-status-success/[0.08]',
    muted: 'text-text-secondary border-border-strong/70 bg-bg-elevated',
    plain: 'text-text-primary border-transparent bg-transparent',
  }[tone];

  return (
    <div className="flex items-center justify-between gap-3 py-3.5">
      <span className="text-text-primary text-[15px]">{label}</span>
      <span className={`px-3 py-1 rounded-pill border text-xs font-medium capitalize ${toneClass}`}>
        {value}
      </span>
    </div>
  );
}

function QuickLink({
  to,
  icon,
  title,
  text,
}: {
  to: string;
  icon: React.ReactNode;
  title: string;
  text: string;
}) {
  return (
    <Link
      to={to}
      className="card p-4 flex items-start gap-3 hover:border-brand-accent/35 hover:bg-bg-elevated/60 transition-colors"
    >
      <span className="w-9 h-9 rounded-full bg-brand-accent/10 text-brand-accent flex items-center justify-center shrink-0">
        {icon}
      </span>
      <span className="min-w-0">
        <span className="block text-text-primary text-sm font-semibold">{title}</span>
        <span className="block text-text-muted text-xs mt-0.5">{text}</span>
      </span>
    </Link>
  );
}
