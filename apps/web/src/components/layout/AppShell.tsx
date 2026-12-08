import React, { useState } from 'react';
import {
  LayoutDashboard, Compass, Radio, Scissors, Film, Send,
  Share2, BarChart2, Brain, Cpu, Bell, Settings, Users,
  Link, Menu, X, LogOut, Shield, LayoutGrid,
} from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useNotifications } from '../../contexts/NotificationContext';
import { Logo } from '../brand/Logo';
import clsx from 'clsx';

const NAV_ITEMS = [
  { path: '/overview',         label: 'Overview',         icon: LayoutGrid },
  { path: '/discover',         label: 'Discover',         icon: Compass },
  { path: '/sources',          label: 'Sources',          icon: Radio },
  { path: '/jobs',             label: 'Clipping Jobs',    icon: Scissors },
  { path: '/clips',            label: 'Clips Library',    icon: Film },
  { path: '/publishing',       label: 'Publishing',       icon: Send },
  { path: '/social-accounts',  label: 'Social Accounts',  icon: Share2 },
  { path: '/analytics',        label: 'Analytics',        icon: BarChart2 },
  { path: '/ai-intelligence',  label: 'AI Intelligence',  icon: Brain },
  { path: '/engines',          label: 'Clipping Engines', icon: Cpu },
  { path: '/notifications',    label: 'Notifications',    icon: Bell },
  { path: '/connections',      label: 'Connections',      icon: Link },
  { path: '/settings',         label: 'Settings',         icon: Settings },
];

const ADMIN_ITEMS = [
  { path: '/users', label: 'Users & Usage', icon: Users },
];

/** The five destinations on the phone tab bar; everything else lives in the sheet. */
const TAB_ITEMS = ['/overview', '/discover', '/jobs', '/clips'];

