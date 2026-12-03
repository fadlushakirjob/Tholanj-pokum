import React from 'react';
import { NavLink } from 'react-router-dom';
import { BarChart3, LayoutDashboard, PiggyBank, Receipt, Settings } from 'lucide-react';

const mobileItems = [
  { to: '/dashboard', label: 'Home', icon: LayoutDashboard },
  { to: '/expenses', label: 'Expenses', icon: Receipt },
  { to: '/savings', label: 'Check-in', icon: PiggyBank },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/settings', label: 'Settings', icon: Settings },
];

export const MobileNavigation: React.FC = () => {
  return (
    <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-slate-200 dark:border-charcoal-800 bg-white/95 dark:bg-charcoal-950/95 backdrop-blur-md px-2 py-1.5 flex items-center justify-around no-print">
      {mobileItems.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              `flex flex-col items-center gap-0.5 rounded-xl px-3 py-1.5 text-[11px] font-medium transition ${
                isActive ? 'text-emerald-400' : 'text-slate-500 dark:text-slate-400'
              }`
            }
          >
            <Icon className="h-4 w-4" />
            <span>{item.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );
};
