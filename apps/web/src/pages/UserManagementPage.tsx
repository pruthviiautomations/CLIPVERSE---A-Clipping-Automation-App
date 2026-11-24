import React, { useEffect, useState } from 'react';
import { Users, Plus, Shield, User, Ban, Mail, Trash2, AlertCircle } from 'lucide-react';
import { PageHeader, Section, Badge, EmptyState, LoadingSpinner } from '../components/ui';
import { supabase, Database } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';

type Profile = Database['public']['Tables']['profiles']['Row'];

export function UserManagementPage() {
  const [users, setUsers] = useState<Profile[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showInvite, setShowInvite] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'creator' | 'super_admin'>('creator');
  const [isSending, setIsSending] = useState(false);
  const [inviteResult, setInviteResult] = useState<{ success?: string; error?: string } | null>(null);
  const { user } = useAuth();

  useEffect(() => { fetchUsers(); }, []);

  async function fetchUsers() {
    setIsLoading(true);
    const { data } = await supabase.from('profiles').select('*').order('created_at', { ascending: false });
    setUsers((data || []) as Profile[]);
    setIsLoading(false);
  }

  async function sendInvite(e: React.FormEvent) {
    e.preventDefault();
    if (!inviteEmail) return;
    setIsSending(true);
    setInviteResult(null);

    // This calls a Supabase Edge Function for secure invite handling
    const { error } = await supabase.functions.invoke('invite-user', {
      body: { email: inviteEmail, role: inviteRole, invitedBy: user!.id },
    });

    if (error) {
      setInviteResult({ error: error.message || 'Failed to send invite. Ensure the invite-user edge function is deployed.' });
    } else {
      setInviteResult({ success: `Invite sent to ${inviteEmail}` });
      setInviteEmail('');
      fetchUsers();
    }
    setIsSending(false);
  }

  async function toggleUserStatus(id: string, isActive: boolean) {
    if (id === user?.id) { alert("You cannot suspend your own account."); return; }
    await supabase.from('profiles').update({ is_active: !isActive }).eq('id', id);
    fetchUsers();
  }

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto">
      <PageHeader
        title="User Management"
        subtitle="Manage CLIPVERSE team members and permissions"
        action={
          <button onClick={() => setShowInvite(!showInvite)} className="btn-primary py-2 px-4 text-sm">
            <Plus size={16} /> Invite User
          </button>
        }
      />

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
                <p className="text-status-warning text-xs">Invites are sent via backend Edge Function. Ensure your Supabase project has the invite-user function deployed.</p>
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

      {/* Users List */}
      {isLoading ? (
        <div className="flex justify-center py-16"><LoadingSpinner size="lg" /></div>
      ) : users.length === 0 ? (
        <EmptyState icon={<Users size={24} className="text-text-muted" />} title="No Users Yet" description="Invite your first team member to get started." />
      ) : (
        <div className="space-y-3">
          {users.map(u => (
            <div key={u.id} className="card p-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-brand-purple/10 flex items-center justify-center shrink-0">
                  {u.role === 'super_admin' ? <Shield size={18} className="text-brand-purple-light" /> : <User size={18} className="text-text-secondary" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <p className="text-text-primary font-semibold text-sm truncate">{u.display_name || u.email}</p>
                    <Badge variant={u.role === 'super_admin' ? 'info' : 'default'}>{u.role === 'super_admin' ? 'Super Admin' : 'Creator'}</Badge>
                    {!u.is_active && <Badge variant="error">Suspended</Badge>}
                    {u.id === user?.id && <Badge variant="success">You</Badge>}
                  </div>
                  <p className="text-text-muted text-xs truncate">{u.email}</p>
                  <p className="text-text-disabled text-xs">Joined {new Date(u.created_at).toLocaleDateString()}</p>
                </div>
                {u.id !== user?.id && (
                  <button onClick={() => toggleUserStatus(u.id, u.is_active)}
                    className={`p-2 rounded-lg transition-colors ${u.is_active ? 'hover:bg-status-warning/10 text-text-muted hover:text-status-warning' : 'bg-status-success/10 text-status-success hover:bg-status-success/20'}`}>
                    <Ban size={15} />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
