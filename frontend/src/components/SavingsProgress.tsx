import React from 'react';
import { ArrowDownRight, ArrowUpRight, PiggyBank } from 'lucide-react';
import { formatCurrency } from '../utils/format';

interface SavingsProgressProps {
  currentSavings: string;
  savingsTarget: string;
  remainingToGoal: string;
  progressPercent: number;
  currency: string;
  onCheckInClick?: () => void;
  onDecreaseClick?: () => void;
}

export const SavingsProgress: React.FC<SavingsProgressProps> = ({
  currentSavings,
  savingsTarget,
  remainingToGoal,
  progressPercent,
  currency,
  onCheckInClick,
  onDecreaseClick,
}) => {
  const clamped = Math.min(100, Math.max(0, progressPercent));

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-charcoal-700/80 bg-white dark:bg-charcoal-900/90 p-5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-600 dark:border-transparent dark:bg-lime-400/15 dark:text-lime-400">
            <PiggyBank className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Savings Goal Progress</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">User-reported savings tracker</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {onDecreaseClick && (
            <button
              onClick={onDecreaseClick}
              className="inline-flex items-center gap-1 rounded-xl border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-400 dark:hover:bg-rose-500/20 transition"
            >
              Decrease <ArrowDownRight className="h-3.5 w-3.5" />
            </button>
          )}
          {onCheckInClick && (
            <button
              onClick={onCheckInClick}
              className="inline-flex items-center gap-1 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-400 dark:hover:bg-emerald-500/20 transition"
            >
              Check In <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className="mt-4 flex items-baseline justify-between">
        <div className="text-2xl font-extrabold tabular-nums text-slate-900 dark:text-white">
          {formatCurrency(currentSavings, currency)}{' '}
          <span className="text-sm font-medium text-slate-500 dark:text-slate-400">
            / {formatCurrency(savingsTarget, currency)}
          </span>
        </div>
        <span className="text-sm font-bold text-emerald-600 dark:text-lime-400 tabular-nums">{clamped.toFixed(0)}%</span>
      </div>

      <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-charcoal-800">
        <div
          className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-lime-400 transition-all duration-500"
          style={{ width: `${clamped}%` }}
        />
      </div>

      <div className="mt-2.5 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
        <span>Remaining to goal: {formatCurrency(remainingToGoal, currency)}</span>
        <span>{clamped >= 100 ? 'Target Achieved!' : 'Keep protecting it'}</span>
      </div>
    </div>
  );
};
