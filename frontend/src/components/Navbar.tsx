import React from 'react';
import { Link } from 'react-router-dom';
import { Bell, LogOut, Plus, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { BrandLogo } from './BrandLogo';

interface NavbarProps {
  unreadCount: number;
  onOpenNotifications: () => void;
  onOpenAddExpense: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  unreadCount,
  onOpenNotifications,
  onOpenAddExpense,
}) => {
  const { user, financialProfile, logout } = useAuth();
  const [avatarError, setAvatarError] = React.useState(false);

  React.useEffect(() => {
    setAvatarError(false);
  }, [user?.profile_image]);

  return (
    <header className="sticky top-0 z-30 h-16 border-b border-slate-200 dark:border-charcoal-800 bg-white/85 dark:bg-charcoal-950/85 backdrop-blur-md px-4 lg:px-8 flex items-center justify-between gap-4 no-print">
      <div className="flex items-center gap-3 lg:hidden">
        <BrandLogo compact />
        <span className="text-sm font-bold text-slate-900 dark:text-white">Tholanju Pokum</span>
      </div>

      <div className="hidden lg:flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
        <ShieldCheck className="h-4 w-4 text-emerald-400" />
        <span>Mode:</span>
        <span className="rounded-full bg-emerald-500/10 border border-emerald-500/25 px-2.5 py-0.5 font-semibold capitalize text-emerald-500 dark:text-emerald-400">
          {financialProfile?.motivation_mode || 'normal'}
        </span>
      </div>

      <div className="flex items-center gap-2">
        <button
          onClick={onOpenAddExpense}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 px-3 sm:px-3.5 py-2 min-h-[40px] text-xs sm:text-sm font-semibold text-white dark:text-charcoal-950 transition shadow-sm"
        >
          <Plus className="h-4 w-4" />
          <span>Add</span>
          <span className="hidden sm:inline">Expense</span>
        </button>

        <button
          onClick={onOpenNotifications}
          className="relative rounded-xl border border-slate-200 dark:border-charcoal-700 bg-slate-100 dark:bg-charcoal-900 p-2.5 min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-600 dark:text-slate-300 hover:border-emerald-500/40 transition"
          aria-label="Open notifications"
        >
          <Bell className="h-4 w-4" />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-lime-400 px-1 text-[10px] font-bold text-charcoal-950">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </button>

        <Link
          to="/settings"
          className="sm:hidden shrink-0"
          aria-label="Profile settings"
        >
          {user?.profile_image && !avatarError ? (
            <img
              src={user.profile_image}
              alt={user.full_name}
              onError={() => setAvatarError(true)}
              className="h-9 w-9 rounded-full object-cover border border-emerald-500/30"
            />
          ) : (
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-500/15 border border-emerald-500/30 text-xs font-bold text-emerald-600 dark:text-emerald-400">
              {(user?.full_name || 'U').charAt(0).toUpperCase()}
            </div>
          )}
        </Link>

        <div className="hidden sm:flex items-center gap-2.5 pl-2 border-l border-slate-200 dark:border-charcoal-800">
          {user?.profile_image && !avatarError ? (
            <img
              src={user.profile_image}
              alt={user.full_name}
              onError={() => setAvatarError(true)}
              className="h-8 w-8 rounded-full object-cover border border-emerald-500/30"
            />
          ) : (
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500/15 border border-emerald-500/30 text-xs font-bold text-emerald-600 dark:text-emerald-400">
              {(user?.full_name || 'U').charAt(0).toUpperCase()}
            </div>
          )}
          <div className="text-left leading-tight">
            <div className="text-xs font-semibold text-slate-900 dark:text-white max-w-[120px] truncate">
              {user?.full_name}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 max-w-[120px] truncate">
              {user?.email}
            </div>
          </div>
          <button
            onClick={logout}
            title="Logout"
            className="rounded-lg p-1.5 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </header>
  );
};
