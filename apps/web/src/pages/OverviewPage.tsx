import React, { useEffect, useState } from 'react';
import {
  Scissors, Film, Send, Zap, Clock,
  CheckCircle, AlertCircle, RefreshCw
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { StatCard, PageHeader, Badge, Section, LoadingSpinner } from '../components/ui';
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

export function OverviewPage() {
  const { profile } = useAuth();
  const [stats, setStats] = useState<Stats | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function fetchStats() {
      const sevenDaysAgo = new Date(Date.now() - 7 * 86400000).toISOString();
      try {
        const [jobsRes, clipsCountRes, publishedCountRes, recentClipsRes, recentPubsRes, workerRes] = await Promise.all([
          supabase.from('processing_jobs').select('id, source_title, status, clips_generated, created_at').order('created_at', { ascending: false }).limit(20),
          supabase.from('clips').select('id', { count: 'exact', head: true }),
          supabase.from('publishing_jobs').select('id', { count: 'exact', head: true }).eq('status', 'published'),
          supabase.from('clips').select('created_at').gte('created_at', sevenDaysAgo),
          supabase.from('publishing_jobs').select('published_at').eq('status', 'published').gte('published_at', sevenDaysAgo),
          supabase.from('worker_heartbeats').select('last_seen_at').order('last_seen_at', { ascending: false }).limit(1),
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

  function getStatusVariant(status: string): 'success' | 'warning' | 'error' | 'info' | 'default' {
    if (status === 'completed') return 'success';
    if (status === 'processing') return 'info';
    if (status === 'failed') return 'error';
    if (status === 'pending') return 'warning';
    return 'default';
  }

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto">
      <PageHeader
        title="Overview"
        subtitle={`Welcome back${profile?.display_name ? ', ' + profile.display_name : ''}! Here's your automation status.`}
      />

      {/* System Status Banner */}
      {stats && (
        <div className={`flex items-center gap-3 p-3 rounded-xl border mb-6 ${
          stats.workerOnline
            ? 'bg-status-success/10 border-status-success/20'
            : 'bg-status-warning/10 border-status-warning/20'
        }`}>
          <div className={`w-2 h-2 rounded-full ${
            stats.workerOnline ? 'bg-status-success animate-pulse-slow' : 'bg-status-warning'
          }`} />
          <p className={`text-sm font-medium ${stats.workerOnline ? 'text-status-success' : 'text-status-warning'}`}>
            {stats.workerOnline ? 'Cloud Worker Online' : 'Cloud Worker Offline / Not Connected'}
          </p>
          <span className="text-text-muted text-xs ml-auto">
            {stats.workerOnline ? '24/7 Active' : 'Deploy worker'}
          </span>
        </div>
      )}

      {/* Stats Grid */}
      {isLoading ? (
        <div className="flex items-center justify-center py-12"><LoadingSpinner size="lg" /></div>
      ) : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
            <StatCard label="Clips Generated" value={stats?.totalClips || 0} icon={<Film size={16} />} color="purple" />
            <StatCard label="Published" value={stats?.totalPublished || 0} icon={<Send size={16} />} color="blue" />
            <StatCard label="Active Jobs" value={stats?.pendingJobs || 0} icon={<Zap size={16} />} color="orange" />
            <StatCard label="Failed" value={stats?.failedJobs || 0} icon={<AlertCircle size={16} />} color="red" />
          </div>

          {/* Chart */}
          <Section title="Clips This Week" subtitle="Real generated vs published counts (last 7 days)">
            <div className="card p-4">
              <ResponsiveContainer width="100%" height={160}>
                <AreaChart data={stats?.chartData || []}>
                  <defs>
                    <linearGradient id="gClips" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#7C3AED" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#7C3AED" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="gPublished" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#3B82F6" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="day" stroke="#64748B" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis stroke="#64748B" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#1A1A26', border: '1px solid #252538', borderRadius: '12px', fontSize: '12px' }}
                    labelStyle={{ color: '#94A3B8' }}
                  />
                  <Area type="monotone" dataKey="clips" stroke="#7C3AED" strokeWidth={2} fill="url(#gClips)" name="Clips" />
                  <Area type="monotone" dataKey="published" stroke="#3B82F6" strokeWidth={2} fill="url(#gPublished)" name="Published" />
                </AreaChart>
              </ResponsiveContainer>
              <div className="flex items-center gap-4 mt-2">
                <div className="flex items-center gap-1.5"><div className="w-3 h-3 rounded-full bg-brand-purple" /><span className="text-xs text-text-secondary">Clips</span></div>
                <div className="flex items-center gap-1.5"><div className="w-3 h-3 rounded-full bg-brand-blue" /><span className="text-xs text-text-secondary">Published</span></div>
              </div>
            </div>
          </Section>

          {/* Recent Jobs */}
          <Section title="Recent Jobs" subtitle="Latest processing activity">
            {stats?.recentJobs.length === 0 ? (
              <div className="card p-8 text-center">
                <Scissors size={28} className="text-text-muted mx-auto mb-2" />
                <p className="text-text-secondary text-sm">No jobs yet. Add a video source to start automating.</p>
              </div>
            ) : (
              <div className="space-y-2">
                {stats?.recentJobs.map(job => (
                  <div key={job.id} className="card p-3 flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-bg-elevated flex items-center justify-center shrink-0">
                      {job.status === 'completed' ? <CheckCircle size={16} className="text-status-success" />
                       : job.status === 'processing' ? <RefreshCw size={16} className="text-brand-blue animate-spin" />
                       : job.status === 'failed' ? <AlertCircle size={16} className="text-status-error" />
                       : <Clock size={16} className="text-status-warning" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-text-primary text-sm font-medium truncate">{job.source_title || 'Unnamed Job'}</p>
                      <p className="text-text-muted text-xs">{job.clips_generated} clips · {new Date(job.created_at).toLocaleDateString()}</p>
                    </div>
                    <Badge variant={getStatusVariant(job.status)}>{job.status}</Badge>
                  </div>
                ))}
              </div>
            )}
          </Section>
        </>
      )}
    </div>
  );
}
