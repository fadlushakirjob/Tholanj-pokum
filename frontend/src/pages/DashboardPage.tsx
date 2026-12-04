import React, { useCallback, useEffect, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  Coins,
  PiggyBank,
  Receipt,
  ShieldAlert,
  TrendingDown,
  Wallet,
} from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import api from '../services/api';
import { DashboardPayload } from '../types';
import { formatCurrency, formatDate, extractApiError } from '../utils/format';
import { CategoryChart } from '../components/CategoryChart';
import { DailySpendingWidget } from '../components/DailySpendingWidget';
import { DashboardCard } from '../components/DashboardCard';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { MonthlyChart } from '../components/MonthlyChart';
import { MotivationalMessage } from '../components/MotivationalMessage';
import { SavingsCheckInModal } from '../components/SavingsCheckInModal';
import { SavingsProgress } from '../components/SavingsProgress';
import { useAuth } from '../context/AuthContext';

const getCheckInSkipKey = (userId?: number) =>
  userId ? `tp_checkin_skipped_${userId}` : 'tp_checkin_skipped_session';

export const DashboardPage: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const { refreshSignal } = useOutletContext<{ refreshSignal: number }>();
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [checkInOpen, setCheckInOpen] = useState(false);
  const [checkInMode, setCheckInMode] = useState<'checkin' | 'decrease'>('checkin');

  const loadDashboard = useCallback(async () => {
    setError('');
    try {
      const resp = await api.get<DashboardPayload>('/analytics/dashboard/');
      setData(resp.data);
      const skipped = sessionStorage.getItem(getCheckInSkipKey(user?.id)) === '1';
      if (resp.data.savings.should_prompt_checkin && !skipped) {
        setCheckInOpen(true);
      }
    } catch (err) {
      setError(extractApiError(err, 'Could not load dashboard data.'));
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard, refreshSignal]);

  if (loading) {
    return (
      <div className="space-y-6">
        <LoadingSkeleton className="h-24 w-full" />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <LoadingSkeleton className="h-32" count={4} />
        </div>
        <LoadingSkeleton className="h-72 w-full" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-2xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 p-6 text-center space-y-3">
        <p className="text-sm font-medium text-rose-700 dark:text-rose-300">{error || 'Unable to load dashboard.'}</p>
        <button
          onClick={() => {
            setLoading(true);
            loadDashboard();
          }}
          className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-white"
        >
          Retry
        </button>
      </div>
    );
  }

  const { profile, summary, savings } = data;
  const currency = profile.currency;

  return (
    <div className="space-y-6 animate-fade-slide-up">
      {/* Savings Reminder Banner on Dashboard Entry */}
      <div className="rounded-2xl border border-emerald-200 bg-gradient-to-r from-emerald-50 via-white to-lime-50/70 dark:border-emerald-500/30 dark:bg-gradient-to-r dark:from-emerald-500/12 dark:via-charcoal-900 dark:to-charcoal-900 p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400 shrink-0">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-extrabold uppercase tracking-wider text-emerald-700 dark:text-lime-400">
              THOLANJU POKUM — Don’t let your money tholanju pokum!
            </div>
            <p className="mt-1 text-sm text-slate-700 dark:text-slate-200">
              You promised to save{' '}
              <span className="font-bold text-slate-900 dark:text-white">{formatCurrency(savings.savings_target, currency)}</span>{' '}
              this month. Saved:{' '}
              <span className="font-bold text-emerald-600 dark:text-emerald-400">
                {formatCurrency(savings.current_reported_savings, currency)}
              </span>{' '}
              • Remaining goal:{' '}
              <span className="font-bold text-amber-600 dark:text-amber-300">
                {formatCurrency(savings.remaining_to_goal, currency)}
              </span>{' '}
              ({savings.progress_percent.toFixed(0)}%)
            </p>
          </div>
        </div>
        <button
          onClick={() => setCheckInOpen(true)}
          className="w-full md:w-auto shrink-0 rounded-xl bg-emerald-500 hover:bg-emerald-600 dark:bg-lime-400 dark:hover:bg-lime-300 px-4 py-2.5 text-xs font-bold text-white dark:text-charcoal-950 transition"
        >
          {savings.checked_in_today ? 'Update Today’s Savings' : 'Log Savings Check-in'}
        </button>
      </div>

      {/* Daily >1000 Expense Warning */}
      {summary.daily_expense_warning && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 dark:border-amber-500/40 dark:bg-amber-500/10 px-4 py-3.5 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="text-sm font-medium text-amber-900 dark:text-amber-200">
            {summary.daily_expense_warning}
          </div>
        </div>
      )}

      {/* Motivational Message + Streak */}
      <MotivationalMessage
        message={data.motivational_message}
        mode={profile.motivation_mode}
        streak={profile.current_streak}
      />

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <DashboardCard
          title="Monthly Salary"
          value={formatCurrency(summary.monthly_salary, currency)}
          subtitle={`Extra income: ${formatCurrency(summary.extra_income, currency)}`}
          icon={Coins}
          accent="emerald"
        />
        <DashboardCard
          title="Total Expenses"
          value={formatCurrency(summary.total_expenses, currency)}
          subtitle={`Today: ${formatCurrency(summary.today_expenses, currency)} • Week: ${formatCurrency(summary.weekly_expenses, currency)}`}
          icon={TrendingDown}
          accent={summary.budget_exceeded ? 'rose' : 'amber'}
        />
        <DashboardCard
          title="Remaining Budget"
          value={formatCurrency(summary.remaining_budget, currency)}
          subtitle={`Of ${formatCurrency(summary.available_budget, currency)} spending budget`}
          icon={Wallet}
          accent={summary.budget_exceeded ? 'rose' : 'lime'}
          badge={`${summary.budget_utilization_percent.toFixed(0)}% used`}
        />
        <DashboardCard
          title="Reported Savings"
          value={formatCurrency(savings.current_reported_savings, currency)}
          subtitle={`Target: ${formatCurrency(savings.savings_target, currency)}`}
          icon={PiggyBank}
          accent="emerald"
          badge={`${savings.progress_percent.toFixed(0)}%`}
        />
      </div>

      {/* Daily Spending Limit + Savings Progress */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <DailySpendingWidget
          dailyLimit={summary.daily_spending_limit}
          remainingBudget={summary.remaining_budget}
          remainingDays={summary.remaining_days}
          budgetExceeded={summary.budget_exceeded}
          currency={currency}
        />
        <SavingsProgress
          currentSavings={savings.current_reported_savings}
          savingsTarget={savings.savings_target}
          remainingToGoal={savings.remaining_to_goal}
          progressPercent={savings.progress_percent}
          currency={currency}
          onCheckInClick={() => {
            setCheckInMode('checkin');
            setCheckInOpen(true);
          }}
          onDecreaseClick={() => {
            setCheckInMode('decrease');
            setCheckInOpen(true);
          }}
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <MonthlyChart data={data.monthly_spending_chart} currency={currency} />
        <CategoryChart data={data.category_spending} currency={currency} />
      </div>

      {/* Savings Progress Chart + Recent Transactions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-2xl border border-slate-200 dark:border-charcoal-700/80 bg-white dark:bg-charcoal-900/90 p-5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Savings Check-in Trajectory
            </h3>
            <Link to="/savings" className="text-xs font-medium text-emerald-400 hover:underline">
              View history →
            </Link>
          </div>
          {data.savings_progress_chart.length === 0 ? (
            <div className="h-60 flex flex-col items-center justify-center text-xs text-slate-400 gap-2">
              <p>No check-ins recorded yet.</p>
              <button
                onClick={() => setCheckInOpen(true)}
                className="rounded-xl bg-emerald-500/15 border border-emerald-500/30 px-3 py-1.5 text-emerald-400 font-semibold"
              >
                Start First Check-in
              </button>
            </div>
          ) : (
            <div className="mt-4 h-60">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data.savings_progress_chart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#242c33" opacity={0.4} />
                  <XAxis dataKey="date" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                  <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} />
                  <Tooltip
                    formatter={(value: number) => formatCurrency(value, currency)}
                    contentStyle={{
                      backgroundColor: '#14191d',
                      border: '1px solid #242c33',
                      borderRadius: '12px',
                      color: '#f8fafc',
                      fontSize: '12px',
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="amount"
                    name="Reported Savings"
                    stroke="#a3e635"
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: '#a3e635' }}
                  />
                  <Line
                    type="monotone"
                    dataKey="target"
                    name="Target"
                    stroke="#10b981"
                    strokeDasharray="4 4"
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-charcoal-700/80 bg-white dark:bg-charcoal-900/90 p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Receipt className="h-4 w-4 text-emerald-400" />
              Recent Expenses
            </h3>
            <Link
              to="/expenses"
              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400 hover:underline"
            >
              All expenses <ArrowRight className="h-3 w-3" />
            </Link>
          </div>

          {data.recent_transactions.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400">
              No expenses logged yet. Click “Add Expense” in the top bar to start tracking.
            </div>
          ) : (
            <div className="space-y-2.5">
              {data.recent_transactions.map((tx) => (
                <div
                  key={tx.id}
                  className="flex items-center justify-between rounded-xl border border-slate-200/70 dark:border-charcoal-800 bg-slate-50/70 dark:bg-charcoal-950/60 px-3.5 py-2.5"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: tx.category_color }}
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900 dark:text-white truncate">
                        {tx.title}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-2">
                        <span>{tx.category_name}</span>
                        <span>•</span>
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3 w-3" />
                          {formatDate(tx.date)}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                    {formatCurrency(tx.amount, currency)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <SavingsCheckInModal
        open={checkInOpen}
        initialMode={checkInMode}
        previousAmount={savings.current_reported_savings}
        savingsTarget={savings.savings_target}
        currency={currency}
        onClose={() => setCheckInOpen(false)}
        onSkip={() => {
          sessionStorage.setItem(getCheckInSkipKey(user?.id), '1');
          setCheckInOpen(false);
        }}
        onCompleted={() => {
          loadDashboard();
          refreshUser();
        }}
      />
    </div>
  );
};
