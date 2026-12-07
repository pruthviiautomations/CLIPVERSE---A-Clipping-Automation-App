import React, { useEffect, useState } from 'react';
import { Plus, Radio, Trash2, Power, Youtube, AlertCircle, CheckCircle } from 'lucide-react';
import { PageHeader, Section, Badge, EmptyState, LoadingSpinner } from '../components/ui';
import { supabase, Database } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';

type Source = Database['public']['Tables']['video_sources']['Row'];

export function SourcesPage() {
  const [sources, setSources] = useState<Source[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ name: '', url: '', source_type: 'youtube_channel', category: 'gaming', auto_discover: true, discovery_frequency_hours: 6 });
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { user } = useAuth();

  useEffect(() => {
    fetchSources();
  }, []);

  async function fetchSources() {
    setIsLoading(true);
    const { data } = await supabase.from('video_sources').select('*').order('created_at', { ascending: false });
    setSources((data || []) as Source[]);
    setIsLoading(false);
  }

  async function addSource(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name || !form.url) { setError('Name and URL are required.'); return; }
    setIsSaving(true);
    setError(null);
    const { error: err } = await supabase.from('video_sources').insert({
      owner_id: user!.id,
      name: form.name,
      url: form.url,
      source_type: form.source_type as Source['source_type'],
      category: form.category,
      auto_discover: form.auto_discover,
      discovery_frequency_hours: form.discovery_frequency_hours,
      is_active: true,
    });
    if (err) { setError(err.message); setIsSaving(false); return; }
    setShowAdd(false);
    setForm({ name: '', url: '', source_type: 'youtube_channel', category: 'gaming', auto_discover: true, discovery_frequency_hours: 6 });
    fetchSources();
    setIsSaving(false);
  }

  async function toggleSource(id: string, isActive: boolean) {
    await supabase.from('video_sources').update({ is_active: !isActive }).eq('id', id);
    setSources(prev => prev.map(s => s.id === id ? { ...s, is_active: !isActive } : s));
  }

  async function deleteSource(id: string) {
    if (!confirm('Delete this source? Existing jobs will not be affected.')) return;
    await supabase.from('video_sources').delete().eq('id', id);
    setSources(prev => prev.filter(s => s.id !== id));
  }

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto">
      <PageHeader
        title="Video Sources"
        subtitle="Configure channels and URLs for automatic video discovery"
        action={
          <button onClick={() => setShowAdd(!showAdd)} className="btn-primary py-2 px-4 text-sm">
            <Plus size={16} /> Add Source
          </button>
        }
      />

      {/* Add Form */}
      {showAdd && (
        <Section>
          <div className="card p-5">
            <h3 className="text-text-primary font-semibold mb-4">New Video Source</h3>
            {error && (
              <div className="flex items-center gap-2 p-3 rounded-xl bg-status-error/10 border border-status-error/20 mb-4">
                <AlertCircle size={14} className="text-status-error" />
                <p className="text-status-error text-sm">{error}</p>
              </div>
            )}
            <form onSubmit={addSource} className="space-y-3">
              <input type="text" placeholder="Source name (e.g. Pewdiepie)" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} className="input-field" />
              <input type="url" placeholder="Channel or video URL" value={form.url} onChange={e => setForm(f => ({ ...f, url: e.target.value }))} className="input-field" />
              <div className="grid grid-cols-2 gap-3">
                <select value={form.source_type} onChange={e => setForm(f => ({ ...f, source_type: e.target.value }))} className="input-field">
                  <option value="youtube_channel">YouTube Channel</option>
                  <option value="twitch_channel">Twitch Channel</option>
                  <option value="direct_url">Direct URL</option>
                </select>
                <select value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))} className="input-field">
                  <option value="gaming">Gaming</option>
                  <option value="gta6">GTA 6</option>
                  <option value="esports">Esports</option>
                  <option value="fps">FPS</option>
                  <option value="livestream">Livestream</option>
                </select>
              </div>
              <div className="flex items-center justify-between p-3 bg-bg-elevated rounded-xl">
                <div>
                  <p className="text-text-primary text-sm font-medium">Auto-discover new videos</p>
                  <p className="text-text-muted text-xs">Every {form.discovery_frequency_hours} hours</p>
                </div>
                <button type="button" onClick={() => setForm(f => ({ ...f, auto_discover: !f.auto_discover }))}
                  className={`w-10 h-5 rounded-full transition-colors ${form.auto_discover ? 'bg-brand-accent' : 'bg-bg-hover'}`}>
                  <div className={`w-4 h-4 rounded-full bg-white shadow transition-transform mx-0.5 ${form.auto_discover ? 'translate-x-5' : 'translate-x-0'}`} />
                </button>
              </div>
              <div className="flex gap-2 mt-2">
                <button type="submit" disabled={isSaving} className="btn-primary flex-1">
                  {isSaving ? 'Saving...' : 'Add Source'}
                </button>
                <button type="button" onClick={() => setShowAdd(false)} className="btn-secondary flex-1">Cancel</button>
              </div>
            </form>
          </div>
        </Section>
      )}

      {/* Sources List */}
      {isLoading ? (
        <div className="flex justify-center py-16"><LoadingSpinner size="lg" /></div>
      ) : sources.length === 0 ? (
        <EmptyState
          icon={<Radio size={24} className="text-text-muted" />}
          title="No Sources Configured"
          description="Add your first video source to begin automated discovery and clipping."
          action={<button onClick={() => setShowAdd(true)} className="btn-primary">Add Source</button>}
        />
      ) : (
        <div className="space-y-3">
          {sources.map(source => (
            <div key={source.id} className="card p-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-bg-elevated flex items-center justify-center shrink-0 mt-0.5">
                  <Youtube size={18} className="text-red-400" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <p className="text-text-primary font-semibold text-sm truncate">{source.name}</p>
                    <Badge variant={source.is_active ? 'success' : 'default'}>{source.is_active ? 'Active' : 'Paused'}</Badge>
                  </div>
                  <p className="text-text-muted text-xs truncate mb-1">{source.url}</p>
                  <div className="flex items-center gap-3">
                    <span className="text-text-secondary text-xs capitalize">{source.source_type.replace('_', ' ')}</span>
                    <span className="text-text-muted text-xs">·</span>
                    <span className="text-text-secondary text-xs capitalize">{source.category}</span>
                    {source.auto_discover && (
                      <>
                        <span className="text-text-muted text-xs">·</span>
                        <span className="text-status-success text-xs flex items-center gap-1"><CheckCircle size={10} /> Auto every {source.discovery_frequency_hours}h</span>
                      </>
                    )}
                  </div>
                </div>
                <div className="flex gap-1 shrink-0">
                  <button onClick={() => toggleSource(source.id, source.is_active)}
                    className="p-2 rounded-lg hover:bg-bg-hover text-text-muted hover:text-text-primary transition-colors">
                    <Power size={16} className={source.is_active ? 'text-status-success' : ''} />
                  </button>
                  <button onClick={() => deleteSource(source.id)}
                    className="p-2 rounded-lg hover:bg-status-error/10 text-text-muted hover:text-status-error transition-colors">
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
