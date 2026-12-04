import React from 'react';
import { AlertTriangle, CalendarDays, Gauge } from 'lucide-react';
import { formatCurrency } from '../utils/format';

interface DailySpendingWidgetProps {
  dailyLimit: string;
  remainingBudget: string;
  remainingDays: number;
  budgetExceeded: boolean;
  currency: string;
}

export const DailySpendingWidget: React.FC<DailySpendingWidgetProps> = ({
  dailyLimit,
  remainingBudget,
  remainingDays,
  budgetExceeded,
  currency,
}) => {
  return (
    <div
      className={`rounded-2xl border p-5 transition ${
        budgetExceeded
          ? 'border-rose-200 bg-rose-50 dark:border-rose-500/40 dark:bg-rose-500/10'
          : 'border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-lime-50/70 dark:border-emerald-500/30 dark:from-emerald-500/10 dark:via-charcoal-900 dark:to-charcoal-900'
      }`}
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
          Safe Daily Spending Limit
        </span>
        {budgetExceeded ? (
          <AlertTriangle className="h-5 w-5 text-rose-500 dark:text-rose-400" />
        ) : (
          <Gauge className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
        )}
      </div>

      {budgetExceeded ? (
        <div className="mt-3">
          <div className="text-2xl font-extrabold text-rose-600 dark:text-rose-400 tabular-nums">
            {formatCurrency(0, currency)} / day
          </div>
          <p className="mt-1.5 text-xs text-rose-600 dark:text-rose-300">
            Budget exceeded by {formatCurrency(Math.abs(parseFloat(remainingBudget || '0')), currency)}. Pause
            discretionary spending for the remaining {remainingDays} days.
          </p>
        </div>
      ) : (
        <div className="mt-3">
          <div className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums leading-snug">
            You can safely spend{' '}
            <span className="text-emerald-600 dark:text-lime-400">{formatCurrency(dailyLimit, currency)}</span> per day
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1">
              <CalendarDays className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
              {remainingDays} days left in period
            </span>
            <span>Remaining budget: {formatCurrency(remainingBudget, currency)}</span>
          </div>
        </div>
      )}
    </div>
  );
};
