import React from 'react';
import { Flame, MessageSquareQuote } from 'lucide-react';
import { MotivationMode } from '../types';

interface MotivationalMessageProps {
  message: string;
  mode: MotivationMode;
  streak: number;
}

export const MotivationalMessage: React.FC<MotivationalMessageProps> = ({
  message,
  mode,
  streak,
}) => {
  const modeLabel: Record<MotivationMode, string> = {
    gentle: 'Gentle Mode',
    normal: 'Normal Mode',
    roast: 'Roast Mode 🔥',
  };

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-charcoal-700/80 bg-white dark:bg-charcoal-900/90 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400 shrink-0">
          <MessageSquareQuote className="h-5 w-5" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
              Tholanju Pokum Pulse
            </span>
            <span className="rounded-full bg-slate-100 text-slate-700 dark:bg-charcoal-800 dark:text-slate-300 px-2 py-0.5 text-[11px] font-medium">
              {modeLabel[mode]}
            </span>
          </div>
          <p className="mt-1 text-sm font-medium text-slate-800 dark:text-slate-100">{message}</p>
        </div>
      </div>

      <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 dark:border-lime-400/25 dark:bg-lime-400/10 px-3.5 py-2 shrink-0">
        <Flame className="h-4 w-4 text-emerald-600 dark:text-lime-400" />
        <div className="text-xs">
          <div className="font-bold text-emerald-700 dark:text-lime-400 tabular-nums">{streak} Day Streak</div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">Keep discipline active</div>
        </div>
      </div>
    </div>
  );
};
