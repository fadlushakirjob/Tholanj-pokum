import React from 'react';
import { createPortal } from 'react-dom';
import { Calendar, Clock, CreditCard, FileText, Pencil, Trash2, X } from 'lucide-react';
import { Expense } from '../types';
import { formatCurrency, formatDate } from '../utils/format';

interface ExpenseModalProps {
  expense: Expense | null;
  currency: string;
  onClose: () => void;
  onEdit: (expense: Expense) => void;
  onDelete: (id: number) => void;
}

export const ExpenseModal: React.FC<ExpenseModalProps> = ({
  expense,
  currency,
  onClose,
  onEdit,
  onDelete,
}) => {
  if (!expense) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm p-0 sm:p-4" onClick={onClose}>
      <div
        className="w-full max-w-md rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-charcoal-700 bg-white dark:bg-charcoal-900 p-5 sm:p-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl animate-fade-slide-up max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <span
              className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium"
              style={{ backgroundColor: `${expense.category_color}22`, color: expense.category_color }}
            >
              {expense.category_name}
            </span>
            <h3 className="mt-2 text-lg font-bold text-slate-900 dark:text-white">{expense.title}</h3>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-charcoal-800">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 rounded-xl bg-slate-100 dark:bg-charcoal-950 p-4 border border-slate-200 dark:border-charcoal-800">
          <div className="text-xs text-slate-500 dark:text-slate-400">Amount Spent</div>
          <div className="mt-1 text-3xl font-extrabold tabular-nums text-emerald-500 dark:text-emerald-400">
            {formatCurrency(expense.amount, currency)}
          </div>
        </div>

        <div className="mt-4 space-y-2.5 text-sm">
          <div className="flex items-center gap-2.5 text-slate-600 dark:text-slate-300">
            <Calendar className="h-4 w-4 text-slate-400" />
            <span>{formatDate(expense.date)}</span>
          </div>
          <div className="flex items-center gap-2.5 text-slate-600 dark:text-slate-300">
            <Clock className="h-4 w-4 text-slate-400" />
            <span>{(expense.time || '').slice(0, 5) || '—'}</span>
          </div>
          <div className="flex items-center gap-2.5 text-slate-600 dark:text-slate-300">
            <CreditCard className="h-4 w-4 text-slate-400" />
            <span className="uppercase">{expense.payment_method}</span>
          </div>
          {expense.notes && (
            <div className="flex items-start gap-2.5 text-slate-600 dark:text-slate-300">
              <FileText className="h-4 w-4 text-slate-400 mt-0.5 shrink-0" />
              <span>{expense.notes}</span>
            </div>
          )}
        </div>

        {expense.receipt_image && (
          <div className="mt-4">
            <div className="text-xs font-medium text-slate-400 mb-1.5">Receipt</div>
            <img
              src={expense.receipt_image}
              alt="Expense receipt"
              className="max-h-48 w-full object-cover rounded-xl border border-charcoal-700"
            />
          </div>
        )}

        <div className="mt-6 flex items-center justify-end gap-2.5 border-t border-slate-200 dark:border-charcoal-800 pt-4">
          <button
            onClick={() => onDelete(expense.id)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-400 hover:bg-rose-500/20"
          >
            <Trash2 className="h-3.5 w-3.5" /> Delete
          </button>
          <button
            onClick={() => {
              onClose();
              onEdit(expense);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-charcoal-950 hover:bg-emerald-600"
          >
            <Pencil className="h-3.5 w-3.5" /> Edit
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
