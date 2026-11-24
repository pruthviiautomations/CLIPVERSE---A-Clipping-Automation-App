import React, { useEffect, useState } from 'react';
import { BarChart2, Eye, Heart, Share, AlertCircle } from 'lucide-react';
import { PageHeader, StatCard, Section, LoadingSpinner, EmptyState } from '../components/ui';
import { supabase } from '../lib/supabase';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend
} from 'recharts';

interface PlatformStat {
  name: string;
  clips: number;
  views: number;
  engagement: number;
}

interface DayMetric {
  day: string;
  views: number;
  engagement: number;
}

const PLATFORM_LABELS: Record<string, string> = {
  youtube_shorts: 'YT Shorts',
  tiktok: 'TikTok',
  instagram_reels: 'IG Reels',
  facebook_reels: 'FB Reels',
};

const COLORS = ['#7C3AED', '#3B82F6', '#06B6D4', '#EC4899'];

export function AnalyticsPage() {
  const [isLoading, setIsLoading] = useState(true);
  const [totalViews, setTotalViews] = useState(0);
  const [totalLikes, setTotalLikes] = useState(0);
  const [totalShares, setTotalShares] = useState(0);
  const [totalPublished, setTotalPublished] = useState(0);
  const [platformStats, setPlatformStats] = useState<PlatformStat[]>([]);
  const [weeklyData, setWeeklyData] = useState<DayMetric[]>([]);

  useEffect(() => {
    async function loadAnalytics() {
      setIsLoading(true);
      try {
        const [analyticsRes, pubRes] = await Promise.all([
          supabase.from('clip_analytics').select('platform, views, likes, comments, shares, recorded_at'),
          supabase.from('publishing_jobs').select('id, platform, status').eq('status', 'published'),
        ]);

        const rows = analyticsRes.data || [];
        const pubs = pubRes.data || [];
        setTotalPublished(pubs.length);

        let viewsSum = 0;
        let likesSum = 0;
        let sharesSum = 0;
        const byPlatform: Record<string, PlatformStat> = {
          youtube_shorts: { name: 'YT Shorts', clips: 0, views: 0, engagement: 0 },
          tiktok: { name: 'TikTok', clips: 0, views: 0, engagement: 0 },
          instagram_reels: { name: 'IG Reels', clips: 0, views: 0, engagement: 0 },
          facebook_reels: { name: 'FB Reels', clips: 0, views: 0, engagement: 0 },
        };

        for (const p of pubs) {
          if (byPlatform[p.platform]) byPlatform[p.platform].clips += 1;
        }

        for (const r of rows) {
          const v = Number(r.views || 0);
          const l = Number(r.likes || 0);
          const c = Number(r.comments || 0);
          const s = Number(r.shares || 0);
          viewsSum += v;
          likesSum += l;
          sharesSum += s;
          if (byPlatform[r.platform]) {
            byPlatform[r.platform].views += v;
            byPlatform[r.platform].engagement += l + c + s;
          }
        }

        const pList = Object.values(byPlatform).map(item => ({
          ...item,
          engagement: item.views > 0 ? Number(((item.engagement / item.views) * 100).toFixed(1)) : 0,
        }));

        // Build last 7 days real series
        const daily: DayMetric[] = [];
        const now = new Date();
        for (let i = 6; i >= 0; i--) {
          const d = new Date(now);
          d.setDate(now.getDate() - i);
          const key = d.toISOString().slice(0, 10);
          const dayRows = rows.filter(r => String(r.recorded_at || '').startsWith(key));
          daily.push({
            day: d.toLocaleDateString('en-US', { weekday: 'short' }),
            views: dayRows.reduce((acc, r) => acc + Number(r.views || 0), 0),
            engagement: dayRows.reduce((acc, r) => acc + Number(r.likes || 0) + Number(r.shares || 0), 0),
          });
        }

        setTotalViews(viewsSum);
        setTotalLikes(likesSum);
        setTotalShares(sharesSum);
        setPlatformStats(pList);
        setWeeklyData(daily);
      } catch {
        setPlatformStats(Object.values(PLATFORM_LABELS).map(name => ({ name, clips: 0, views: 0, engagement: 0 })));
      } finally {
        setIsLoading(false);
      }
    }
    loadAnalytics();
  }, []);

  const avgEngagement = totalViews > 0 ? ((totalLikes + totalShares) / totalViews * 100).toFixed(1) : '0.0';
  const shareRate = totalViews > 0 ? (totalShares / totalViews * 100).toFixed(1) : '0.0';
  const pieData = platformStats.filter(p => p.clips > 0).map((p, idx) => ({
    name: p.name,
    value: p.clips,
    color: COLORS[idx % COLORS.length],
  }));

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto">
      <PageHeader title="Analytics" subtitle="Real performance data synced from connected platforms" />

      {isLoading ? (
        <div className="flex justify-center py-16"><LoadingSpinner size="lg" /></div>
      ) : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
            <StatCard label="Total Views" value={totalViews.toLocaleString()} icon={<Eye size={16} />} color="purple" />
            <StatCard label="Published Clips" value={totalPublished} icon={<BarChart2 size={16} />} color="blue" />
            <StatCard label="Engagement Rate" value={`${avgEngagement}%`} icon={<Heart size={16} />} color="orange" />
            <StatCard label="Share Rate" value={`${shareRate}%`} icon={<Share size={16} />} color="green" />
          </div>

          {totalViews === 0 && totalPublished === 0 && (
            <div className="p-3 rounded-xl bg-status-info/10 border border-status-info/20 mb-5 flex items-start gap-2">
              <AlertCircle size={15} className="text-status-info shrink-0 mt-0.5" />
              <p className="text-status-info text-xs">
                No published clip metrics recorded yet. Real analytics populate automatically once clips are published to connected social accounts.
              </p>
            </div>
          )}

          {/* Weekly Views Chart */}
          <Section title="Weekly Views & Engagement" subtitle="Last 7 days">
            <div className="card p-4">
              <ResponsiveContainer width="100%" height={180}>
                <BarChart data={weeklyData} barSize={12}>
                  <XAxis dataKey="day" stroke="#64748B" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis stroke="#64748B" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#1A1A26', border: '1px solid #252538', borderRadius: '12px', fontSize: '12px' }}
                    labelStyle={{ color: '#94A3B8' }}
                  />
                  <Bar dataKey="views" fill="#7C3AED" radius={[4, 4, 0, 0]} name="Views" />
                  <Bar dataKey="engagement" fill="#3B82F6" radius={[4, 4, 0, 0]} name="Engagement" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Section>

          {/* Platform Breakdown */}
          <Section title="Platform Breakdown">
            <div className="card p-4">
              <div className="space-y-3">
                {platformStats.map(platform => {
                  const maxViews = Math.max(1, ...platformStats.map(p => p.views));
                  const pct = (platform.views / maxViews) * 100;
                  return (
                    <div key={platform.name}>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-text-secondary text-sm">{platform.name}</span>
                        <div className="flex items-center gap-3 text-xs">
                          <span className="text-text-muted">{platform.clips} clips</span>
                          <span className="text-text-primary font-semibold">{platform.views.toLocaleString()} views</span>
                          <span className="text-status-success">{platform.engagement}% eng.</span>
                        </div>
                      </div>
                      <div className="h-2 bg-bg-elevated rounded-full overflow-hidden">
                        <div className="h-full bg-gradient-brand rounded-full transition-all" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </Section>

          {/* Distribution Pie */}
          <Section title="Published Distribution">
            {pieData.length === 0 ? (
              <EmptyState
                icon={<BarChart2 size={24} className="text-text-muted" />}
                title="No Published Distribution Yet"
                description="Once clips are published across platforms, their breakdown appears here."
              />
            ) : (
              <div className="card p-4">
                <ResponsiveContainer width="100%" height={200}>
                  <PieChart>
                    <Pie data={pieData} cx="50%" cy="50%" innerRadius={55} outerRadius={85} paddingAngle={4} dataKey="value">
                      {pieData.map((entry, index) => (
                        <Cell key={index} fill={entry.color} />
                      ))}
                    </Pie>
                    <Legend iconType="circle" iconSize={8}
                      formatter={(value) => <span style={{ color: '#94A3B8', fontSize: '12px' }}>{value}</span>} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#1A1A26', border: '1px solid #252538', borderRadius: '12px', fontSize: '12px' }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </Section>
        </>
      )}
    </div>
  );
}
