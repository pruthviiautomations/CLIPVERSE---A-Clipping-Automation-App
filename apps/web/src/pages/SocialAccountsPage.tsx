import React, { useEffect, useState } from 'react';
import { Share2, Plus, Trash2, CheckCircle, AlertCircle, ExternalLink } from 'lucide-react';
import { PageHeader, Section, Badge, EmptyState, LoadingSpinner } from '../components/ui';
import { supabase, Database } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';

type SocialAccount = Database['public']['Tables']['social_accounts']['Row'];

const PLATFORM_INFO = {
  youtube_shorts: { label: 'YouTube Shorts', color: 'text-red-400', bg: 'bg-red-500/10', instructions: 'Connect your Google account to publish YouTube Shorts.', docsUrl: 'https://developers.google.com/youtube/v3' },
  tiktok:         { label: 'TikTok',          color: 'text-pink-400', bg: 'bg-pink-500/10', instructions: 'Connect via TikTok Content Posting API. Requires TikTok for Business.', docsUrl: 'https://developers.tiktok.com' },
  instagram_reels:{ label: 'Instagram Reels', color: 'text-purple-400', bg: 'bg-purple-500/10', instructions: 'Connect via Meta Graph API. Requires Instagram Professional account.', docsUrl: 'https://developers.facebook.com/docs/instagram-api' },
  facebook_reels: { label: 'Facebook Reels',  color: 'text-blue-400', bg: 'bg-blue-500/10', instructions: 'Connect via Meta Graph API. Requires Facebook Page access.', docsUrl: 'https://developers.facebook.com' },
};

export function SocialAccountsPage() {
  const [accounts, setAccounts] = useState<SocialAccount[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showInfo, setShowInfo] = useState<string | null>(null);
  const [connectError, setConnectError] = useState<string | null>(null);
  const [connectingPlatform, setConnectingPlatform] = useState<string | null>(null);
  const { user } = useAuth();

  useEffect(() => { fetchAccounts(); }, []);

  async function fetchAccounts() {
    setIsLoading(true);
    const { data } = await supabase.from('social_accounts').select('*').order('created_at', { ascending: false });
    setAccounts((data || []) as SocialAccount[]);
    setIsLoading(false);
  }

  async function startOAuth(platform: string) {
    setConnectingPlatform(platform);
    setConnectError(null);
    try {
      const { data, error } = await supabase.functions.invoke('oauth-connect', {
        body: { platform, userId: user?.id },
      });
      if (error || data?.error || !data?.authUrl) {
        setShowInfo(platform);
        setConnectError(error?.message || data?.error || `OAuth credentials for ${platform.replace('_', ' ')} are not configured yet. Add them in Connections.`);
      } else {
        window.open(data.authUrl, '_blank', 'noopener,noreferrer');
      }
    } catch {
      setShowInfo(platform);
      setConnectError('OAuth edge function unavailable. Configure credentials in Connections first.');
    } finally {
      setConnectingPlatform(null);
    }
  }

  async function disconnectAccount(id: string) {
    if (!confirm('Disconnect this account? Existing scheduled posts will fail.')) return;
    await supabase.from('social_accounts').delete().eq('id', id);
    setAccounts(prev => prev.filter(a => a.id !== id));
  }

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto">
      <PageHeader title="Social Accounts" subtitle="Connect platforms for automated publishing" />

      {/* Platform Connect Cards */}
      <Section title="Available Platforms">
        <div className="grid grid-cols-1 gap-3 mb-6">
          {Object.entries(PLATFORM_INFO).map(([platform, info]) => {
            const connected = accounts.filter(a => a.platform === platform);
            return (
              <div key={platform} className="card p-4">
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-xl ${info.bg} flex items-center justify-center shrink-0`}>
                    <Share2 size={18} className={info.color} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <p className="text-text-primary font-semibold text-sm">{info.label}</p>
                      {connected.length > 0
                        ? <Badge variant="success">{connected.length} connected</Badge>
                        : <Badge variant="default">Not connected</Badge>}
                    </div>
                    <p className="text-text-muted text-xs line-clamp-1">{info.instructions}</p>
                  </div>
                  <div className="flex gap-2 shrink-0">
                    <button onClick={() => setShowInfo(showInfo === platform ? null : platform)}
                      className="p-2 rounded-lg bg-status-info/10 text-status-info hover:bg-status-info/20 transition-colors">
                      <AlertCircle size={15} />
                    </button>
                    <button
                      onClick={() => startOAuth(platform)}
                      disabled={connectingPlatform === platform}
                      className="btn-primary py-1.5 px-3 text-xs"
                    >
                      <Plus size={14} /> {connectingPlatform === platform ? 'Connecting...' : 'Connect'}
                    </button>
                  </div>
                </div>

                {/* OAuth Instructions panel */}
                {showInfo === platform && (
                  <div className="mt-3 p-3 rounded-xl bg-bg-elevated border border-border-subtle">
                    <p className="text-text-secondary text-xs leading-relaxed mb-3">{info.instructions}</p>
                    {connectError && (
                      <div className="p-2 rounded-lg bg-status-error/10 border border-status-error/20 mb-2">
                        <p className="text-status-error text-xs">{connectError}</p>
                      </div>
                    )}
                    <div className="p-2 rounded-lg bg-status-warning/10 border border-status-warning/20 mb-3">
                      <p className="text-status-warning text-xs">
                        OAuth connection requires backend configuration. Add your platform API credentials in
                        Connections, then OAuth flows will be enabled.
                      </p>
                    </div>
                    <a href={info.docsUrl} target="_blank" rel="noopener noreferrer"
                      className="flex items-center gap-1.5 text-xs text-brand-blue hover:underline">
                      <ExternalLink size={12} /> View API Documentation
                    </a>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </Section>

      {/* Connected Accounts */}
      {isLoading ? (
        <div className="flex justify-center py-8"><LoadingSpinner /></div>
      ) : accounts.length > 0 && (
        <Section title="Connected Accounts">
          <div className="space-y-3">
            {accounts.map(account => {
              const info = PLATFORM_INFO[account.platform as keyof typeof PLATFORM_INFO];
              return (
                <div key={account.id} className="card p-4 flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-xl ${info?.bg || 'bg-bg-elevated'} flex items-center justify-center shrink-0`}>
                    <Share2 size={18} className={info?.color || 'text-text-secondary'} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-text-primary font-semibold text-sm">{account.account_name}</p>
                    <p className="text-text-muted text-xs capitalize">{account.platform.replace('_', ' ')} · {account.account_id}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge variant={account.is_active ? 'success' : 'warning'}>{account.is_active ? 'Active' : 'Expired'}</Badge>
                    <button onClick={() => disconnectAccount(account.id)} className="p-2 rounded-lg hover:bg-status-error/10 text-text-muted hover:text-status-error transition-colors">
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </Section>
      )}

      {!isLoading && accounts.length === 0 && (
        <EmptyState
          icon={<Share2 size={24} className="text-text-muted" />}
          title="No Accounts Connected"
          description="Connect your social media accounts to enable automated publishing."
        />
      )}
    </div>
  );
}
