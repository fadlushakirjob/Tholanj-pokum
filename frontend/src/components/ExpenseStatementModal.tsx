import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, FileText, Printer, X } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ExpenseStatement } from '../types';
import { extractApiError, formatCurrency, formatDate } from '../utils/format';

interface ExpenseStatementModalProps {
  open: boolean;
  onClose: () => void;
  activeFilters?: {
    search?: string;
    category?: string;
    payment_method?: string;
    date_from?: string;
    date_to?: string;
    ordering?: string;
  };
}

const escapeCsvField = (value: string | number | null | undefined): string => {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

export const ExpenseStatementModal: React.FC<ExpenseStatementModalProps> = ({
  open,
  onClose,
  activeFilters,
}) => {
  const { user, financialProfile } = useAuth();
  const { showToast } = useToast();

  const hasActiveFilters = Boolean(
    activeFilters &&
      (activeFilters.search?.trim() ||
        activeFilters.category ||
        activeFilters.payment_method ||
        activeFilters.date_from ||
        activeFilters.date_to)
  );

  const [scope, setScope] = useState<'all' | 'filtered'>('all');
  const [statement, setStatement] = useState<ExpenseStatement | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setScope('all');
    }
  }, [open]);

  const loadStatement = useCallback(async () => {
    if (!open) return;
    setLoading(true);
    setError('');
    try {
      const params: Record<string, string> = {
        ordering: activeFilters?.ordering || '-date,-time',
      };
      if (scope === 'filtered' && activeFilters) {
        if (activeFilters.search?.trim()) params.search = activeFilters.search.trim();
        if (activeFilters.category) params.category = activeFilters.category;
        if (activeFilters.payment_method) params.payment_method = activeFilters.payment_method;
        if (activeFilters.date_from) params.date_from = activeFilters.date_from;
        if (activeFilters.date_to) params.date_to = activeFilters.date_to;
      }
      const resp = await api.get<ExpenseStatement>('/expenses/statement/', { params });
      setStatement(resp.data);
    } catch (err) {
      setError(extractApiError(err, 'Could not load expense statement.'));
    } finally {
      setLoading(false);
    }
  }, [open, scope, activeFilters]);

  useEffect(() => {
    loadStatement();
  }, [loadStatement]);

  const currency = statement?.currency || financialProfile?.currency || 'INR';

  // Compute cumulative running totals cleanly in statement order
  const ledgerRows = useMemo(() => {
    if (!statement) return [];
    let running = 0;
    return statement.expenses.map((exp, index) => {
      running += parseFloat(exp.amount || '0');
      return {
        index: index + 1,
        expense: exp,
        runningTotal: running.toFixed(2),
      };
    });
  }, [statement]);

  const handleDownloadCsv = () => {
    if (!statement) return;
    const headers = ['#', 'Date', 'Time', 'Title', 'Category', 'Payment Method', 'Notes', 'Amount', 'Cumulative Total'];
    const rows = ledgerRows.map(({ index, expense, runningTotal }) => [
      index,
      expense.date,
      (expense.time || '').slice(0, 5),
      expense.title,
      expense.category_name,
      expense.payment_method.toUpperCase(),
      expense.notes || '',
      expense.amount,
      runningTotal,
    ]);
    rows.push([]);
    rows.push(['', '', '', 'TOTAL', `${statement.total_count} entries`, '', '', statement.total_amount, '']);

    const csv = [headers, ...rows].map((row) => row.map(escapeCsvField).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `tholanju_pokum_expense_statement_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
    showToast('Expense statement CSV downloaded.', 'success');
  };

  const handlePrint = () => {
    document.body.classList.add('printing-statement');
    const cleanup = () => document.body.classList.remove('printing-statement');
    window.addEventListener('afterprint', cleanup, { once: true });
    window.print();
    setTimeout(cleanup, 1500);
  };

  if (!open) return null;

  return createPortal(
    <div
      className="statement-print-backdrop fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="expense-statement-heading"
    >
      <div
        className="statement-print-sheet w-full max-w-5xl h-[92vh] sm:h-auto sm:max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-charcoal-700 bg-white dark:bg-charcoal-900 shadow-2xl animate-fade-slide-up overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Action Bar */}
        <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-charcoal-800 px-4 sm:px-6 py-4 shrink-0">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-500">
                <FileText className="h-5 w-5" />
              </div>
              <div>
                <h2 id="expense-statement-heading" className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                  Expense Statement
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Structured account ledger of your expenses
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="sm:hidden rounded-lg p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-charcoal-800"
              aria-label="Close statement"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {hasActiveFilters && (
              <div className="inline-flex rounded-xl border border-slate-200 dark:border-charcoal-700 bg-slate-100 dark:bg-charcoal-950 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setScope('all')}
                  className={`rounded-lg px-2.5 py-1.5 font-semibold transition ${
                    scope === 'all'
                      ? 'bg-emerald-500 text-charcoal-950'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  All Expenses
                </button>
                <button
                  type="button"
                  onClick={() => setScope('filtered')}
                  className={`rounded-lg px-2.5 py-1.5 font-semibold transition ${
                    scope === 'filtered'
                      ? 'bg-emerald-500 text-charcoal-950'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Filtered Only
                </button>
              </div>
            )}

            <button
              type="button"
              disabled={!statement || statement.total_count === 0}
              onClick={handleDownloadCsv}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20 disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5" /> CSV
            </button>

            <button
              type="button"
              disabled={!statement}
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-charcoal-950 disabled:opacity-40"
            >
              <Printer className="h-3.5 w-3.5" /> Print / PDF
            </button>

            <button
              type="button"
              onClick={onClose}
              className="hidden sm:inline-flex rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-charcoal-800"
              aria-label="Close statement"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Statement Body */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-6">
          {loading ? (
            <div className="space-y-4">
              <div className="h-24 rounded-2xl bg-slate-100 dark:bg-charcoal-800 animate-pulse" />
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="h-20 rounded-2xl bg-slate-100 dark:bg-charcoal-800 animate-pulse" />
                <div className="h-20 rounded-2xl bg-slate-100 dark:bg-charcoal-800 animate-pulse" />
                <div className="h-20 rounded-2xl bg-slate-100 dark:bg-charcoal-800 animate-pulse" />
                <div className="h-20 rounded-2xl bg-slate-100 dark:bg-charcoal-800 animate-pulse" />
              </div>
              <div className="h-56 rounded-2xl bg-slate-100 dark:bg-charcoal-800 animate-pulse" />
            </div>
          ) : error ? (
            <div className="rounded-2xl border border-rose-300 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 p-6 text-center space-y-3">
              <p className="text-sm font-medium text-rose-700 dark:text-rose-300">{error}</p>
              <button
                type="button"
                onClick={loadStatement}
                className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-charcoal-950"
              >
                Retry
              </button>
            </div>
          ) : statement ? (
            <>
              {/* Statement Header Block */}
              <div className="rounded-2xl border border-slate-200 dark:border-charcoal-800 bg-slate-50 dark:bg-charcoal-950 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                    Tholanju Pokum • Official Expense Statement
                  </div>
                  <h3 className="mt-1 text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white">
                    {user?.full_name || 'Account Holder'}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{user?.email}</p>
                </div>

                <div className="grid grid-cols-2 sm:text-right gap-x-6 gap-y-1 text-xs">
                  <div>
                    <div className="text-slate-400">Statement Scope</div>
                    <div className="font-semibold text-slate-900 dark:text-white">
                      {scope === 'filtered' ? 'Filtered Expenses' : 'All Expenses'}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">Period Covered</div>
                    <div className="font-semibold text-slate-900 dark:text-white">
                      {statement.period_start && statement.period_end
                        ? `${formatDate(statement.period_start)} – ${formatDate(statement.period_end)}`
                        : 'No entries yet'}
                    </div>
                  </div>
                  <div className="col-span-2 sm:col-span-2 mt-1 text-[11px] text-slate-400">
                    Generated on {new Date(statement.generated_at).toLocaleString('en-IN')} • Currency: {currency}
                  </div>
                </div>
              </div>

              {/* 4 Summary Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="rounded-2xl border border-slate-200 dark:border-charcoal-800 bg-white dark:bg-charcoal-950 p-3.5 sm:p-4">
                  <div className="text-xs text-slate-500 dark:text-slate-400">Total Spent</div>
                  <div className="mt-1 text-lg sm:text-xl font-extrabold tabular-nums text-rose-600 dark:text-rose-400">
                    {formatCurrency(statement.total_amount, currency)}
                  </div>
                </div>
                <div className="rounded-2xl border border-slate-200 dark:border-charcoal-800 bg-white dark:bg-charcoal-950 p-3.5 sm:p-4">
                  <div className="text-xs text-slate-500 dark:text-slate-400">Total Entries</div>
                  <div className="mt-1 text-lg sm:text-xl font-extrabold tabular-nums text-slate-900 dark:text-white">
                    {statement.total_count}
                  </div>
                </div>
                <div className="rounded-2xl border border-slate-200 dark:border-charcoal-800 bg-white dark:bg-charcoal-950 p-3.5 sm:p-4">
                  <div className="text-xs text-slate-500 dark:text-slate-400">Average / Expense</div>
                  <div className="mt-1 text-lg sm:text-xl font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400">
                    {formatCurrency(statement.average_amount, currency)}
                  </div>
                </div>
                <div className="rounded-2xl border border-slate-200 dark:border-charcoal-800 bg-white dark:bg-charcoal-950 p-3.5 sm:p-4">
                  <div className="text-xs text-slate-500 dark:text-slate-400">Highest Single</div>
                  <div className="mt-1 text-lg sm:text-xl font-extrabold tabular-nums text-amber-500 dark:text-amber-400">
                    {formatCurrency(statement.highest_amount, currency)}
                  </div>
                </div>
              </div>

              {/* Category & Payment Method Summaries */}
              {statement.total_count > 0 && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="rounded-2xl border border-slate-200 dark:border-charcoal-800 p-4 space-y-3">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Breakdown by Category
                    </h4>
                    <div className="space-y-2.5">
                      {statement.category_breakdown.map((cat) => (
                        <div key={cat.name} className="space-y-1">
                          <div className="flex items-center justify-between text-xs gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className="h-2.5 w-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: cat.color }}
                              />
                              <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                                {cat.name}
                              </span>
                              <span className="text-slate-400 shrink-0">({cat.count})</span>
                            </div>
                            <span className="font-bold tabular-nums text-slate-900 dark:text-white shrink-0">
                              {formatCurrency(cat.amount, currency)} • {cat.percent.toFixed(1)}%
                            </span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-charcoal-800 overflow-hidden">
                            <div
                              className="h-full rounded-full"
                              style={{ width: `${Math.min(100, cat.percent)}%`, backgroundColor: cat.color }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-200 dark:border-charcoal-800 p-4 space-y-3">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Breakdown by Payment Method
                    </h4>
                    <div className="space-y-2">
                      {statement.payment_breakdown.map((pay) => (
                        <div
                          key={pay.method}
                          className="flex items-center justify-between rounded-xl bg-slate-50 dark:bg-charcoal-950 px-3 py-2 text-xs border border-slate-200/70 dark:border-charcoal-800"
                        >
                          <div className="flex items-center gap-2">
                            <span className="rounded-md bg-emerald-500/10 px-2 py-0.5 text-[11px] font-bold uppercase text-emerald-600 dark:text-emerald-400">
                              {pay.method}
                            </span>
                            <span className="text-slate-500 dark:text-slate-400">
                              {pay.count} {pay.count === 1 ? 'entry' : 'entries'}
                            </span>
                          </div>
                          <div className="font-bold tabular-nums text-slate-900 dark:text-white">
                            {formatCurrency(pay.amount, currency)}{' '}
                            <span className="text-slate-400 font-normal">({pay.percent.toFixed(1)}%)</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Itemized Expense Ledger */}
              <div className="rounded-2xl border border-slate-200 dark:border-charcoal-800 overflow-hidden">
                <div className="border-b border-slate-200 dark:border-charcoal-800 bg-slate-50 dark:bg-charcoal-950 px-4 py-3 flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    Itemized Expense Ledger
                  </h4>
                  <span className="text-xs text-slate-400">{statement.total_count} entries</span>
                </div>

                {ledgerRows.length === 0 ? (
                  <div className="p-8 text-center text-sm text-slate-400">
                    No expenses recorded for this selection yet.
                  </div>
                ) : (
                  <>
                    {/* Phone Card Ledger (< sm) */}
                    <div className="sm:hidden divide-y divide-slate-200 dark:divide-charcoal-800">
                      {ledgerRows.map(({ index, expense, runningTotal }) => (
                        <div key={expense.id} className="p-3.5 space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="text-[11px] font-mono text-slate-400">#{index}</span>
                                <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                                  {expense.title}
                                </span>
                              </div>
                              <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                                {formatDate(expense.date)}
                                {expense.time ? ` • ${expense.time.slice(0, 5)}` : ''} • {expense.category_name} •{' '}
                                <span className="uppercase">{expense.payment_method}</span>
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <div className="text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                                {formatCurrency(expense.amount, currency)}
                              </div>
                              <div className="text-[10px] tabular-nums text-slate-400">
                                Cum: {formatCurrency(runningTotal, currency)}
                              </div>
                            </div>
                          </div>
                          {expense.notes && (
                            <p className="text-xs text-slate-500 dark:text-slate-400">{expense.notes}</p>
                          )}
                        </div>
                      ))}
                      <div className="bg-slate-50 dark:bg-charcoal-950 px-3.5 py-3 flex items-center justify-between">
                        <span className="text-xs font-bold uppercase text-slate-600 dark:text-slate-300">
                          Grand Total ({statement.total_count})
                        </span>
                        <span className="text-base font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400">
                          {formatCurrency(statement.total_amount, currency)}
                        </span>
                      </div>
                    </div>

                    {/* Desktop Statement Table (>= sm) */}
                    <div className="hidden sm:block overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 dark:bg-charcoal-950 text-slate-500 dark:text-slate-400 uppercase tracking-wider border-b border-slate-200 dark:border-charcoal-800">
                          <tr>
                            <th className="px-4 py-2.5 w-12">#</th>
                            <th className="px-4 py-2.5">Date & Time</th>
                            <th className="px-4 py-2.5">Particulars</th>
                            <th className="px-4 py-2.5">Category</th>
                            <th className="px-4 py-2.5">Method</th>
                            <th className="px-4 py-2.5 text-right">Amount</th>
                            <th className="px-4 py-2.5 text-right">Cumulative</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 dark:divide-charcoal-800">
                          {ledgerRows.map(({ index, expense, runningTotal }) => (
                            <tr key={expense.id} className="hover:bg-slate-50 dark:hover:bg-charcoal-800/40">
                              <td className="px-4 py-2.5 font-mono text-slate-400">{index}</td>
                              <td className="px-4 py-2.5 whitespace-nowrap text-slate-600 dark:text-slate-300">
                                <div>{formatDate(expense.date)}</div>
                                {expense.time && (
                                  <div className="text-[11px] text-slate-400">{expense.time.slice(0, 5)}</div>
                                )}
                              </td>
                              <td className="px-4 py-2.5">
                                <div className="font-semibold text-slate-900 dark:text-white">{expense.title}</div>
                                {expense.notes && (
                                  <div className="text-[11px] text-slate-400 truncate max-w-xs">{expense.notes}</div>
                                )}
                              </td>
                              <td className="px-4 py-2.5">
                                <span
                                  className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium"
                                  style={{
                                    backgroundColor: `${expense.category_color}22`,
                                    color: expense.category_color,
                                  }}
                                >
                                  {expense.category_name}
                                </span>
                              </td>
                              <td className="px-4 py-2.5 uppercase font-medium text-slate-600 dark:text-slate-300">
                                {expense.payment_method}
                              </td>
                              <td className="px-4 py-2.5 text-right font-bold tabular-nums text-slate-900 dark:text-white">
                                {formatCurrency(expense.amount, currency)}
                              </td>
                              <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-500 dark:text-slate-400">
                                {formatCurrency(runningTotal, currency)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot className="bg-slate-50 dark:bg-charcoal-950 border-t-2 border-slate-200 dark:border-charcoal-700">
                          <tr>
                            <td colSpan={5} className="px-4 py-3 text-xs font-bold uppercase text-slate-600 dark:text-slate-300">
                              Grand Total ({statement.total_count} {statement.total_count === 1 ? 'expense' : 'expenses'})
                            </td>
                            <td className="px-4 py-3 text-right text-sm font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400">
                              {formatCurrency(statement.total_amount, currency)}
                            </td>
                            <td className="px-4 py-3 text-right font-mono text-xs text-slate-400">—</td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </>
                )}
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>,
    document.body
  );
};
