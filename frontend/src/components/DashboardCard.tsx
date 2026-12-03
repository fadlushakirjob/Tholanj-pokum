import React from 'react';
import { LucideIcon } from 'lucide-react';

interface DashboardCardProps {
  title: string;
  value: string;
  subtitle?: string;
  icon: LucideIcon;
  accent?: 'emerald' | 'lime' | 'amber' | 'rose' | 'slate';
  badge?: string;
}

export const DashboardCard: React.FC<DashboardCardProps> = ({
  title,
  value,
  subtitle,
  icon: Icon,
  accent = 'emerald',
  badge,
}) => {
  const accentStyles: Record<string, string> = {
    emerald: 'bg-emerald-50 text-emerald-600 border-emerald-200 dark:bg-emerald-500/12 dark:text-emerald-400 dark:border-emerald-500/20',
    lime: 'bg-lime-50 text-lime-700 border-lime-200 dark:bg-lime-400/12 dark:text-lime-400 dark:border-lime-400/20',
    amber: 'bg-amber-50 text-amber-600 border-amber-200 dark:bg-amber-500/12 dark:text-amber-400 dark:border-amber-500/20',
    rose: 'bg-rose-50 text-rose-600 border-rose-200 dark:bg-rose-500/12 dark:text-rose-400 dark:border-rose-500/20',
    slate: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-500/12 dark:text-slate-400 dark:border-slate-500/20',
  };

  return (
    <div className="group rounded-2xl border border-slate-200 dark:border-charcoal-700/80 bg-white dark:bg-charcoal-900/90 p-5 shadow-xs transition-all duration-200 hover:border-emerald-500/40 hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {title}
          </p>
          <p className="mt-2 text-2xl font-bold tracking-tight tabular-nums text-slate-900 dark:text-white">
            {value}
          </p>
        </div>
        <div className={`flex h-10 w-10 items-center justify-center rounded-xl border ${accentStyles[accent]}`}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
      {(subtitle || badge) && (
        <div className="mt-3 flex items-center justify-between gap-2 text-xs">
          {subtitle && <span className="text-slate-500 dark:text-slate-400">{subtitle}</span>}
          {badge && (
            <span className="rounded-full bg-emerald-50 border border-emerald-200 dark:border-transparent dark:bg-charcoal-800 px-2.5 py-0.5 font-medium text-emerald-700 dark:text-emerald-400">
              {badge}
            </span>
          )}
        </div>
      )}
    </div>
  );
};
