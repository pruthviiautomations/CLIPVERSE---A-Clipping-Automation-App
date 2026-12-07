import React, { useCallback, useEffect, useState } from 'react';
import {
  Users, Plus, Shield, User, Ban, Mail, CheckCircle2, AlertCircle,
  Scissors, Send, Film, RotateCcw, Clock, X, HardDrive
} from 'lucide-react';
import { PageHeader, Section, Badge, EmptyState, LoadingSpinner, StatCard } from '../components/ui';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';

/** Shape returned by the admin_user_usage() SQL function (0002 migration). */
interface UsageRow {
  user_id: string;
  email: string;
  display_name: string | null;
  role: 'admin' | 'creator';
  is_active: boolean;
  created_at: string;
  last_sign_in_at: string | null;
  jobs_total: number;
  jobs_completed: number;
  jobs_failed: number;
  clips_total: number;
  published_total: number;
  storage_bytes: number;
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

/** Supabase Free plan: 1 GB of file storage, enforced by migration 0003. */
interface StorageUsage {
  used_bytes: number;
  budget_bytes: number;
  object_count: number;
  retention_days: number;
}

function formatMb(bytes: number): string {
  const mb = bytes / (1024 * 1024);
  if (mb >= 1024) return `${(mb / 1024).toFixed(2)} GB`;
  if (mb >= 10) return `${Math.round(mb)} MB`;
  return `${mb.toFixed(1)} MB`;
}

type PendingAction =
  | { userId: string; email: string; action: 'suspend' | 'reactivate' | 'promote' | 'demote' }
  | null;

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
  const [storage, setStorage] = useState<StorageUsage | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [showInvite, setShowInvite] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'creator' | 'admin'>('creator');
  const [isSending, setIsSending] = useState(false);
  const [inviteResult, setInviteResult] = useState<{ success?: string; error?: string } | null>(null);

  const [pendingAction, setPendingAction] = useState<PendingAction>(null);
  const [isActing, setIsActing] = useState(false);
  const [actionNotice, setActionNotice] = useState<{ type: 'success' | 'warning'; text: string } | null>(null);

