import React from 'react';
import { Bell, CheckCheck, Film, Send, AlertCircle, TrendingUp, Shield, Zap } from 'lucide-react';
import { PageHeader, Section, Badge, EmptyState, LoadingSpinner } from '../components/ui';
import { useNotifications } from '../contexts/NotificationContext';

const ICON_MAP: Record<string, React.ReactNode> = {
  clip_generated: <Film size={16} className="text-brand-purple-light" />,
  clip_published: <Send size={16} className="text-status-success" />,
  publish_failed: <AlertCircle size={16} className="text-status-error" />,
  process_failed: <AlertCircle size={16} className="text-status-error" />,
  viral_alert: <TrendingUp size={16} className="text-status-warning" />,
  quota_warning: <Shield size={16} className="text-status-warning" />,
  system_alert: <Zap size={16} className="text-brand-blue" />,
};

function timeAgo(date: string) {
  const diff = Date.now() - new Date(date).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export function NotificationsPage() {
  const { notifications, unreadCount, markAsRead, markAllAsRead } = useNotifications();

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto">
      <PageHeader
        title="Notifications"
        subtitle={unreadCount > 0 ? `${unreadCount} unread` : 'All caught up'}
        action={
          unreadCount > 0 ? (
            <button onClick={markAllAsRead} className="btn-secondary py-2 px-4 text-sm">
              <CheckCheck size={15} /> Mark All Read
            </button>
          ) : undefined
        }
      />

      {notifications.length === 0 ? (
        <EmptyState
          icon={<Bell size={24} className="text-text-muted" />}
          title="No Notifications"
          description="You'll be notified when clips are generated, published, or when anything needs your attention."
        />
      ) : (
        <div className="space-y-2">
          {notifications.map(notif => (
            <div
              key={notif.id}
              onClick={() => !notif.is_read && markAsRead(notif.id)}
              className={`card p-4 cursor-pointer transition-all hover:border-border-subtle ${
                !notif.is_read ? 'border-brand-purple/30 bg-brand-purple/5' : ''
              }`}
            >
              <div className="flex items-start gap-3">
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  !notif.is_read ? 'bg-brand-purple/10' : 'bg-bg-elevated'
                }`}>
                  {ICON_MAP[notif.type] || <Bell size={16} className="text-text-muted" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2 mb-0.5">
                    <p className="text-text-primary font-semibold text-sm">{notif.title}</p>
                    <span className="text-text-muted text-xs shrink-0">{timeAgo(notif.created_at)}</span>
                  </div>
                  <p className="text-text-secondary text-xs leading-relaxed">{notif.message}</p>
                </div>
                {!notif.is_read && (
                  <div className="w-2 h-2 rounded-full bg-brand-purple mt-1 shrink-0" />
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
