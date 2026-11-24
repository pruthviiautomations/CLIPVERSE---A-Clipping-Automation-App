import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: Parameters<typeof clsx>) {
  return twMerge(clsx(inputs));
}

interface StatCardProps {
  label: string;
  value: string | number;
  icon: React.ReactNode;
  trend?: { value: number; label: string };
  color?: 'purple' | 'blue' | 'green' | 'orange' | 'red';
}

export function StatCard({ label, value, icon, trend, color = 'purple' }: StatCardProps) {
  const colorMap = {
    purple: 'text-brand-purple-light bg-brand-purple/10',
    blue: 'text-brand-blue bg-brand-blue/10',
    green: 'text-status-success bg-status-success/10',
    orange: 'text-status-warning bg-status-warning/10',
    red: 'text-status-error bg-status-error/10',
  };

  return (
    <div className="card p-4 flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <span className="text-text-secondary text-xs font-medium uppercase tracking-wider">{label}</span>
        <div className={cn('p-2 rounded-lg', colorMap[color])}>
          {icon}
        </div>
      </div>
      <div>
        <p className="text-text-primary text-2xl font-bold">{value}</p>
        {trend && (
          <p className={cn('text-xs mt-1', trend.value >= 0 ? 'text-status-success' : 'text-status-error')}>
            {trend.value >= 0 ? '↑' : '↓'} {Math.abs(trend.value)}% {trend.label}
          </p>
        )}
      </div>
    </div>
  );
}

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}

export function PageHeader({ title, subtitle, action }: PageHeaderProps) {
  return (
    <div className="flex items-start justify-between mb-6">
      <div>
        <h1 className="text-xl font-bold text-text-primary">{title}</h1>
        {subtitle && <p className="text-text-secondary text-sm mt-0.5">{subtitle}</p>}
      </div>
      {action && <div className="ml-4 shrink-0">{action}</div>}
    </div>
  );
}

interface BadgeProps {
  children: React.ReactNode;
  variant?: 'success' | 'warning' | 'error' | 'info' | 'default';
}

export function Badge({ children, variant = 'default' }: BadgeProps) {
  const variantMap = {
    success: 'status-badge status-success',
    warning: 'status-badge status-warning',
    error: 'status-badge status-error',
    info: 'status-badge status-info',
    default: 'status-badge bg-bg-elevated text-text-secondary',
  };
  return <span className={variantMap[variant]}>{children}</span>;
}

interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
      <div className="p-5 rounded-2xl bg-bg-card border border-border-default mb-4">
        {icon}
      </div>
      <h3 className="text-text-primary font-semibold text-base mb-1">{title}</h3>
      {description && <p className="text-text-secondary text-sm max-w-xs mb-4">{description}</p>}
      {action}
    </div>
  );
}

interface LoadingSpinnerProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function LoadingSpinner({ size = 'md', className }: LoadingSpinnerProps) {
  const sizeMap = { sm: 'w-4 h-4', md: 'w-6 h-6', lg: 'w-8 h-8' };
  return (
    <div className={cn(
      'border-2 border-brand-purple/20 border-t-brand-purple rounded-full animate-spin',
      sizeMap[size], className
    )} />
  );
}

interface SectionProps {
  title?: string;
  subtitle?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

export function Section({ title, subtitle, action, children, className }: SectionProps) {
  return (
    <div className={cn('mb-6', className)}>
      {(title || action) && (
        <div className="flex items-center justify-between mb-3">
          <div>
            {title && <h2 className="section-title">{title}</h2>}
            {subtitle && <p className="section-subtitle">{subtitle}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </div>
  );
}
