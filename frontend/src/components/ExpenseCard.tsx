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
      className="cursor-pointer rounded-2xl border border-slate-200 dark:border-charcoal-800 bg-white dark:bg-charcoal-900/80 p-4 transition hover:border-emerald-500/40 flex items-center justify-between gap-4"
    >
      <div className="flex items-center gap-3.5 min-w-0">
        <div
          className="h-10 w-10 rounded-xl flex items-center justify-center shrink-0 text-sm font-bold"
          style={{ backgroundColor: `${expense.category_color}22`, color: expense.category_color }}
        >
          {expense.category_name.charAt(0).toUpperCase()}
        </div>
        <div className="min-w-0">
          <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">{expense.title}</div>
          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>{expense.category_name}</span>
            <span>•</span>
            <span>{formatDate(expense.date)}</span>
            <span>•</span>
            <span className="uppercase">{expense.payment_method}</span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-3 shrink-0" onClick={(e) => e.stopPropagation()}>
        <span className="text-sm sm:text-base font-bold tabular-nums text-slate-900 dark:text-white">
          {formatCurrency(expense.amount, currency)}
        </span>
        <button
          onClick={() => onEdit(expense)}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-charcoal-800 hover:text-emerald-400"
          aria-label="Edit expense"
        >
          <Pencil className="h-4 w-4" />
        </button>
        <button
          onClick={() => onDelete(expense.id)}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/10 hover:text-rose-400"
          aria-label="Delete expense"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};
