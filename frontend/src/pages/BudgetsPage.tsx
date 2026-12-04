import React, { useCallback, useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { AlertTriangle, Coins, Plus, Trash2, Wallet } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Category, CategoryBudgetItem, Income, MonthlyBudget } from '../types';
import { extractApiError, formatCurrency, formatDate } from '../utils/format';

export const BudgetsPage: React.FC = () => {
  const { financialProfile } = useAuth();
  const { showToast } = useToast();
  const { refreshSignal, triggerRefresh } = useOutletContext<{
    refreshSignal: number;
    triggerRefresh: () => void;
  }>();

  const currency = financialProfile?.currency || 'INR';
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);

  const [overview, setOverview] = useState<Record<string, string | number | boolean>>({});
  const [categoryBudgets, setCategoryBudgets] = useState<CategoryBudgetItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [historicalBudgets, setHistoricalBudgets] = useState<MonthlyBudget[]>([]);
  const [incomes, setIncomes] = useState<Income[]>([]);

  // Category budget form
  const [catId, setCatId] = useState<number | ''>('');
  const [catAmount, setCatAmount] = useState('');

  // Income form
  const [incSource, setIncSource] = useState('');
  const [incType, setIncType] = useState<'freelance' | 'bonus' | 'salary' | 'investment' | 'other'>('freelance');
  const [incAmount, setIncAmount] = useState('');
  const [incDate, setIncDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [incNotes, setIncNotes] = useState('');

  const loadData = useCallback(async () => {
    try {
      const [cbRes, catRes, histRes, incRes] = await Promise.all([
        api.get('/finance/category-budgets/summary/', { params: { year, month } }),
        api.get<Category[]>('/expenses/categories/'),
        api.get<MonthlyBudget[]>('/finance/monthly-budgets/'),
        api.get('/finance/incomes/', { params: { year, month } }),
      ]);
      setOverview(cbRes.data.overview || {});
      setCategoryBudgets(cbRes.data.category_budgets || []);
      setCategories(catRes.data || []);
      if (catRes.data?.length) {
        setCatId((prev) => prev || catRes.data[0].id);
      }
      setHistoricalBudgets(histRes.data || []);
      setIncomes(incRes.data.results || incRes.data || []);
    } catch (err) {
      showToast(extractApiError(err, 'Failed to load budget data.'), 'error');
    }
  }, [year, month, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData, refreshSignal]);

  const handleSaveCategoryBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catId) return;
    try {
      await api.post('/finance/category-budgets/', {
        category: catId,
        year,
        month,
        amount: catAmount,
      });
      setCatAmount('');
      showToast('Category budget saved!', 'success');
      loadData();
      triggerRefresh();
    } catch (err) {
      showToast(extractApiError(err, 'Could not save category budget.'), 'error');
    }
  };

  const handleDeleteCategoryBudget = async (id: number) => {
    try {
      await api.delete(`/finance/category-budgets/${id}/`);
      showToast('Category budget removed.', 'success');
      loadData();
    } catch (err) {
      showToast(extractApiError(err, 'Could not remove category budget.'), 'error');
    }
  };

  const handleAddIncome = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/finance/incomes/', {
        source: incSource,
        source_type: incType,
        amount: incAmount,
        date: incDate,
        notes: incNotes,
      });
      setIncSource('');
      setIncAmount('');
      setIncNotes('');
      showToast('Income recorded!', 'success');
      loadData();
      triggerRefresh();
    } catch (err) {
      showToast(extractApiError(err, 'Could not add income.'), 'error');
    }
  };

  const handleDeleteIncome = async (id: number) => {
    try {
      await api.delete(`/finance/incomes/${id}/`);
      showToast('Income deleted.', 'success');
      loadData();
      triggerRefresh();
    } catch (err) {
      showToast(extractApiError(err, 'Could not delete income.'), 'error');
    }
  };

  return (
    <div className="space-y-6 animate-fade-slide-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Budgets & Income</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Manage category limits, historical budgets, and additional income sources.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            className="rounded-xl border border-slate-300 dark:border-charcoal-700 bg-white dark:bg-charcoal-900 px-3 py-2 text-sm"
          >
            {Array.from({ length: 12 }).map((_, i) => (
              <option key={i + 1} value={i + 1}>
                {new Date(2025, i, 1).toLocaleString('en-US', { month: 'long' })}
              </option>
            ))}
          </select>
          <input
            type="number"
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="w-24 rounded-xl border border-slate-300 dark:border-charcoal-700 bg-white dark:bg-charcoal-900 px-3 py-2 text-sm"
          />
        </div>
      </div>

      {/* Period Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-charcoal-800 bg-white dark:bg-charcoal-900 p-4">
          <div className="text-xs text-slate-400">Total Income</div>
          <div className="mt-1 text-xl font-bold tabular-nums text-emerald-400">
            {formatCurrency(String(overview.total_income || 0), currency)}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-charcoal-800 bg-white dark:bg-charcoal-900 p-4">
          <div className="text-xs text-slate-400">Spending Budget</div>
          <div className="mt-1 text-xl font-bold tabular-nums text-slate-900 dark:text-white">
            {formatCurrency(String(overview.available_budget || 0), currency)}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-charcoal-800 bg-white dark:bg-charcoal-900 p-4">
          <div className="text-xs text-slate-400">Spent</div>
          <div className="mt-1 text-xl font-bold tabular-nums text-amber-400">
            {formatCurrency(String(overview.total_expenses || 0), currency)}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-charcoal-800 bg-white dark:bg-charcoal-900 p-4">
          <div className="text-xs text-slate-400">Remaining Budget</div>
          <div className="mt-1 text-xl font-bold tabular-nums text-lime-400">
            {formatCurrency(String(overview.remaining_budget || 0), currency)}
          </div>
        </div>
      </div>

      {/* Category Budgets + Form */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-2xl border border-slate-200 dark:border-charcoal-800 bg-white dark:bg-charcoal-900 p-5">
          <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Wallet className="h-4 w-4 text-emerald-400" />
            Category Budgets ({year}-{String(month).padStart(2, '0')})
          </h2>

          {categoryBudgets.length === 0 ? (
            <p className="mt-4 text-sm text-slate-400">
              No category limits set for this month yet. Set one on the right to get automatic 80% & 100% alerts.
            </p>
          ) : (
            <div className="mt-4 space-y-4">
              {categoryBudgets.map((cb) => {
                const width = Math.min(100, cb.percent_used);
                const barColor =
                  cb.status === 'exceeded'
                    ? 'bg-rose-500'
                    : cb.status === 'warning'
                    ? 'bg-amber-400'
                    : 'bg-emerald-500';
                return (
                  <div key={cb.id} className="rounded-xl border border-slate-200 dark:border-charcoal-800 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className="h-3 w-3 rounded-full"
                          style={{ backgroundColor: cb.category_color }}
                        />
                        <span className="font-semibold text-sm text-slate-900 dark:text-white">
                          {cb.category_name}
                        </span>
                        {cb.status !== 'healthy' && (
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                              cb.status === 'exceeded'
                                ? 'bg-rose-500/15 text-rose-400'
                                : 'bg-amber-500/15 text-amber-400'
                            }`}
                          >
                            <AlertTriangle className="h-3 w-3" />
                            {cb.status === 'exceeded' ? 'Exceeded' : 'Near Limit'}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-3 text-xs">
                        <span className="font-mono font-bold text-slate-900 dark:text-white">
                          {formatCurrency(cb.spent_amount, currency)} / {formatCurrency(cb.budget_amount, currency)}
                        </span>
                        <button
                          onClick={() => handleDeleteCategoryBudget(cb.id)}
                          className="text-slate-400 hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="mt-2.5 h-2 w-full rounded-full bg-slate-200 dark:bg-charcoal-800 overflow-hidden">
                      <div className={`h-full rounded-full ${barColor}`} style={{ width: `${width}%` }} />
                    </div>
                    <div className="mt-1.5 flex justify-between text-[11px] text-slate-400">
                      <span>{cb.percent_used.toFixed(0)}% utilized</span>
                      <span>Remaining: {formatCurrency(cb.remaining_amount, currency)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <form
          onSubmit={handleSaveCategoryBudget}
          className="rounded-2xl border border-slate-200 dark:border-charcoal-800 bg-white dark:bg-charcoal-900 p-5 space-y-4 h-fit"
        >
          <h3 className="text-base font-bold text-slate-900 dark:text-white">Set / Edit Category Limit</h3>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Category</label>
            <select
              value={catId}
              onChange={(e) => setCatId(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-300 dark:border-charcoal-700 bg-slate-50 dark:bg-charcoal-950 px-3 py-2.5 text-base sm:text-sm"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Monthly Limit ({currency})</label>
            <input
              required
              type="number"
              inputMode="decimal"
              min="1"
              step="0.01"
              value={catAmount}
              onChange={(e) => setCatAmount(e.target.value)}
              placeholder="2000"
              className="w-full rounded-xl border border-slate-300 dark:border-charcoal-700 bg-slate-50 dark:bg-charcoal-950 px-3 py-2.5 text-base sm:text-sm font-mono"
            />
          </div>
          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 py-2.5 text-sm font-semibold text-charcoal-950"
          >
            <Plus className="h-4 w-4" /> Save Category Budget
          </button>
        </form>
      </div>

      {/* Additional Income + Historical Monthly Budgets */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-200 dark:border-charcoal-800 bg-white dark:bg-charcoal-900 p-5 space-y-4">
          <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Coins className="h-4 w-4 text-lime-400" /> Additional Income
          </h2>
          <form onSubmit={handleAddIncome} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              required
              value={incSource}
              onChange={(e) => setIncSource(e.target.value)}
              placeholder="Source (e.g. Freelance UI)"
              className="rounded-xl border border-slate-300 dark:border-charcoal-700 bg-slate-50 dark:bg-charcoal-950 px-3 py-2 text-sm"
            />
            <select
              value={incType}
              onChange={(e) => setIncType(e.target.value as typeof incType)}
              className="rounded-xl border border-slate-300 dark:border-charcoal-700 bg-slate-50 dark:bg-charcoal-950 px-3 py-2 text-sm"
            >
              <option value="freelance">Freelance</option>
              <option value="bonus">Bonus</option>
              <option value="investment">Investment</option>
              <option value="salary">Salary</option>
              <option value="other">Other</option>
            </select>
            <input
              required
              type="number"
              inputMode="decimal"
              min="1"
              step="0.01"
              value={incAmount}
              onChange={(e) => setIncAmount(e.target.value)}
              placeholder="Amount"
              className="rounded-xl border border-slate-300 dark:border-charcoal-700 bg-slate-50 dark:bg-charcoal-950 px-3 py-2 text-base sm:text-sm font-mono"
            />
            <input
              required
              type="date"
              value={incDate}
              onChange={(e) => setIncDate(e.target.value)}
              className="rounded-xl border border-slate-300 dark:border-charcoal-700 bg-slate-50 dark:bg-charcoal-950 px-3 py-2 text-base sm:text-sm"
            />
            <input
              value={incNotes}
              onChange={(e) => setIncNotes(e.target.value)}
              placeholder="Notes (optional)"
              className="sm:col-span-2 rounded-xl border border-slate-300 dark:border-charcoal-700 bg-slate-50 dark:bg-charcoal-950 px-3 py-2 text-base sm:text-sm"
            />
            <button
              type="submit"
              className="sm:col-span-2 rounded-xl bg-lime-400 hover:bg-lime-300 py-2 text-sm font-bold text-charcoal-950"
            >
              Add Income Entry
            </button>
          </form>

          <div className="space-y-2 pt-2">
            {incomes.length === 0 ? (
              <p className="text-xs text-slate-400">No extra income logged for this month.</p>
            ) : (
              incomes.map((inc) => (
                <div
                  key={inc.id}
                  className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-charcoal-800 px-3.5 py-2.5 text-sm"
                >
                  <div>
                    <div className="font-medium text-slate-900 dark:text-white">{inc.source}</div>
                    <div className="text-[11px] text-slate-400 capitalize">
                      {inc.source_type} • {formatDate(inc.date)}
                      {!inc.counts_toward_extra_income && ' • (Base salary already counted)'}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-bold text-emerald-400 tabular-nums">
                      +{formatCurrency(inc.amount, currency)}
                    </span>
                    <button
                      onClick={() => handleDeleteIncome(inc.id)}
                      className="text-slate-400 hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-charcoal-800 bg-white dark:bg-charcoal-900 p-5">
          <h2 className="text-base font-bold text-slate-900 dark:text-white mb-4">Historical Monthly Budgets</h2>
          {historicalBudgets.length === 0 ? (
            <p className="text-sm text-slate-400">Monthly budget snapshots appear here automatically.</p>
          ) : (
            <div className="space-y-2.5">
              {historicalBudgets.map((mb) => (
                <div
                  key={mb.id}
                  className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-charcoal-800 p-3.5 text-xs"
                >
                  <div>
                    <div className="font-bold text-sm text-slate-900 dark:text-white">
                      {new Date(mb.year, mb.month - 1, 1).toLocaleString('en-US', {
                        month: 'long',
                        year: 'numeric',
                      })}
                    </div>
                    <div className="mt-0.5 text-slate-400">
                      Salary: {formatCurrency(mb.monthly_salary, currency)} • Goal:{' '}
                      {formatCurrency(mb.savings_target, currency)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[11px] text-slate-400">Spending Budget</div>
                    <div className="text-sm font-bold text-emerald-400 tabular-nums">
                      {formatCurrency(mb.spending_budget, currency)}
                    </div>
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