  const { user } = useAuth();

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);

    const [usageRes, totalsRes, storageRes] = await Promise.all([
      supabase.rpc('admin_user_usage'),
      supabase.rpc('admin_platform_totals'),
      supabase.rpc('admin_storage_usage'),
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

    if (!storageRes.error && Array.isArray(storageRes.data) && storageRes.data.length > 0) {
      setStorage(storageRes.data[0] as StorageUsage);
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

    // Promotion/demotion is a plain profile update: the database trigger allows
    // any active admin to change roles, and refuses to demote the last one.
    if (pendingAction.action === 'promote' || pendingAction.action === 'demote') {
      const nextRole = pendingAction.action === 'promote' ? 'admin' : 'creator';
      const { error } = await supabase
        .from('profiles')
        .update({ role: nextRole })
        .eq('id', pendingAction.userId);

      if (error) {
        setActionNotice({ type: 'warning', text: error.message });
      } else {
        setActionNotice({
          type: 'success',
          text:
            nextRole === 'admin'
              ? `${pendingAction.email} is now an admin. They can sign in on another device and see every creator's stats.`
              : `${pendingAction.email} is now a Creator.`,
        });
      }

      setIsActing(false);
      setPendingAction(null);
      fetchData();
      return;
    }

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
        subtitle="Promote admins, control access, and see what each creator produced"
        action={
          <button onClick={() => setShowInvite(!showInvite)} className="btn-primary py-2 px-4 text-sm">
            <Plus size={16} /> Invite User
          </button>
        }
      />

      {/* Platform totals */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
        <StatCard label="Total users" value={totals?.total_users ?? users.length} hint="Registered creators" accent />
        <StatCard label="Active" value={totals?.active_users ?? users.filter(u => u.is_active).length} hint="May sign in" />
        <StatCard label="Clips generated" value={totals?.total_clips ?? 0} hint="All creators" />
        <StatCard label="Published" value={totals?.total_published ?? 0} hint="Live posts" />
      </div>

      {/* Free-plan storage meter */}
      {storage && (
        <div className="card p-4 mb-4">
          <div className="flex items-center justify-between gap-3 mb-2">
            <p className="label-caps flex items-center gap-2">
              <HardDrive size={13} className="text-brand-accent" />
              Clip storage
            </p>
            <p className="text-xs text-text-secondary">
              <span className="text-text-primary font-semibold">{formatMb(storage.used_bytes)}</span>
              {' / '}
              {formatMb(storage.budget_bytes)}
            </p>
          </div>
          <div className="h-2 rounded-pill bg-bg-elevated overflow-hidden">
            <div
              className={`h-full rounded-pill transition-all ${
                storage.used_bytes / storage.budget_bytes > 0.9
                  ? 'bg-status-error'
                  : storage.used_bytes / storage.budget_bytes > 0.7
                    ? 'bg-status-warning'
                    : 'bg-brand-accent'
              }`}
              style={{ width: `${Math.min(100, Math.round((storage.used_bytes / storage.budget_bytes) * 100))}%` }}
            />
          </div>
          <p className="text-text-muted text-[11px] mt-2">
            {storage.object_count} media files · media auto-expires after {storage.retention_days} days.
            Uploads are rejected before the free 1 GB limit is reached.
          </p>
        </div>
      )}

      {/* Platform-wide distribution */}
      {totals && totals.total_published > 0 && (
        <div className="card p-4 mb-4">
          <p className="label-caps mb-3">Platform distribution · all creators</p>
          <div className="flex flex-wrap gap-2">
            {PLATFORMS.map(platform => (
              <span key={platform.key} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-pill bg-bg-elevated border border-border-subtle text-xs">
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
              <Mail size={16} className="text-brand-accent-soft" /> Invite New User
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
              <select value={inviteRole} onChange={e => setInviteRole(e.target.value as 'creator' | 'admin')} className="input-field">
                <option value="creator">Creator</option>
                <option value="admin">Admin</option>
              </select>
              <div className="p-3 bg-status-warning/10 rounded-xl border border-status-warning/20">
                <p className="text-status-warning text-xs">
                  Invites require the invite-user Edge Function. With public signup enabled, anyone can also register
                  themselves, and existing creators can be promoted with the shield icon.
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
                <div className="w-10 h-10 rounded-xl bg-brand-accent/10 flex items-center justify-center shrink-0">
                  {u.role === 'admin'
                    ? <Shield size={18} className="text-brand-accent-soft" />
                    : <User size={18} className="text-text-secondary" />}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                    <p className="text-text-primary font-semibold text-sm truncate">
                      {u.display_name || u.email}
                    </p>
                    <Badge variant={u.role === 'admin' ? 'info' : 'default'}>
                      {u.role === 'admin' ? 'Admin' : 'Creator'}
                    </Badge>
                    {!u.is_active && <Badge variant="error">Access revoked</Badge>}
                    {u.user_id === user?.id && <Badge variant="success">You</Badge>}
                  </div>
                  <p className="text-text-muted text-xs truncate">{u.email}</p>

                  <div className="flex items-center gap-3 mt-2 text-xs flex-wrap">
                    <span className="inline-flex items-center gap-1 text-text-secondary">
                      <Scissors size={12} className="text-brand-accent-soft" />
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
                    <span className="inline-flex items-center gap-1 text-text-secondary">
                      <HardDrive size={12} className="text-brand-accent" />
                      <span className="text-text-primary font-semibold">{formatMb(u.storage_bytes || 0)}</span>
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
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => {
                        setActionNotice(null);
                        setPendingAction({
                          userId: u.user_id,
                          email: u.email,
                          action: u.role === 'admin' ? 'demote' : 'promote',
                        });
                      }}
                      className="p-2 rounded-full transition-colors text-text-muted hover:text-brand-accent hover:bg-brand-accent/10"
                      aria-label={u.role === 'admin' ? `Make ${u.email} a Creator` : `Make ${u.email} an admin`}
                      title={u.role === 'admin' ? 'Make Creator' : 'Make admin'}
                    >
                      <Shield size={15} />
                    </button>
                    <button
                      onClick={() => {
                        setActionNotice(null);
                        setPendingAction({
                          userId: u.user_id,
                          email: u.email,
                          action: u.is_active ? 'suspend' : 'reactivate',
                        });
                      }}
                      className={`p-2 rounded-full transition-colors ${
                        u.is_active
                          ? 'hover:bg-status-warning/10 text-text-muted hover:text-status-warning'
                          : 'bg-status-success/10 text-status-success hover:bg-status-success/20'
                      }`}
                      aria-label={u.is_active ? `Revoke access for ${u.email}` : `Restore access for ${u.email}`}
                      title={u.is_active ? 'Revoke access' : 'Restore access'}
                    >
                      {u.is_active ? <Ban size={15} /> : <RotateCcw size={15} />}
                    </button>
                  </div>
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
              <h3 className="text-text-primary font-display font-bold text-lg">
                {pendingAction.action === 'suspend' && 'Revoke access?'}
                {pendingAction.action === 'reactivate' && 'Restore access?'}
                {pendingAction.action === 'promote' && 'Make this user an admin?'}
                {pendingAction.action === 'demote' && 'Remove admin access?'}
              </h3>
              <button
                onClick={() => setPendingAction(null)}
                className="p-1.5 rounded-full text-text-muted hover:text-text-primary hover:bg-bg-hover"
                aria-label="Cancel"
              >
                <X size={16} />
              </button>
            </div>
            <p className="text-text-secondary text-sm leading-relaxed mb-5">
              {pendingAction.action === 'suspend' && (
                <>
                  <span className="text-text-primary font-medium">{pendingAction.email}</span> will be signed out and
                  lose access to all clips, jobs and analytics. Their data is kept and can be restored later.
                </>
              )}
              {pendingAction.action === 'reactivate' && (
                <>
                  <span className="text-text-primary font-medium">{pendingAction.email}</span> will be able to sign in
                  and resume using CLIPVERSE.
                </>
              )}
              {pendingAction.action === 'promote' && (
                <>
                  <span className="text-text-primary font-medium">{pendingAction.email}</span> becomes an admin: they
                  can open Users &amp; Usage and monitor every creator from their own phone (they may need to reopen
                  the app if already signed in). You can undo this at any time.
                </>
              )}
              {pendingAction.action === 'demote' && (
                <>
                  <span className="text-text-primary font-medium">{pendingAction.email}</span> loses access to Users
                  &amp; Usage and becomes a Creator. Their clips and data are untouched.
                </>
              )}
            </p>
            <div className="flex gap-2">
              <button
                onClick={applyAction}
                disabled={isActing}
                className={`flex-1 ${
                  pendingAction.action === 'suspend' || pendingAction.action === 'demote'
                    ? 'btn-danger'
                    : 'btn-primary'
                }`}
              >
                {isActing
                  ? 'Working…'
                  : pendingAction.action === 'suspend'
                    ? 'Revoke access'
                    : pendingAction.action === 'reactivate'
                      ? 'Restore access'
                      : pendingAction.action === 'promote'
                        ? 'Make admin'
                        : 'Make creator'}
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
