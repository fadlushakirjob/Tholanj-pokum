import React, { useCallback, useEffect, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import api from '../services/api';
import { MonthlyReport } from '../types';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { useToast } from '../context/ToastContext';
import { extractApiError, formatCurrency } from '../utils/format';

export const ReportsPage: React.FC = () => {
  const { showToast } = useToast();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [report, setReport] = useState<MonthlyReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const resp = await api.get<MonthlyReport>('/analytics/monthly-report/', {
        params: { year, month },
      });
      setReport(resp.data);
    } catch (err) {
      setError(extractApiError(err, 'Could not load monthly report.'));
    } finally {
      setLoading(false);
    }
  }, [year, month]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const handleCsvExport = async () => {
    try {
      const resp = await api.get('/analytics/monthly-report/export/', {
        params: { year, month },
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([resp.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `tholanju_pokum_report_${year}_${String(month).padStart(2, '0')}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch {
      showToast('Failed to export monthly CSV.', 'error');
    }
  };

  if (loading) {
    return <LoadingSkeleton className="h-96 w-full" />;
  }

  if (error || !report) {
    return (
      <div className="rounded-2xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 p-6 text-center space-y-3">
        <p className="text-sm font-medium text-rose-700 dark:text-rose-300">{error || 'Unable to load report.'}</p>
        <button onClick={loadReport} className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-white">
          Retry
        </button>
      </div>
    );
  }

  const currency = report.currency;

  return (
    <div className="space-y-6 animate-fade-slide-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Monthly Financial Report</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Comprehensive month-end summary for {report.month_label}.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full sm:w-auto">
          <select
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            className="w-full sm:w-auto rounded-xl border border-slate-300 dark:border-charcoal-700 bg-white dark:bg-charcoal-900 px-3 py-2 text-base sm:text-sm"
          >
            {Array.from({ length: 12 }).map((_, i) => (
              <option key={i + 1} value={i + 1}>
                {new Date(2025, i, 1).toLocaleString('en-US', { month: 'long' })}
              </option>
            ))}
          </select>
          <input
            type="number"
            inputMode="numeric"
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="w-full sm:w-24 rounded-xl border border-slate-300 dark:border-charcoal-700 bg-white dark:bg-charcoal-900 px-3 py-2 text-base sm:text-sm"
          />
          <button
            onClick={handleCsvExport}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 sm:py-2 text-xs font-semibold text-emerald-600 dark:text-emerald-400"
          >
            <Download className="h-4 w-4" /> CSV
          </button>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2.5 sm:py-2 text-xs font-semibold text-charcoal-950"
          >
            <Printer className="h-4 w-4" /> Print / PDF
          </button>
        </div>
      </div>

      {/* Report Sheet */}
      <div className="rounded-3xl border border-slate-200 dark:border-charcoal-800 bg-white dark:bg-charcoal-900 p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-200 dark:border-charcoal-800 pb-4 gap-2">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-emerald-400">
              Tholanju Pokum Statement
            </div>
            <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1">
              {report.month_label}
            </h2>
          </div>
          <div className="text-xs text-slate-400">
            Period: {report.period_start} to {report.period_end}
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl bg-slate-50 dark:bg-charcoal-950 p-4 border border-slate-200 dark:border-charcoal-800">
            <div className="text-xs text-slate-400">Monthly Income</div>
            <div className="mt-1 text-xl font-bold tabular-nums text-emerald-400">
              {formatCurrency(report.monthly_income, currency)}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              Salary: {formatCurrency(report.salary, currency)} • Extra: {formatCurrency(report.extra_income, currency)}
            </div>
          </div>

          <div className="rounded-2xl bg-slate-50 dark:bg-charcoal-950 p-4 border border-slate-200 dark:border-charcoal-800">
            <div className="text-xs text-slate-400">Total Expenses</div>
            <div className="mt-1 text-xl font-bold tabular-nums text-amber-400">
              {formatCurrency(report.expenses, currency)}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              Budget Utilization: {report.budget_utilization_percent.toFixed(1)}%
            </div>
          </div>

          <div className="rounded-2xl bg-slate-50 dark:bg-charcoal-950 p-4 border border-slate-200 dark:border-charcoal-800">
            <div className="text-xs text-slate-400">Reported Savings</div>
            <div className="mt-1 text-xl font-bold tabular-nums text-lime-400">
              {formatCurrency(report.current_reported_savings, currency)}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              Goal: {formatCurrency(report.savings_goal, currency)} ({report.savings_goal_completion_percent.toFixed(0)}%)
            </div>
          </div>

          <div className="rounded-2xl bg-slate-50 dark:bg-charcoal-950 p-4 border border-slate-200 dark:border-charcoal-800">
            <div className="text-xs text-slate-400">Avg Daily Spending</div>
            <div className="mt-1 text-xl font-bold tabular-nums text-slate-900 dark:text-white">
              {formatCurrency(report.average_daily_spending, currency)}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              Savings change: {parseFloat(report.savings_change) >= 0 ? '+' : ''}
              {formatCurrency(report.savings_change, currency)}
            </div>
          </div>
        </div>

        {/* Highlights + Previous Month Comparison */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
          <div className="rounded-2xl border border-slate-200 dark:border-charcoal-800 p-4">
            <div className="text-xs text-slate-400">Most Expensive Category</div>
            <div className="mt-1 font-bold text-slate-900 dark:text-white">
              {report.most_expensive_category ? report.most_expensive_category.name : '—'}
            </div>
            {report.most_expensive_category && (
              <div className="text-xs text-emerald-400 mt-0.5 tabular-nums">
                {formatCurrency(report.most_expensive_category.amount, currency)} (
                {report.most_expensive_category.percent.toFixed(0)}%)
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-charcoal-800 p-4">
            <div className="text-xs text-slate-400">Most Frequent Expense</div>
            <div className="mt-1 font-bold text-slate-900 dark:text-white">
              {report.most_frequent_expense ? report.most_frequent_expense.title : '—'}
            </div>
            {report.most_frequent_expense && (
              <div className="text-xs text-slate-400 mt-0.5">
                {report.most_frequent_expense.count}x •{' '}
                {formatCurrency(report.most_frequent_expense.total_amount, currency)}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-charcoal-800 p-4">
            <div className="text-xs text-slate-400">Previous Month Comparison</div>
            <div className="mt-1 font-bold text-slate-900 dark:text-white tabular-nums">
              {formatCurrency(report.previous_month.expenses, currency)} prev expenses
            </div>
            <div className="text-xs text-slate-400 mt-0.5">
              Expense delta: {report.previous_month.expense_change_percent >= 0 ? '+' : ''}
              {report.previous_month.expense_change_percent.toFixed(1)}%
            </div>
          </div>
        </div>

        {/* Category Breakdown Table */}
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-3">Category Breakdown</h3>
          {report.category_breakdown.length === 0 ? (
            <p className="text-xs text-slate-400">No expenses logged for this period.</p>
          ) : (
            <div className="space-y-2.5">
              {report.category_breakdown.map((c) => (
                <div key={c.name} className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: c.color }} />
                    <span className="font-medium text-slate-800 dark:text-slate-200">{c.name}</span>
                    <span className="text-slate-400">({c.count} items)</span>
                  </div>
                  <div className="font-bold tabular-nums text-slate-900 dark:text-white">
                    {formatCurrency(c.amount, currency)} ({c.percent.toFixed(1)}%)
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
