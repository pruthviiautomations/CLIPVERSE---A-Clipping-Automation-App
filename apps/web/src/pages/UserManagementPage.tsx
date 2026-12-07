import React, { useCallback, useEffect, useState } from 'react';
import {
  Users, Plus, Shield, User, Ban, Mail, CheckCircle2, AlertCircle,
  Scissors, Send, Film, RotateCcw, Clock, X
} from 'lucide-react';
import { PageHeader, Section, Badge, EmptyState, LoadingSpinner, StatCard } from '../components/ui';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';

/** Shape returned by the admin_user_usage() SQL function (0002 migration). */
interface UsageRow {
  user_id: string;
  email: string;
  display_name: string | null;
  role: 'super_admin' | 'creator';
  is_active: boolean;
  created_at: string;
  last_sign_in_at: string | null;
  jobs_total: number;
  jobs_completed: number;
  jobs_failed: number;
  clips_total: number;
  published_total: number;
  youtube_shorts: number;
  tiktok: number;
  instagram_reels: number;
  facebook_reels: number;
}

interface PlatformTotals {
  total_users: number;
  active_users: number;
  total_clips: number;
  total_published: number;
  youtube_shorts: number;
  tiktok: number;
  instagram_reels: number;
  facebook_reels: number;
}

type PendingAction = { userId: string; email: string; action: 'suspend' | 'reactivate' } | null;

const PLATFORMS = [
  { key: 'youtube_shorts', label: 'YT Shorts', color: 'text-status-error' },
  { key: 'tiktok', label: 'TikTok', color: 'text-brand-cyan' },
  { key: 'instagram_reels', label: 'IG Reels', color: 'text-brand-pink' },
  { key: 'facebook_reels', label: 'FB Reels', color: 'text-brand-blue' },
] as const;

function PlatformChips({ user }: { user: UsageRow }) {
  const active = PLATFORMS.filter(platform => user[platform.key] > 0);

  if (active.length === 0) {
    return <span className="text-text-disabled text-xs">No published posts yet</span>;
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {active.map(platform => (
        <span
          key={platform.key}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-bg-elevated border border-border-subtle text-[11px]"
        >
          <span className={platform.color}>●</span>
          <span className="text-text-secondary">{platform.label}</span>
          <span className="text-text-primary font-semibold">{user[platform.key]}</span>
        </span>
      ))}
    </div>
  );
}

