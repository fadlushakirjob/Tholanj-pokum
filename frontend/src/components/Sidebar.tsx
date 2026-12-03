import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  BarChart3,
  CreditCard,
  FileSpreadsheet,
  LayoutDashboard,
  PiggyBank,
  Receipt,
  Settings,
  Wallet,
  Flame,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { useAuth } from '../context/AuthContext';

export const navItems = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/expenses', label: 'Expenses', icon: Receipt },
  { to: '/budgets', label: 'Budgets & Income', icon: Wallet },
  { to: '/savings', label: 'Savings Check-in', icon: PiggyBank },
  { to: '/transactions', label: 'Transactions', icon: CreditCard },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/reports', label: 'Monthly Report', icon: FileSpreadsheet },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export const Sidebar: React.FC = () => {
  const { financialProfile } = useAuth();

  return (
    <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-200 dark:border-charcoal-800 bg-white dark:bg-charcoal-900 no-print">
      <div className="flex h-16 items-center px-5 border-b border-slate-200 dark:border-charcoal-800">
        <BrandLogo />
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-emerald-500/15 text-emerald-500 dark:text-emerald-400 border border-emerald-500/25'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-charcoal-800 hover:text-slate-900 dark:hover:text-white'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-200 dark:border-charcoal-800">
        <div className="rounded-xl bg-slate-50 dark:bg-charcoal-950 border border-slate-200 dark:border-charcoal-800 p-3.5 text-xs">
          <div className="flex items-center justify-between text-slate-700 dark:text-slate-300">
            <span className="font-medium flex items-center gap-1.5">
              <Flame className="h-4 w-4 text-emerald-600 dark:text-lime-400" />
              Discipline Streak
            </span>
            <span className="font-bold text-emerald-600 dark:text-lime-400 tabular-nums">
              {financialProfile?.current_streak ?? 0}d
            </span>
          </div>
          <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400 italic">
            “Money disappears. Make sure your savings don’t.”
          </p>
        </div>
      </div>
    </aside>
  );
};
