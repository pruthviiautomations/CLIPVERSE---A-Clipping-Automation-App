import React, { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { WifiOff, ShieldOff, LogOut } from 'lucide-react';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { NotificationProvider } from './contexts/NotificationContext';
import { UpdateProvider } from './contexts/UpdateContext';
import { UpdateBanner } from './components/UpdateBanner';
import { ErrorBoundary } from './components/ErrorBoundary';
import { initCapacitorPlugins, subscribeNetworkStatus } from './lib/capacitor';
import { AppShell } from './components/layout/AppShell';
import { SetupAssistant } from './components/SetupAssistant';
import { LoginPage } from './pages/LoginPage';
import { SetupPage } from './pages/SetupPage';
import { OverviewPage } from './pages/OverviewPage';
import { DiscoverPage } from './pages/DiscoverPage';
import { SourcesPage } from './pages/SourcesPage';
import { ClippingJobsPage } from './pages/ClippingJobsPage';
import { ClipsLibraryPage } from './pages/ClipsLibraryPage';
import { PublishingPage } from './pages/PublishingPage';
import { SocialAccountsPage } from './pages/SocialAccountsPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { AIIntelligencePage } from './pages/AIIntelligencePage';
import { ClippingEnginesPage } from './pages/ClippingEnginesPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { SettingsPage } from './pages/SettingsPage';
import { UserManagementPage } from './pages/UserManagementPage';
import { ConnectionsPage } from './pages/ConnectionsPage';

function AppRoutes() {
  const { session, user, isLoading, isConfigured, profile, isRevoked, signOut } = useAuth();
  const [isOnline, setIsOnline] = useState(true);

  useEffect(() => {
    const unsubscribe = subscribeNetworkStatus(setIsOnline);
    return unsubscribe;
  }, []);

  useEffect(() => {
    initCapacitorPlugins(user?.id).catch(() => {
      // Capacitor plugin init failures must not crash the app.
    });
  }, [user?.id]);

  const offlineBanner = !isOnline ? (
    <div className="bg-status-error/95 text-white px-4 py-2 text-xs font-medium flex items-center justify-center gap-2 safe-top z-50 shrink-0">
      <WifiOff size={14} />
      <span>Offline — Reconnecting when network is available. Cloud worker continues running 24/7.</span>
    </div>
  ) : null;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full bg-bg-primary">
        <div className="text-center">
          <div className="w-12 h-12 rounded-2xl bg-gradient-brand flex items-center justify-center mx-auto mb-4 animate-pulse">
            <span className="text-white font-bold text-lg">CV</span>
          </div>
          <p className="text-text-secondary text-sm">Loading CLIPVERSE...</p>
        </div>
      </div>
    );
  }

  if (!isConfigured) {
    return (
      <div className="flex flex-col h-full">
        {offlineBanner}
        <div className="flex-1 overflow-y-auto"><SetupPage /></div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="flex flex-col h-full">
        {offlineBanner}
        <div className="flex-1 overflow-y-auto"><LoginPage /></div>
      </div>
    );
  }

  // An Admin can revoke access at any time; the profile is re-checked when
  // the app returns to the foreground so this cannot be bypassed by a stale cache.
  if (isRevoked) {
    return (
      <div className="min-h-full flex flex-col items-center justify-center bg-bg-primary p-6 safe-top safe-bottom">
        {offlineBanner}
        <div className="w-20 h-20 rounded-3xl bg-status-error/10 border border-status-error/20 flex items-center justify-center mb-5">
          <ShieldOff size={34} className="text-status-error" />
        </div>
        <h1 className="text-2xl font-bold text-text-primary mb-2 text-center">Access revoked</h1>
        <p className="text-text-secondary text-sm text-center max-w-sm leading-relaxed mb-1">
          Your CLIPVERSE account has been suspended by the Admin.
        </p>
        <p className="text-text-muted text-xs text-center max-w-sm leading-relaxed mb-6">
          {profile?.suspended_reason
            ? `Reason: ${profile.suspended_reason}`
            : 'Contact the Admin if you believe this is a mistake. Your clips and data are kept.'}
        </p>
        <button onClick={signOut} className="btn-secondary px-6">
          <LogOut size={16} /> Sign Out
        </button>
      </div>
    );
  }

  return (
    <ErrorBoundary>
      <NotificationProvider>
        <div className="flex flex-col h-full">
          {offlineBanner}
          <div className="flex-1 min-h-0">
            <AppShell>
          <Routes>
            <Route path="/" element={<Navigate to="/overview" replace />} />
            <Route path="/overview" element={<OverviewPage />} />
            <Route path="/discover" element={<DiscoverPage />} />
            <Route path="/sources" element={<SourcesPage />} />
            <Route path="/jobs" element={<ClippingJobsPage />} />
            <Route path="/clips" element={<ClipsLibraryPage />} />
            <Route path="/publishing" element={<PublishingPage />} />
            <Route path="/social-accounts" element={<SocialAccountsPage />} />
            <Route path="/analytics" element={<AnalyticsPage />} />
            <Route path="/ai-intelligence" element={<AIIntelligencePage />} />
            <Route path="/engines" element={<ClippingEnginesPage />} />
            <Route path="/notifications" element={<NotificationsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            {profile?.role === 'admin' && (
              <Route path="/users" element={<UserManagementPage />} />
            )}
            <Route path="/connections" element={<ConnectionsPage />} />
            <Route path="*" element={<Navigate to="/overview" replace />} />
            </Routes>
            </AppShell>
          </div>
        </div>
      </NotificationProvider>
    </ErrorBoundary>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <UpdateProvider>
          <div className="flex flex-col h-full">
            <UpdateBanner />
            <div className="flex-1 min-h-0">
              <AppRoutes />
            </div>
          </div>
          {/* Setup guidance must be reachable before login, during setup, and after revocation. */}
          <SetupAssistant />
        </UpdateProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