export function UserManagementPage() {
  const [users, setUsers] = useState<UsageRow[]>([]);
  const [totals, setTotals] = useState<PlatformTotals | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [showInvite, setShowInvite] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'creator' | 'super_admin'>('creator');
  const [isSending, setIsSending] = useState(false);
  const [inviteResult, setInviteResult] = useState<{ success?: string; error?: string } | null>(null);

  const [pendingAction, setPendingAction] = useState<PendingAction>(null);
  const [isActing, setIsActing] = useState(false);
  const [actionNotice, setActionNotice] = useState<{ type: 'success' | 'warning'; text: string } | null>(null);

  const { user } = useAuth();

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);

    const [usageRes, totalsRes] = await Promise.all([
      supabase.rpc('admin_user_usage'),
      supabase.rpc('admin_platform_totals'),
    ]);

    if (usageRes.error) {
      setLoadError(
        usageRes.error.message.includes('function')
          ? 'Usage reporting is unavailable. Run supabase/migrations/0002_public_access_and_admin_controls.sql in your Supabase project.'
          : usageRes.error.message
      );
      setUsers([]);
    } else {
      setUsers((usageRes.data ?? []) as UsageRow[]);
    }

    if (!totalsRes.error && Array.isArray(totalsRes.data) && totalsRes.data.length > 0) {
      setTotals(totalsRes.data[0] as PlatformTotals);
    }

    setIsLoading(false);
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  async function sendInvite(e: React.FormEvent) {
    e.preventDefault();
    if (!inviteEmail) return;
    setIsSending(true);
    setInviteResult(null);

    const { error } = await supabase.functions.invoke('invite-user', {
      body: { email: inviteEmail, role: inviteRole, invitedBy: user!.id },
    });

    if (error) {
      setInviteResult({
        error: error.message || 'Failed to send invite. Deploy the invite-user Edge Function first.',
      });
    } else {
      setInviteResult({ success: `Invite sent to ${inviteEmail}` });
      setInviteEmail('');
      fetchData();
    }
    setIsSending(false);
  }

  async function applyAction() {
    if (!pendingAction) return;
    setIsActing(true);
    setActionNotice(null);

    const suspend = pendingAction.action === 'suspend';

    // Preferred path: the Edge Function also bans the account at the auth level,
    // invalidating tokens that are already issued.
    const { error } = await supabase.functions.invoke('admin-user-actions', {
      body: { userId: pendingAction.userId, action: pendingAction.action },
    });

    if (!error) {
      setActionNotice({
        type: 'success',
        text: suspend ? 'Access revoked — session invalidated.' : 'Access restored.',
      });
    } else {
      // Fallback: a direct profile update still blocks every row through RLS.
      const { error: profileError } = await supabase
        .from('profiles')
        .update({ is_active: !suspend })
        .eq('id', pendingAction.userId);

      if (profileError) {
        setActionNotice({ type: 'warning', text: profileError.message });
      } else {
        setActionNotice({
          type: 'warning',
          text: suspend
            ? 'Access revoked via database policy. Deploy the admin-user-actions Edge Function to also invalidate existing sessions.'
            : 'Access restored via database policy.',
        });
      }
    }

    setIsActing(false);
    setPendingAction(null);
    fetchData();
  }

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto">
      <PageHeader
        title="Users & Usage"
        subtitle="Manage access and see what each Creator produced"
        action={
          <button onClick={() => setShowInvite(!showInvite)} className="btn-primary py-2 px-4 text-sm">
            <Plus size={16} /> Invite User
          </button>
        }
      />

      {/* Platform totals */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-5">
        <StatCard label="Total Users" value={totals?.total_users ?? users.length} icon={<Users size={16} />} color="purple" />
        <StatCard label="Active" value={totals?.active_users ?? users.filter(u => u.is_active).length} icon={<CheckCircle2 size={16} />} color="green" />
        <StatCard label="Clips Generated" value={totals?.total_clips ?? 0} icon={<Scissors size={16} />} color="blue" />
        <StatCard label="Published" value={totals?.total_published ?? 0} icon={<Send size={16} />} color="orange" />
      </div>

      {/* Platform-wide distribution */}
      {totals && totals.total_published > 0 && (
        <div className="card p-4 mb-5">
          <p className="text-text-secondary text-xs uppercase tracking-wider font-semibold mb-3">Platform distribution (all creators)</p>
          <div className="flex flex-wrap gap-2">
            {PLATFORMS.map(platform => (
              <span key={platform.key} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-bg-elevated border border-border-subtle text-xs">
                <span className={platform.color}>●</span>
                <span className="text-text-secondary">{platform.label}</span>
                <span className="text-text-primary font-semibold">{totals[platform.key]}</span>
              </span>
            ))}
          </div>
        </div>
      )}

      {actionNotice && (
        <div className={`p-3 rounded-xl mb-4 flex items-start gap-2 border ${
          actionNotice.type === 'success'
            ? 'bg-status-success/10 border-status-success/20'
            : 'bg-status-warning/10 border-status-warning/20'
        }`}>
          {actionNotice.type === 'success'
            ? <CheckCircle2 size={15} className="text-status-success shrink-0 mt-0.5" />
            : <AlertCircle size={15} className="text-status-warning shrink-0 mt-0.5" />}
          <p className={`text-xs ${actionNotice.type === 'success' ? 'text-status-success' : 'text-status-warning'}`}>
            {actionNotice.text}
          </p>
        </div>
      )}

      {/* Invite Form */}
      {showInvite && (
        <Section>
          <div className="card p-5">
            <h3 className="text-text-primary font-semibold mb-4 flex items-center gap-2">
              <Mail size={16} className="text-brand-purple-light" /> Invite New User
            </h3>
            {inviteResult?.error && (
              <div className="p-3 rounded-xl bg-status-error/10 border border-status-error/20 mb-4 flex items-start gap-2">
                <AlertCircle size={14} className="text-status-error mt-0.5" />
                <p className="text-status-error text-sm">{inviteResult.error}</p>
              </div>
            )}
            {inviteResult?.success && (
              <div className="p-3 rounded-xl bg-status-success/10 border border-status-success/20 mb-4">
                <p className="text-status-success text-sm">{inviteResult.success}</p>
              </div>
            )}
            <form onSubmit={sendInvite} className="space-y-3">
              <input type="email" value={inviteEmail} onChange={e => setInviteEmail(e.target.value)}
                placeholder="user@example.com" className="input-field" />
              <select value={inviteRole} onChange={e => setInviteRole(e.target.value as 'creator' | 'super_admin')} className="input-field">
                <option value="creator">Creator</option>
                <option value="super_admin">Super Admin</option>
              </select>
              <div className="p-3 bg-status-warning/10 rounded-xl border border-status-warning/20">
                <p className="text-status-warning text-xs">
                  Invites require the invite-user Edge Function. With public signup enabled, users can also register themselves.
                </p>
              </div>
              <div className="flex gap-2">
                <button type="submit" disabled={isSending} className="btn-primary flex-1">
                  {isSending ? 'Sending...' : 'Send Invite'}
                </button>
                <button type="button" onClick={() => setShowInvite(false)} className="btn-secondary flex-1">Cancel</button>
              </div>
            </form>
          </div>
        </Section>
      )}

      {loadError && (
        <div className="p-3 rounded-xl bg-status-warning/10 border border-status-warning/20 mb-4 flex items-start gap-2">
          <AlertCircle size={15} className="text-status-warning shrink-0 mt-0.5" />
          <p className="text-status-warning text-xs">{loadError}</p>
        </div>
      )}

      {/* Users List */}
      {isLoading ? (
        <div className="flex justify-center py-16"><LoadingSpinner size="lg" /></div>
      ) : users.length === 0 ? (
        <EmptyState
          icon={<Users size={24} className="text-text-muted" />}
          title="No Users Yet"
          description="Creators appear here as soon as they register or accept an invite."
        />
      ) : (
        <div className="space-y-3">
          {users.map(u => (
            <div key={u.user_id} className={`card p-4 ${u.is_active ? '' : 'opacity-70 border-status-error/30'}`}>
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-brand-purple/10 flex items-center justify-center shrink-0">
                  {u.role === 'super_admin'
                    ? <Shield size={18} className="text-brand-purple-light" />
                    : <User size={18} className="text-text-secondary" />}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                    <p className="text-text-primary font-semibold text-sm truncate">
                      {u.display_name || u.email}
                    </p>
                    <Badge variant={u.role === 'super_admin' ? 'info' : 'default'}>
                      {u.role === 'super_admin' ? 'Super Admin' : 'Creator'}
                    </Badge>
                    {!u.is_active && <Badge variant="error">Access revoked</Badge>}
                    {u.user_id === user?.id && <Badge variant="success">You</Badge>}
                  </div>
                  <p className="text-text-muted text-xs truncate">{u.email}</p>

                  <div className="flex items-center gap-3 mt-2 text-xs flex-wrap">
                    <span className="inline-flex items-center gap-1 text-text-secondary">
                      <Scissors size={12} className="text-brand-purple-light" />
                      <span className="text-text-primary font-semibold">{u.clips_total}</span> clips
                    </span>
                    <span className="inline-flex items-center gap-1 text-text-secondary">
                      <Film size={12} className="text-brand-blue" />
                      <span className="text-text-primary font-semibold">{u.jobs_total}</span> jobs
                    </span>
                    <span className="inline-flex items-center gap-1 text-text-secondary">
                      <Send size={12} className="text-status-success" />
                      <span className="text-text-primary font-semibold">{u.published_total}</span> published
                    </span>
                    <span className="inline-flex items-center gap-1 text-text-muted">
                      <Clock size={12} />
                      {u.last_sign_in_at
                        ? `Last seen ${new Date(u.last_sign_in_at).toLocaleDateString()}`
                        : 'Never signed in'}
                    </span>
                  </div>

                  <div className="mt-2">
                    <PlatformChips user={u} />
                  </div>
                </div>

                {u.user_id !== user?.id && (
                  <button
                    onClick={() => {
                      setActionNotice(null);
                      setPendingAction({
                        userId: u.user_id,
                        email: u.email,
                        action: u.is_active ? 'suspend' : 'reactivate',
                      });
                    }}
                    className={`p-2 rounded-lg transition-colors shrink-0 ${
                      u.is_active
                        ? 'hover:bg-status-warning/10 text-text-muted hover:text-status-warning'
                        : 'bg-status-success/10 text-status-success hover:bg-status-success/20'
                    }`}
                    aria-label={u.is_active ? `Revoke access for ${u.email}` : `Restore access for ${u.email}`}
                  >
                    {u.is_active ? <Ban size={15} /> : <RotateCcw size={15} />}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Confirmation */}
      {pendingAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70" role="dialog" aria-modal="true">
          <div className="card-elevated w-full max-w-sm p-5">
            <div className="flex items-start justify-between mb-3">
              <h3 className="text-text-primary font-semibold">
                {pendingAction.action === 'suspend' ? 'Revoke access?' : 'Restore access?'}
              </h3>
              <button
                onClick={() => setPendingAction(null)}
                className="p-1 rounded-lg text-text-muted hover:text-text-primary hover:bg-bg-hover"
                aria-label="Cancel"
              >
                <X size={16} />
              </button>
            </div>
            <p className="text-text-secondary text-sm leading-relaxed mb-5">
              {pendingAction.action === 'suspend' ? (
                <>
                  <span className="text-text-primary font-medium">{pendingAction.email}</span> will be signed out and
                  lose access to all clips, jobs and analytics. Their data is kept and can be restored later.
                </>
              ) : (
                <>
                  <span className="text-text-primary font-medium">{pendingAction.email}</span> will be able to sign in
                  and resume using CLIPVERSE.
                </>
              )}
            </p>
            <div className="flex gap-2">
              <button
                onClick={applyAction}
                disabled={isActing}
                className={pendingAction.action === 'suspend' ? 'btn-danger flex-1' : 'btn-primary flex-1'}
              >
                {isActing ? 'Working...' : (pendingAction.action === 'suspend' ? 'Revoke Access' : 'Restore Access')}
              </button>
              <button onClick={() => setPendingAction(null)} className="btn-secondary flex-1" disabled={isActing}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
