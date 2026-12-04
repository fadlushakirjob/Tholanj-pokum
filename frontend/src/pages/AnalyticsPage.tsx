import React, { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import api from '../services/api';
import { AnalyticsOverview } from '../types';
import { CategoryChart } from '../components/CategoryChart';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { extractApiError, formatCurrency } from '../utils/format';

const PERIODS = [
  { id: 'week', label: 'Week' },
  { id: 'month', label: 'This Month' },
  { id: 'prev_month', label: 'Previous Month' },
  { id: '3m', label: '3 Months' },
  { id: '6m', label: '6 Months' },
  { id: 'custom', label: 'Custom' },
];

export const AnalyticsPage: React.FC = () => {
  const [period, setPeriod] = useState('month');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [data, setData] = useState<AnalyticsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params: Record<string, string> = { period };
      if (period === 'custom' && startDate && endDate) {
        params.start_date = startDate;
        params.end_date = endDate;
      }
      const resp = await api.get<AnalyticsOverview>('/analytics/overview/', { params });
      setData(resp.data);
    } catch (err) {
      setError(extractApiError(err, 'Could not load analytics.'));
    } finally {
      setLoading(false);
    }
  }, [period, startDate, endDate]);

  useEffect(() => {
    if (period !== 'custom' || (startDate && endDate)) {
      loadAnalytics();
    }
  }, [loadAnalytics, period, startDate, endDate]);

  if (loading) {
    return (
      <div className="space-y-4">
        <LoadingSkeleton className="h-16" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <LoadingSkeleton className="h-72" count={4} />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-2xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 p-6 text-center space-y-3">
        <p className="text-sm font-medium text-rose-700 dark:text-rose-300">{error || 'Unable to load analytics.'}</p>
        <button onClick={loadAnalytics} className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-white">
          Retry
        </button>
      </div>
    );
  }

  const currency = data.currency;

  return (
    <div className="space-y-6 animate-fade-slide-up">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Financial Analytics</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Real-time visualizations of your expenses, income, and savings discipline ({data.start_date} →{' '}
            {data.end_date}).
          </p>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0 sm:flex-wrap">
          {PERIODS.map((p) => (
            <button
              key={p.id}
              onClick={() => setPeriod(p.id)}
              className={`shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                period === p.id
                  ? 'bg-emerald-500 text-charcoal-950'
                  : 'border border-slate-300 dark:border-charcoal-700 bg-white dark:bg-charcoal-900 text-slate-600 dark:text-slate-300'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {period === 'custom' && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 dark:border-charcoal-800 bg-white dark:bg-charcoal-900 p-4 text-xs">
          <span>Custom Range:</span>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="rounded-lg border border-slate-300 dark:border-charcoal-700 bg-slate-50 dark:bg-charcoal-950 px-3 py-1.5"
          />
          <span>to</span>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="rounded-lg border border-slate-300 dark:border-charcoal-700 bg-slate-50 dark:bg-charcoal-950 px-3 py-1.5"
          />
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Daily Spending Chart */}
        <div className="rounded-2xl border border-slate-200 dark:border-charcoal-800 bg-white dark:bg-charcoal-900 p-5">
          <h3 className="text-sm font-semibold mb-4">Daily Spending</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.daily_spending}>
                <CartesianGrid strokeDasharray="3 3" stroke="#242c33" opacity={0.4} />
                <XAxis dataKey="date" tick={{ fill: '#94a3b8', fontSize: 10 }} />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <Tooltip
                  formatter={(v: number) => formatCurrency(v, currency)}
                  contentStyle={{ backgroundColor: '#14191d', border: '1px solid #242c33', borderRadius: '12px' }}
                />
                <Bar dataKey="amount" name="Spent" fill="#10b981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Category Pie Chart */}
        <CategoryChart data={data.category_pie} currency={currency} title="Category Breakdown" />

        {/* Income vs Expense + Monthly Spending */}
        <div className="rounded-2xl border border-slate-200 dark:border-charcoal-800 bg-white dark:bg-charcoal-900 p-5">
          <h3 className="text-sm font-semibold mb-4">Income vs Expenses (6 Months)</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.income_vs_expense}>
                <CartesianGrid strokeDasharray="3 3" stroke="#242c33" opacity={0.4} />
                <XAxis dataKey="short_month" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <Tooltip
                  formatter={(v: number) => formatCurrency(v, currency)}
                  contentStyle={{ backgroundColor: '#14191d', border: '1px solid #242c33', borderRadius: '12px' }}
                />
                <Legend />
                <Bar dataKey="income" name="Income" fill="#10b981" radius={[6, 6, 0, 0]} />
                <Bar dataKey="expenses" name="Expenses" fill="#f59e0b" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Monthly Comparison Chart */}
        <div className="rounded-2xl border border-slate-200 dark:border-charcoal-800 bg-white dark:bg-charcoal-900 p-5">
          <h3 className="text-sm font-semibold mb-4">This Month vs Previous Month</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.monthly_comparison}>
                <CartesianGrid strokeDasharray="3 3" stroke="#242c33" opacity={0.4} />
                <XAxis dataKey="metric" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <Tooltip
                  formatter={(v: number) => formatCurrency(v, currency)}
                  contentStyle={{ backgroundColor: '#14191d', border: '1px solid #242c33', borderRadius: '12px' }}
                />
                <Legend />
                <Bar dataKey="current" name="Current Month" fill="#a3e635" radius={[6, 6, 0, 0]} />
                <Bar dataKey="previous" name="Previous Month" fill="#475569" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Savings Check-in History Chart */}
        <div className="lg:col-span-2 rounded-2xl border border-slate-200 dark:border-charcoal-800 bg-white dark:bg-charcoal-900 p-5">
          <h3 className="text-sm font-semibold mb-4">Savings Progress & Check-in History</h3>
          {data.savings_history.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-slate-400">
              No savings check-ins recorded in this timeframe.
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data.savings_history}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#242c33" opacity={0.4} />
                  <XAxis dataKey="date" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                  <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} />
                  <Tooltip
                    formatter={(v: number) => formatCurrency(v, currency)}
                    contentStyle={{ backgroundColor: '#14191d', border: '1px solid #242c33', borderRadius: '12px' }}
                  />
                  <Legend />
                  <Line type="monotone" dataKey="amount" name="Reported Savings" stroke="#a3e635" strokeWidth={2.5} />
                  <Line
                    type="monotone"
                    dataKey="target"
                    name="Savings Target"
                    stroke="#10b981"
                    strokeDasharray="4 4"
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
