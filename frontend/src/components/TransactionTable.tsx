import React from 'react';
import { TransactionRecord } from '../types';
import { formatCurrency, formatDate } from '../utils/format';

interface TransactionTableProps {
  transactions: TransactionRecord[];
  currency: string;
}

export const TransactionTable: React.FC<TransactionTableProps> = ({ transactions, currency }) => {
  const statusStyles: Record<string, string> = {
    success: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30',
    pending: 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30',
    failed: 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30',
    refunded: 'bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/30',
  };

  return (
    <>
      {/* Phone-friendly Card List */}
      <div className="sm:hidden space-y-2.5">
        {transactions.map((tx) => (
          <div
            key={tx.id}
            className="rounded-2xl border border-slate-200 dark:border-charcoal-800 bg-white dark:bg-charcoal-900 p-4 space-y-2"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                  {tx.title}
                </div>
                <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {tx.category_name || 'General'} • {formatDate(tx.date)}
                </div>
              </div>
              <div className="text-sm font-bold tabular-nums text-slate-900 dark:text-white shrink-0">
                {formatCurrency(tx.amount, currency)}
              </div>
            </div>
            <div className="flex items-center justify-between text-[11px] pt-1 border-t border-slate-100 dark:border-charcoal-800">
              <span className="uppercase text-slate-500 dark:text-slate-400 font-medium">
                {tx.payment_method} {tx.reference_id ? `• ${tx.reference_id}` : ''}
              </span>
              <span
                className={`inline-flex rounded-full border px-2 py-0.5 font-semibold capitalize ${
                  statusStyles[tx.status] || statusStyles.success
                }`}
              >
                {tx.status}
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Tablet & Desktop Table */}
      <div className="hidden sm:block overflow-x-auto rounded-2xl border border-slate-200 dark:border-charcoal-800 bg-white dark:bg-charcoal-900">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 dark:border-charcoal-800 bg-slate-50 dark:bg-charcoal-950/60 text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <tr>
              <th className="px-4 py-3.5">Title</th>
              <th className="px-4 py-3.5">Category</th>
              <th className="px-4 py-3.5">Date</th>
              <th className="px-4 py-3.5">Method</th>
              <th className="px-4 py-3.5">Type</th>
              <th className="px-4 py-3.5">Status</th>
              <th className="px-4 py-3.5">Reference ID</th>
              <th className="px-4 py-3.5 text-right">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-charcoal-800">
            {transactions.map((tx) => (
              <tr key={tx.id} className="hover:bg-slate-50 dark:hover:bg-charcoal-800/40 transition">
                <td className="px-4 py-3.5 font-medium text-slate-900 dark:text-white">{tx.title}</td>
                <td className="px-4 py-3.5 text-xs text-slate-500 dark:text-slate-300">
                  {tx.category_name || 'General'}
                </td>
                <td className="px-4 py-3.5 text-xs text-slate-500 dark:text-slate-400">
                  {formatDate(tx.date)}
                </td>
                <td className="px-4 py-3.5 text-xs uppercase text-slate-500 dark:text-slate-400">
                  {tx.payment_method}
                </td>
                <td className="px-4 py-3.5 text-xs text-slate-500 dark:text-slate-300 capitalize">
                  {tx.transaction_type.replace('_', ' ')}
                </td>
                <td className="px-4 py-3.5">
                  <span
                    className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                      statusStyles[tx.status] || statusStyles.success
                    }`}
                  >
                    {tx.status}
                  </span>
                </td>
                <td className="px-4 py-3.5 font-mono text-xs text-slate-400">
                  {tx.reference_id || '—'}
                </td>
                <td className="px-4 py-3.5 text-right font-bold tabular-nums text-slate-900 dark:text-white">
                  {formatCurrency(tx.amount, currency)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
};
