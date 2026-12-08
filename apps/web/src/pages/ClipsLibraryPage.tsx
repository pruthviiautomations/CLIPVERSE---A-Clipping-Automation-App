import React, { useEffect, useState } from 'react';
import { Film, Send, Download, Star, Clock, X, AlertCircle, BarChart2 } from 'lucide-react';
import { PageHeader, Badge, EmptyState, LoadingSpinner } from '../components/ui';
import { supabase, Database } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';

type Clip = Database['public']['Tables']['clips']['Row'];
type SocialAccount = Database['public']['Tables']['social_accounts']['Row'];

export function ClipsLibraryPage() {
  const { user } = useAuth();
  const [clips, setClips] = useState<Clip[]>([]);
  const [accounts, setAccounts] = useState<SocialAccount[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [publishingClip, setPublishingClip] = useState<Clip | null>(null);
  const [selectedAccountId, setSelectedAccountId] = useState('');
  const [caption, setCaption] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [publishError, setPublishError] = useState<string | null>(null);

  useEffect(() => {
    fetchData();
  }, []);

  async function fetchData() {
    setIsLoading(true);
    const [clipsRes, accountsRes] = await Promise.all([
      supabase.from('clips').select('*').order('created_at', { ascending: false }).limit(50),
      supabase.from('social_accounts').select('*').eq('is_active', true),
    ]);
    setClips((clipsRes.data || []) as Clip[]);
    const activeAccounts = (accountsRes.data || []) as SocialAccount[];
    setAccounts(activeAccounts);
    if (activeAccounts.length > 0) setSelectedAccountId(activeAccounts[0].id);
    setIsLoading(false);
  }

  function openPublishModal(clip: Clip) {
    setPublishingClip(clip);
    setCaption(clip.description || clip.title);
    setPublishError(null);
  }

  async function submitPublish(e: React.FormEvent) {
    e.preventDefault();
    if (!publishingClip || !user) return;
    const account = accounts.find(a => a.id === selectedAccountId);
    if (!account) {
      setPublishError('Please select a connected social account.');
      return;
    }

    setIsSubmitting(true);
    setPublishError(null);

    const { error } = await supabase.from('publishing_jobs').insert({
      clip_id: publishingClip.id,
      owner_id: user.id,
      platform: account.platform as Database['public']['Tables']['publishing_jobs']['Row']['platform'],
      social_account_id: account.id,
      status: 'scheduled',
      scheduled_at: new Date().toISOString(),
      caption: caption.trim(),
      retry_count: 0,
    });

    if (error) {
      setPublishError(error.message);
      setIsSubmitting(false);
      return;
    }

    await supabase.from('clips').update({ status: 'publishing' }).eq('id', publishingClip.id);
    setPublishingClip(null);
    setIsSubmitting(false);
    fetchData();
  }

  const FILTERS = ['all', 'ready', 'published', 'publishing'];
  const filtered = filter === 'all' ? clips : clips.filter(c => c.status === filter);

  function statusVariant(status: string): 'success' | 'info' | 'warning' | 'default' {
    if (status === 'published') return 'success';
    if (status === 'publishing') return 'info';
    if (status === 'ready') return 'warning';
    return 'default';
  }

  function formatDuration(seconds: number) {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  }

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto">
      <PageHeader title="Clips Library" subtitle={`${clips.length} clips total`} />

      <div className="flex gap-2 mb-5 overflow-x-auto pb-1">
        {FILTERS.map(f => (
          <button key={f} onClick={() => setFilter(f)}
            className={`px-4 py-2 rounded-pill text-sm font-medium capitalize whitespace-nowrap transition-colors border ${
              filter === f ? 'bg-brand-accent/[0.10] border-brand-accent text-brand-accent' : 'bg-transparent border-border-strong/80 text-text-secondary hover:bg-bg-hover'
            }`}>
            {f} ({f === 'all' ? clips.length : clips.filter(c => c.status === f).length})
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="flex justify-center py-16"><LoadingSpinner size="lg" /></div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Film size={24} className="text-text-muted" />}
          title="No Clips Yet"
          description="Clips will appear here once a processing job completes."
        />
      ) : (
        <div className="space-y-3">
          {filtered.map(clip => (
            <div key={clip.id} className="card p-4">
              <div className="flex items-start gap-3">
                <div className="w-16 h-24 rounded-xl bg-bg-elevated flex items-center justify-center shrink-0 overflow-hidden">
                  {clip.thumbnail_url
                    ? <img src={clip.thumbnail_url} alt={clip.title} className="w-full h-full object-cover" />
                    : <Film size={18} className="text-text-muted" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <p className="text-text-primary font-semibold text-sm truncate">{clip.title}</p>
                    <Badge variant={statusVariant(clip.status)}>{clip.status}</Badge>
                  </div>
                  {clip.description && (
                    <p className="text-text-secondary text-xs mb-2 line-clamp-2">{clip.description}</p>
                  )}
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <span className="text-text-secondary flex items-center gap-1"><Clock size={11} />{formatDuration(clip.duration_seconds)}</span>
                    <span className="text-text-secondary">{clip.aspect_ratio}</span>
                    <span className="text-text-secondary">{clip.resolution}</span>
                    <span className="flex items-center gap-1 text-status-warning"><Star size={11} />{clip.hook_score.toFixed(1)}</span>
                    {clip.status === 'published' && (
                      <span className="flex items-center gap-1 text-brand-accent" title="Post-publish performance score">
                        <BarChart2 size={11} />{Number(clip.performance_score || 0).toFixed(1)} performance
                      </span>
                    )}
                    {clip.has_captions && <Badge variant="info">Captions</Badge>}
                  </div>
                  <div className="flex items-center gap-2 mt-3">
                    {clip.status === 'ready' && (
                      <button onClick={() => openPublishModal(clip)} className="btn-primary py-1.5 px-3 text-xs">
                        <Send size={12} /> Publish
                      </button>
                    )}
                    {clip.storage_url && (
                      <a href={clip.storage_url} target="_blank" rel="noopener noreferrer" className="btn-secondary py-1.5 px-3 text-xs">
                        <Download size={12} /> Download
                      </a>
                    )}
                    {!clip.storage_url && (
                      <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-pill border border-border-default bg-bg-elevated text-text-muted text-[11px]">
                        Media expired — kept for analytics
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Publish Modal */}
      {publishingClip && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-bg-secondary border border-border-subtle w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-text-primary font-bold text-base">Queue Clip for Publishing</h3>
              <button onClick={() => setPublishingClip(null)} className="p-1.5 rounded-lg hover:bg-bg-hover text-text-secondary">
                <X size={18} />
              </button>
            </div>

            {accounts.length === 0 ? (
              <div className="p-4 rounded-xl bg-status-warning/10 border border-status-warning/20 text-xs text-status-warning space-y-2">
                <p className="font-semibold flex items-center gap-1.5"><AlertCircle size={14} /> No Connected Social Accounts</p>
                <p>Connect a YouTube, TikTok, Instagram, or Facebook account in Social Accounts before publishing.</p>
              </div>
            ) : (
              <form onSubmit={submitPublish} className="space-y-3">
                {publishError && (
                  <div className="p-2.5 rounded-xl bg-status-error/10 border border-status-error/20 text-status-error text-xs">
                    {publishError}
                  </div>
                )}
                <div>
                  <label className="block text-text-secondary text-xs mb-1">Target Account</label>
                  <select
                    value={selectedAccountId}
                    onChange={e => setSelectedAccountId(e.target.value)}
                    className="input-field text-sm"
                  >
                    {accounts.map(acc => (
                      <option key={acc.id} value={acc.id}>
                        {acc.account_name} ({acc.platform.replace('_', ' ')})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-text-secondary text-xs mb-1">Caption & Hashtags</label>
                  <textarea
                    rows={3}
                    value={caption}
                    onChange={e => setCaption(e.target.value)}
                    className="input-field text-sm"
                  />
                </div>
                <div className="flex gap-2 pt-2">
                  <button type="submit" disabled={isSubmitting} className="btn-primary flex-1 py-2.5 text-sm">
                    {isSubmitting ? 'Queuing...' : 'Queue Publish Job'}
                  </button>
                  <button type="button" onClick={() => setPublishingClip(null)} className="btn-secondary py-2.5 px-4 text-sm">
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
