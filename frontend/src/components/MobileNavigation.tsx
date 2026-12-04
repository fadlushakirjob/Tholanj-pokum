import React, { useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import {
  BarChart3,
  CreditCard,
  FileSpreadsheet,
  Flame,
  LayoutDashboard,
  LogOut,
  Menu,
  PiggyBank,
  Receipt,
  Settings,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const primaryTabs = [
  { to: '/dashboard', label: 'Home', icon: LayoutDashboard },
  { to: '/expenses', label: 'Expenses', icon: Receipt },
  { to: '/savings', label: 'Check-in', icon: PiggyBank },
  { to: '/budgets', label: 'Budgets', icon: Wallet },
];

const allMobileRoutes = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/expenses', label: 'Expenses', icon: Receipt },
  { to: '/budgets', label: 'Budgets & Income', icon: Wallet },
  { to: '/savings', label: 'Savings Check-in', icon: PiggyBank },
  { to: '/transactions', label: 'Transactions', icon: CreditCard },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/reports', label: 'Monthly Report', icon: FileSpreadsheet },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export const MobileNavigation: React.FC = () => {
  const [menuOpen, setMenuOpen] = useState(false);
  const { user, financialProfile, logout } = useAuth();
  const location = useLocation();

  const isMoreRouteActive = ['/transactions', '/analytics', '/reports', '/settings'].includes(
    location.pathname
  );

  return (
    <>
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-slate-200 dark:border-charcoal-800 bg-white/95 dark:bg-charcoal-950/95 backdrop-blur-md px-1 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] flex items-center justify-around no-print">
        {primaryTabs.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setMenuOpen(false)}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-0.5 rounded-xl px-2.5 py-1.5 min-w-[56px] text-[11px] font-medium transition ${
                  isActive
                    ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                    : 'text-slate-500 dark:text-slate-400'
                }`
              }
            >
              <Icon className="h-5 w-5" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}

        <button
          type="button"
          onClick={() => setMenuOpen((o) => !o)}
          className={`flex flex-col items-center justify-center gap-0.5 rounded-xl px-2.5 py-1.5 min-w-[56px] text-[11px] font-medium transition ${
            menuOpen || isMoreRouteActive
              ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
              : 'text-slate-500 dark:text-slate-400'
          }`}
          aria-label="Open all pages menu"
        >
          <Menu className="h-5 w-5" />
          <span>More</span>
        </button>
      </nav>

      {/* Full Mobile Sheet Drawer */}
      {menuOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end no-print"
          onClick={() => setMenuOpen(false)}
        >
          <div
            className="w-full rounded-t-3xl border-t border-slate-200 dark:border-charcoal-700 bg-white dark:bg-charcoal-900 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl max-h-[85vh] overflow-y-auto animate-fade-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-charcoal-800 pb-3.5">
              <div className="flex items-center gap-3 min-w-0">
                {user?.profile_image ? (
                  <img
                    src={user.profile_image}
                    alt={user.full_name}
                    className="h-10 w-10 rounded-full object-cover border border-emerald-500/30 shrink-0"
                  />
                ) : (
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500/15 border border-emerald-500/30 text-sm font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
                    {(user?.full_name || 'U').charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                    {user?.full_name}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {user?.email}
                  </div>
                </div>
              </div>
              <button
                onClick={() => setMenuOpen(false)}
                className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-charcoal-800"
                aria-label="Close menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-3 flex items-center justify-between rounded-xl bg-emerald-50 dark:bg-charcoal-950 border border-emerald-200 dark:border-charcoal-800 px-3.5 py-2.5 text-xs">
              <span className="flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300">
                <Flame className="h-4 w-4 text-emerald-600 dark:text-lime-400" />
                Discipline Streak: <strong>{financialProfile?.current_streak ?? 0} days</strong>
              </span>
              <span className="capitalize font-semibold text-emerald-700 dark:text-emerald-400">
                {financialProfile?.motivation_mode || 'normal'} mode
              </span>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2.5">
              {allMobileRoutes.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMenuOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 rounded-xl border px-3.5 py-3 text-xs font-semibold transition ${
                        isActive
                          ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400'
                          : 'border-slate-200 dark:border-charcoal-800 text-slate-700 dark:text-slate-300'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </NavLink>
                );
              })}
            </div>

            <button
              onClick={() => {
                setMenuOpen(false);
                logout();
              }}
              className="mt-4 w-full inline-flex items-center justify-center gap-2 rounded-xl border border-rose-300 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 py-3 text-xs font-bold text-rose-600 dark:text-rose-400"
            >
              <LogOut className="h-4 w-4" /> Sign Out
            </button>
          </div>
        </div>
      )}
    </>
  );
};
