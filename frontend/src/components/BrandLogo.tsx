import React from 'react';
import { ShieldCheck } from 'lucide-react';

interface BrandLogoProps {
  compact?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ compact = false }) => {
  return (
    <div className="flex items-center gap-3">
      <div className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-600 dark:text-emerald-400 shadow-sm">
        <ShieldCheck className="h-5 w-5" />
        <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-lime-500 dark:bg-lime-400 ring-2 ring-white dark:ring-charcoal-900" />
      </div>
      {!compact && (
        <div className="leading-tight">
          <div className="text-base font-bold tracking-tight text-slate-900 dark:text-white">
            Tholanju <span className="text-emerald-600 dark:text-emerald-400">Pokum</span>
          </div>
          <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Save before it disappears
          </div>
        </div>
      )}
    </div>
  );
};
