import React, { useState } from 'react';
import { Search, Gamepad2, Twitch, Youtube, Plus, AlertCircle, RefreshCw } from 'lucide-react';
import { PageHeader, Section, Badge, EmptyState } from '../components/ui';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';

interface DiscoveredVideo {
  id: string;
  title: string;
  channel: string;
  platform: 'youtube' | 'twitch';
  duration: string;
  views: string;
  category: string;
  thumbnail_url?: string;
}

export function DiscoverPage() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('gaming');
  const [contentMode, setContentMode] = useState<'general' | 'gaming'>('gaming');
  const [gameTitle, setGameTitle] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [results, setResults] = useState<DiscoveredVideo[]>([]);
  const [error, setError] = useState<string | null>(null);
  const { user } = useAuth();

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!query.trim()) return;
    setIsSearching(true);
    setError(null);

    // Discovery is handled by the backend worker. This triggers a discovery job.
    try {
      const { error: jobError } = await supabase.from('processing_jobs').insert({
        owner_id: user!.id,
        source_video_url: query.trim(),
        source_title: `Discovery: ${query.trim()}`,
        engine: 'auto',
        content_mode: contentMode,
        game_title: contentMode === 'gaming' ? gameTitle.trim() || null : null,
        status: 'pending',
        progress: 0,
        clips_generated: 0,
      });

      if (jobError) throw jobError;
      setError(null);
      setResults([{
        id: '1',
        title: 'Job queued — backend worker will process this video',
        channel: 'Queued',
        platform: 'youtube',
        duration: '—',
        views: '—',
        category,
      }]);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to queue discovery job. Check your Supabase connection.');
    } finally {
      setIsSearching(false);
    }
  }

  const CATEGORIES = ['gaming', 'gta6', 'esports', 'fps', 'livestream', 'reaction'];

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto">
      <PageHeader
        title="Discover"
        subtitle="Find and queue videos for automatic clipping"
      />

      {/* Search Form */}
      <Section>
        <div className="card p-5">
          <form onSubmit={handleSearch} className="space-y-4">
            <div>
              <label className="block text-text-secondary text-xs font-medium mb-1.5 uppercase tracking-wider">Video URL or channel</label>
              <div className="flex gap-2">
                <input
                  type="url"
                  value={query}
                  onChange={e => setQuery(e.target.value)}
                  placeholder="Paste a public video URL from any supported platform"
                  className="input-field"
                />
                <button type="submit" disabled={isSearching} className="btn-primary shrink-0">
                  {isSearching
                    ? <RefreshCw size={18} className="animate-spin" />
                    : <Search size={18} />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-text-secondary text-xs font-medium mb-2 uppercase tracking-wider">Clip mode</label>
              <div className="flex gap-2">
                {(['gaming', 'general'] as const).map(mode => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setContentMode(mode)}
                    className={`px-4 py-2 rounded-pill text-sm font-medium capitalize transition-colors border ${
                      contentMode === mode
                        ? 'bg-brand-accent/[0.10] border-brand-accent text-brand-accent'
                        : 'bg-transparent border-border-strong/80 text-text-secondary hover:bg-bg-hover'
                    }`}
                  >
                    {mode === 'gaming' ? 'Gaming highlights' : 'General clips'}
                  </button>
                ))}
              </div>
            </div>

            {contentMode === 'gaming' && (
              <div>
                <label htmlFor="game-title" className="block text-text-secondary text-xs font-medium mb-1.5 uppercase tracking-wider">Game title (optional)</label>
                <input
                  id="game-title"
                  value={gameTitle}
                  onChange={e => setGameTitle(e.target.value)}
                  placeholder="e.g. Valorant, Fortnite, GTA 6"
                  className="input-field"
                />
              </div>
            )}

            {/* Category Filter */}
            <div>
              <label className="block text-text-secondary text-xs font-medium mb-2 uppercase tracking-wider">Category</label>
              <div className="flex flex-wrap gap-2">
                {CATEGORIES.map(cat => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`px-4 py-2 rounded-pill text-sm font-medium capitalize transition-colors border ${
                      category === cat
                        ? 'bg-brand-accent/[0.10] border-brand-accent text-brand-accent'
                        : 'bg-transparent border-border-strong/80 text-text-secondary hover:bg-bg-hover'
                    }`}
                  >
                    {cat === 'gta6' ? 'GTA 6' : cat}
                  </button>
                ))}
              </div>
            </div>
          </form>
        </div>
      </Section>

      {/* Info Cards */}
      <Section title="Supported Sources">
        <div className="grid grid-cols-2 gap-3 mb-4">
          <div className="card p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-red-500/10 flex items-center justify-center">
              <Youtube size={20} className="text-red-400" />
            </div>
            <div>
              <p className="text-text-primary font-semibold text-sm">YouTube</p>
              <p className="text-text-muted text-xs">Videos & VODs</p>
            </div>
          </div>
          <div className="card p-4 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-purple-500/10 flex items-center justify-center">
              <Twitch size={20} className="text-purple-400" />
            </div>
            <div>
              <p className="text-text-primary font-semibold text-sm">Twitch</p>
              <p className="text-text-muted text-xs">VODs and public links</p>
            </div>
          </div>
        </div>
        <div className="p-3 rounded-xl bg-status-info/10 border border-status-info/20 mb-3">
          <p className="text-status-info text-xs flex items-start gap-2">
            <Gamepad2 size={14} className="mt-0.5 shrink-0" />
            Gaming mode prioritizes clutch plays, eliminations, wins, fails, reactions and decisive moments. Public URLs are processed through yt-dlp or as direct video files; DRM/private content is not bypassed.
          </p>
        </div>
        <div className="p-3 rounded-xl bg-status-warning/10 border border-status-warning/20">
          <p className="text-status-warning text-xs flex items-start gap-2">
            <AlertCircle size={14} className="mt-0.5 shrink-0" />
            Only process videos you have rights to clip. CLIPVERSE respects platform terms of service and content permissions.
          </p>
        </div>
      </Section>

      {error && (
        <div className="p-3 rounded-xl bg-status-error/10 border border-status-error/20 mb-4 flex items-start gap-2">
          <AlertCircle size={14} className="text-status-error mt-0.5 shrink-0" />
          <p className="text-status-error text-sm">{error}</p>
        </div>
      )}

      {results.length > 0 && (
        <Section title="Queued">
          {results.map(r => (
            <div key={r.id} className="card p-4 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-status-success/10 flex items-center justify-center">
                <Gamepad2 size={18} className="text-status-success" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-text-primary text-sm font-medium truncate">{r.title}</p>
                <p className="text-text-muted text-xs capitalize">{r.category}</p>
              </div>
              <Badge variant="success">Queued</Badge>
            </div>
          ))}
        </Section>
      )}

      {results.length === 0 && !isSearching && (
        <EmptyState
          icon={<Search size={24} className="text-text-muted" />}
          title="Discover Videos"
          description="Paste a YouTube or Twitch VOD URL above to queue it for AI clipping. The backend worker processes it 24/7."
        />
      )}
    </div>
  );
}
