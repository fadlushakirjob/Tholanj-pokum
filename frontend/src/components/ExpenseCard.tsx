import React from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { Expense } from '../types';
import { formatCurrency, formatDate } from '../utils/format';

interface ExpenseCardProps {
  expense: Expense;
  currency: string;
  onView: (expense: Expense) => void;
  onEdit: (expense: Expense) => void;
  onDelete: (id: number) => void;
}

export const ExpenseCard: React.FC<ExpenseCardProps> = ({
  expense,
  currency,
  onView,
  onEdit,
  onDelete,
}) => {
  return (
    <div
      onClick={() => onView(expense)}
      className="cursor-pointer rounded-2xl border border-slate-200 dark:border-charcoal-800 bg-white dark:bg-charcoal-900/80 p-3.5 sm:p-4 transition hover:border-emerald-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4"
    >
      <div className="flex items-center gap-3 min-w-0">
        <div
          className="h-10 w-10 rounded-xl flex items-center justify-center shrink-0 text-sm font-bold"
          style={{ backgroundColor: `${expense.category_color}22`, color: expense.category_color }}
        >
          {expense.category_name.charAt(0).toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">{expense.title}</div>
            <span className="sm:hidden text-sm font-bold tabular-nums text-slate-900 dark:text-white shrink-0">
              {formatCurrency(expense.amount, currency)}
            </span>
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
            <span>{expense.category_name}</span>
            <span>•</span>
            <span>{formatDate(expense.date)}</span>
            <span>•</span>
            <span className="uppercase">{expense.payment_method}</span>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-end gap-2 sm:gap-3 shrink-0" onClick={(e) => e.stopPropagation()}>
        <span className="hidden sm:inline text-base font-bold tabular-nums text-slate-900 dark:text-white">
          {formatCurrency(expense.amount, currency)}
        </span>
        <button
          onClick={() => onEdit(expense)}
          className="rounded-lg p-2 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-charcoal-800 hover:text-emerald-600 dark:hover:text-emerald-400"
          aria-label="Edit expense"
        >
          <Pencil className="h-4 w-4" />
        </button>
        <button
          onClick={() => onDelete(expense.id)}
          className="rounded-lg p-2 text-slate-500 dark:text-slate-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 hover:text-rose-500 dark:hover:text-rose-400"
          aria-label="Delete expense"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
