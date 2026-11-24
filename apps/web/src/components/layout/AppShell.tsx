import React, { useState } from 'react';
import {
  LayoutDashboard, Search, Radio, Scissors, Film, Send,
  Share2, BarChart2, Brain, Cpu, Bell, Settings, Users,
  Link, ChevronLeft, Menu, X, LogOut, Shield
} from 'lucide-react';
import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useNotifications } from '../../contexts/NotificationContext';
import clsx from 'clsx';

const NAV_ITEMS = [
  { path: '/overview',         label: 'Overview',         icon: LayoutDashboard },
  { path: '/discover',         label: 'Discover',         icon: Search },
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
  { path: '/users',  label: 'User Management', icon: Users },
];

interface AppShellProps {
  children: React.ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { profile, signOut } = useAuth();
  const { unreadCount } = useNotifications();
  const location = useLocation();

  const isAdmin = profile?.role === 'super_admin';
  const allItems = isAdmin ? [...NAV_ITEMS, ...ADMIN_ITEMS] : NAV_ITEMS;

  return (
    <div className="flex h-full bg-bg-primary overflow-hidden">
      {/* Sidebar Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/60 z-40 md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside className={clsx(
        'fixed inset-y-0 left-0 z-50 w-72 bg-bg-secondary border-r border-border-default',
        'transform transition-transform duration-300 ease-in-out',
        'flex flex-col',
        sidebarOpen ? 'translate-x-0' : '-translate-x-full',
        'md:translate-x-0 md:static md:flex'
      )}>
        {/* Logo */}
        <div className="flex items-center justify-between p-5 border-b border-border-default safe-top">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-brand flex items-center justify-center shadow-brand">
              <span className="text-white font-bold text-sm">CV</span>
            </div>
            <div>
              <span className="text-text-primary font-bold text-base tracking-wide">CLIPVERSE</span>
              <p className="text-text-muted text-xs">Autonomous Clipping</p>
            </div>
          </div>
          <button
            onClick={() => setSidebarOpen(false)}
            className="md:hidden p-1.5 rounded-lg hover:bg-bg-hover text-text-secondary"
          >
            <X size={18} />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto py-3 px-3 space-y-1">
          {allItems.map(({ path, label, icon: Icon }) => (
            <NavLink
              key={path}
              to={path}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) => clsx(
                'nav-item text-sm',
                isActive && 'nav-item-active'
              )}
            >
              <Icon size={18} className="shrink-0" />
              <span className="flex-1">{label}</span>
              {path === '/notifications' && unreadCount > 0 && (
                <span className="bg-brand-purple text-white text-xs font-bold px-1.5 py-0.5 rounded-full min-w-[1.25rem] text-center">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        {/* User & Logout */}
        <div className="p-3 border-t border-border-default safe-bottom">
          <div className="flex items-center gap-3 p-3 rounded-xl bg-bg-card mb-2">
            <div className="w-9 h-9 rounded-xl bg-brand-purple/20 flex items-center justify-center shrink-0">
              {isAdmin
                ? <Shield size={16} className="text-brand-purple-light" />
                : <span className="text-brand-purple-light font-semibold text-sm">
                    {(profile?.display_name || profile?.email || '?')[0].toUpperCase()}
                  </span>
              }
            </div>
            <div className="min-w-0">
              <p className="text-text-primary text-sm font-medium truncate">
                {profile?.display_name || profile?.email?.split('@')[0] || 'User'}
              </p>
              <p className="text-text-muted text-xs capitalize">
                {profile?.role === 'super_admin' ? 'Super Admin' : 'Creator'}
              </p>
            </div>
          </div>
          <button
            onClick={signOut}
            className="flex items-center gap-3 w-full px-4 py-2.5 rounded-xl text-status-error hover:bg-status-error/10 transition-colors text-sm font-medium"
          >
            <LogOut size={16} />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top Bar (mobile) */}
        <header className="flex items-center justify-between px-4 py-3 bg-bg-secondary border-b border-border-default md:hidden safe-top">
          <button
            onClick={() => setSidebarOpen(true)}
            className="p-2 rounded-xl hover:bg-bg-hover text-text-secondary"
          >
            <Menu size={20} />
          </button>
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-gradient-brand flex items-center justify-center">
              <span className="text-white font-bold text-xs">CV</span>
            </div>
            <span className="text-text-primary font-bold text-sm tracking-wide">CLIPVERSE</span>
          </div>
          <NavLink to="/notifications" className="relative p-2 rounded-xl hover:bg-bg-hover text-text-secondary">
            <Bell size={20} />
            {unreadCount > 0 && (
              <span className="absolute top-1 right-1 w-2 h-2 bg-brand-purple rounded-full" />
            )}
          </NavLink>
        </header>

        {/* Page Content */}
        <main className="flex-1 overflow-y-auto">
          <div className="animate-fade-in">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