export function AppShell({ children }: { children: React.ReactNode }) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const { profile, signOut } = useAuth();
  const { unreadCount } = useNotifications();

  const isAdmin = profile?.role === 'admin';
  const allItems = isAdmin ? [...NAV_ITEMS, ...ADMIN_ITEMS] : NAV_ITEMS;
  const tabs = allItems.filter(item => TAB_ITEMS.includes(item.path));

  const initials = (profile?.display_name || profile?.email || '?')[0].toUpperCase();

  return (
    <div className="flex h-full bg-bg-primary overflow-hidden">
      {/* Keyboard users can jump past the sidebar and mobile header. */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-full focus:bg-brand-accent focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-[#0A0B05]"
      >
        Skip to content
      </a>

      {/* Sheet backdrop */}
      {sheetOpen && (
        <div
          className="fixed inset-0 bg-black/70 backdrop-blur-sm z-40 md:hidden"
          onClick={() => setSheetOpen(false)}
        />
      )}

      {/* Desktop sidebar */}
      <aside className="hidden md:flex md:static md:w-72 shrink-0 flex-col bg-bg-secondary border-r border-border-default">
        <div className="px-5 py-5 border-b border-border-default">
          <Logo />
        </div>

        <nav aria-label="Sections" className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {allItems.map(({ path, label, icon: Icon }) => (
            <NavLink
              key={path}
              to={path}
              className={({ isActive }) => clsx('nav-item text-sm font-medium', isActive && 'nav-item-active')}
            >
              <Icon size={18} className="shrink-0" strokeWidth={1.8} />
              <span className="flex-1">{label}</span>
              {path === '/notifications' && unreadCount > 0 && (
                <span className="bg-brand-accent text-[#0A0B05] text-[11px] font-bold px-1.5 py-0.5 rounded-full min-w-[1.25rem] text-center">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="p-3 border-t border-border-default">
          <div className="flex items-center gap-3 p-3 rounded-2xl bg-bg-card border border-border-default mb-2">
            <div className="w-9 h-9 rounded-full bg-brand-accent/10 border border-brand-accent/25 flex items-center justify-center shrink-0">
              {isAdmin
                ? <Shield size={15} className="text-brand-accent" />
                : <span className="text-brand-accent font-semibold text-sm">{initials}</span>}
            </div>
            <div className="min-w-0">
              <p className="text-text-primary text-sm font-semibold truncate">
                {profile?.display_name || profile?.email?.split('@')[0] || 'User'}
              </p>
              <p className="text-text-muted text-xs">
                {isAdmin ? 'Admin' : 'Creator'}
              </p>
            </div>
          </div>
          <button
            onClick={signOut}
            className="flex items-center gap-3 w-full px-4 py-2.5 rounded-pill text-status-error hover:bg-status-error/10 transition-colors text-sm font-medium"
          >
            <LogOut size={16} />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile sheet: "All sections" */}
      <div
        className={clsx(
          'fixed inset-x-0 top-0 z-50 md:hidden transition-transform duration-300 ease-out',
          sheetOpen ? 'translate-y-0' : '-translate-y-full'
        )}
        role="dialog"
        aria-modal="true"
        aria-label="All sections"
      >
        <div className="bg-bg-secondary border-b border-border-default rounded-b-[2rem] px-5 pb-6 pt-[calc(1rem+env(safe-area-inset-top,0px))] max-h-[86vh] overflow-y-auto">
          <div className="flex items-center justify-between mb-5">
            <h2 className="font-display text-2xl font-extrabold tracking-[-0.03em]">All sections</h2>
            <button
              onClick={() => setSheetOpen(false)}
              className="w-10 h-10 rounded-full border border-border-strong flex items-center justify-center text-text-secondary"
              aria-label="Close menu"
            >
              <X size={18} />
            </button>
          </div>

          <nav className="space-y-1">
            {allItems.map(({ path, label, icon: Icon }) => (
              <NavLink
                key={path}
                to={path}
                onClick={() => setSheetOpen(false)}
                className={({ isActive }) => clsx(
                  'nav-item text-[15px] font-medium py-3.5',
                  isActive && 'nav-item-active'
                )}
              >
                <Icon size={19} strokeWidth={1.8} className="shrink-0" />
                <span className="flex-1">{label}</span>
                {path === '/notifications' && unreadCount > 0 && (
                  <span className="text-brand-accent text-xs font-bold">{unreadCount}</span>
                )}
              </NavLink>
            ))}
          </nav>

          <div className="mt-5 pt-4 border-t border-border-default flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-full bg-brand-accent/10 border border-brand-accent/25 flex items-center justify-center shrink-0">
                {isAdmin
                  ? <Shield size={15} className="text-brand-accent" />
                  : <span className="text-brand-accent font-semibold text-sm">{initials}</span>}
              </div>
              <div className="min-w-0">
                <p className="text-text-primary text-sm font-semibold truncate">
                  {profile?.display_name || profile?.email?.split('@')[0] || 'User'}
                </p>
                <p className="text-text-muted text-xs">{isAdmin ? 'Admin' : 'Creator'}</p>
              </div>
            </div>
            <button onClick={signOut} className="btn-quiet text-status-error border-status-error/25">
              <LogOut size={15} /> Sign out
            </button>
          </div>
        </div>
      </div>

      {/* Main column */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Mobile header */}
        <header className="md:hidden flex items-center justify-between px-4 pt-[calc(0.5rem+env(safe-area-inset-top,0px))] pb-2 bg-bg-primary/95 backdrop-blur-md border-b border-border-subtle">
          <button onClick={() => setSheetOpen(true)} aria-label="Open all sections">
            <Logo size="md" />
          </button>
          <NavLink
            to="/notifications"
            className="relative w-10 h-10 rounded-full flex items-center justify-center text-text-secondary"
            aria-label="Notifications"
          >
            <Bell size={20} strokeWidth={1.8} />
            {unreadCount > 0 && (
              <span className="absolute top-2 right-2 w-2 h-2 bg-brand-accent rounded-full ring-2 ring-bg-primary" />
            )}
          </NavLink>
        </header>

        <main id="main-content" tabIndex={-1} className="flex-1 overflow-y-auto focus:outline-none">
          <div className="animate-fade-in pb-[calc(4.75rem+env(safe-area-inset-bottom,0px))] md:pb-0">
            {children}
          </div>
        </main>

        {/* Mobile tab bar */}
        <nav
          aria-label="Primary"
          className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-bg-secondary/95 backdrop-blur-md border-t border-border-default"
          style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
        >
          <div className="flex items-stretch justify-around px-2 py-1.5">
            {tabs.map(({ path, label, icon: Icon }) => (
              <NavLink
                key={path}
                to={path}
                className={({ isActive }) => clsx('bottom-nav-item flex-1', isActive && 'bottom-nav-item-active')}
              >
                {({ isActive }) => (
                  <>
                    <Icon size={21} strokeWidth={isActive ? 2.2 : 1.7} />
                    <span className="text-[10px] font-medium">{label.split(' ')[0]}</span>
                  </>
                )}
              </NavLink>
            ))}
            <button
              onClick={() => setSheetOpen(true)}
              className="bottom-nav-item flex-1"
              aria-label="More sections"
            >
              <Menu size={21} strokeWidth={1.7} />
              <span className="text-[10px] font-medium">More</span>
            </button>
          </div>
        </nav>
      </div>
    </div>
  );
}
