import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: Parameters<typeof clsx>) {
  return twMerge(clsx(inputs));
}

interface StatCardProps {
  label: string;
  value: string | number;
  icon?: React.ReactNode;
  trend?: { value: number; label: string };
  /** Secondary caption under the number, e.g. "From connected platforms". */
  hint?: string;
  /** Renders the lime hairline + glow treatment from the design. */
  accent?: boolean;
  color?: 'purple' | 'blue' | 'green' | 'orange' | 'red';
}

export function StatCard({
  label,
  value,
  icon,
  trend,
  hint,
  accent = false,
  color = 'purple',
}: StatCardProps) {
  const tint = {
    purple: 'text-brand-accent',
    blue: 'text-brand-blue',
    green: 'text-status-success',
    orange: 'text-status-warning',
    red: 'text-status-error',
  }[color];

  return (
    <div className={cn('p-4 sm:p-5 flex flex-col gap-3', accent ? 'card-accent' : 'card')}>
      <div className="flex items-start justify-between gap-2">
        <span className="label-caps">{label}</span>
        {icon && <span className={cn('shrink-0 opacity-70', tint)}>{icon}</span>}
      </div>

      <div className="mt-auto">
        <p className={cn('metric-value', accent && 'text-brand-accent')}>{value}</p>
        {hint && <p className="text-text-muted text-[13px] leading-snug mt-2">{hint}</p>}
        {trend && (
          <p className={cn('text-xs mt-2 font-medium', trend.value >= 0 ? 'text-status-success' : 'text-status-error')}>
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
    <div className="flex items-start justify-between gap-4 mb-6">
      <div className="min-w-0">
        <h1 className="display-text text-[2rem] sm:text-[2.5rem] text-text-primary">{title}</h1>
        {subtitle && (
          <p className="text-text-secondary text-[15px] leading-relaxed mt-2 max-w-2xl">{subtitle}</p>
        )}
      </div>
      {action && <div className="shrink-0 pt-1">{action}</div>}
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
    default: 'status-badge bg-bg-elevated text-text-secondary border border-border-default',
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
    <div className="card-dashed flex flex-col items-center justify-center py-14 px-6 text-center">
      <div className="mb-4 text-text-muted">{icon}</div>
      <h3 className="font-display text-xl font-bold text-text-primary mb-1.5">{title}</h3>
      {description && (
        <p className="text-text-secondary text-sm leading-relaxed max-w-sm mb-4">{description}</p>
      )}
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
    <div
      className={cn(
        'border-2 border-brand-accent/20 border-t-brand-accent rounded-full animate-spin',
        sizeMap[size],
        className
      )}
    />
  );
}

interface ToggleProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  disabled?: boolean;
}

export function Toggle({ checked, onChange, label, disabled = false }: ToggleProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'w-11 h-6 rounded-full transition-colors shrink-0 ml-4 disabled:opacity-50',
        checked ? 'bg-brand-accent' : 'bg-bg-hover'
      )}
    >
      <span
        className={cn(
          'block w-5 h-5 rounded-full bg-white shadow transition-transform mx-0.5',
          checked ? 'translate-x-5' : 'translate-x-0'
        )}
      />
    </button>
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
        <div className="flex items-end justify-between gap-3 mb-3">
          <div className="min-w-0">
            {title && <h2 className="label-caps text-text-primary">{title}</h2>}
            {subtitle && <p className="section-subtitle mt-1">{subtitle}</p>}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
      )}
      {children}
    </div>
  );
}
