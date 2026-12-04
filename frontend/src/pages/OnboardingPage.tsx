import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Calculator, Sparkles } from 'lucide-react';
import api from '../services/api';
import { BrandLogo } from '../components/BrandLogo';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { BudgetPeriodType, MotivationMode } from '../types';
import { extractApiError, formatCurrency } from '../utils/format';

export const OnboardingPage: React.FC = () => {
  const { refreshUser } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [salary, setSalary] = useState('10000');
  const [salaryDate, setSalaryDate] = useState('1');
  const [savingsGoal, setSavingsGoal] = useState('2000');
  const [currency, setCurrency] = useState('INR');
  const [motivationMode, setMotivationMode] = useState<MotivationMode>('normal');
  const [budgetPeriod, setBudgetPeriod] = useState<BudgetPeriodType>('calendar_month');
  const [submitting, setSubmitting] = useState(false);

  const salNum = parseFloat(salary) || 0;
  const goalNum = parseFloat(savingsGoal) || 0;
  const previewBudget = Math.max(0, salNum - goalNum);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/finance/onboarding/', {
        monthly_salary: salary,
        salary_receiving_date: Number(salaryDate),
        monthly_savings_goal: savingsGoal,
        currency,
        motivation_mode: motivationMode,
        budget_period: budgetPeriod,
      });
      await refreshUser();
      showToast('Your Tholanju Pokum budget is ready!', 'success');
      navigate('/dashboard');
    } catch (err) {
      showToast(extractApiError(err, 'Could not save onboarding settings.'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-charcoal-950 text-slate-900 dark:text-slate-100 flex items-center justify-center p-4 py-10">
      <div className="w-full max-w-2xl rounded-3xl border border-slate-200 dark:border-charcoal-800 bg-white dark:bg-charcoal-900 p-6 sm:p-8 shadow-xl">
        <BrandLogo />
        <div className="mt-6">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 dark:bg-emerald-500/15 dark:border-emerald-500/30 px-3 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
            <Sparkles className="h-3.5 w-3.5" /> Financial Setup
          </span>
          <h1 className="mt-3 text-2xl font-extrabold text-slate-900 dark:text-white">
            Lock your savings before your salary disappears
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Configure your monthly income and savings target. Our Django backend computes your safe spending budget automatically.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Monthly Salary *</label>
              <input
                required
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                value={salary}
                onChange={(e) => setSalary(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-charcoal-700 bg-slate-50 dark:bg-charcoal-950 px-4 py-2.5 text-base sm:text-sm font-mono text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Monthly Savings Goal *</label>
              <input
                required
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                value={savingsGoal}
                onChange={(e) => setSavingsGoal(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-charcoal-700 bg-slate-50 dark:bg-charcoal-950 px-4 py-2.5 text-base sm:text-sm font-mono text-slate-900 dark:text-white focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Visual Budget Calculation */}
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 dark:border-emerald-500/30 dark:bg-emerald-500/10 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider">
              <Calculator className="h-4 w-4" /> Automatic Spending Budget Formula
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm">
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Salary</div>
                <div className="font-bold tabular-nums text-slate-900 dark:text-white">{formatCurrency(salNum, currency)}</div>
              </div>
              <span className="text-slate-400 font-bold">−</span>
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Savings Target</div>
                <div className="font-bold tabular-nums text-emerald-600 dark:text-lime-400">{formatCurrency(goalNum, currency)}</div>
              </div>
              <span className="text-slate-400 font-bold">=</span>
              <div className="rounded-xl bg-white dark:bg-charcoal-950/80 border border-emerald-200 dark:border-emerald-500/30 px-4 py-2">
                <div className="text-[11px] text-emerald-700 dark:text-emerald-400">Monthly Spending Budget</div>
                <div className="text-lg font-extrabold tabular-nums text-slate-900 dark:text-white">
                  {formatCurrency(previewBudget, currency)}
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Salary Date (1–31)</label>
              <input
                required
                type="number"
                min="1"
                max="31"
                value={salaryDate}
                onChange={(e) => setSalaryDate(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-charcoal-700 bg-slate-50 dark:bg-charcoal-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Currency</label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-charcoal-700 bg-slate-50 dark:bg-charcoal-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
              >
                <option value="INR">INR (₹)</option>
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
                <option value="GBP">GBP (£)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">Budget Cycle</label>
              <select
                value={budgetPeriod}
                onChange={(e) => setBudgetPeriod(e.target.value as BudgetPeriodType)}
                className="w-full rounded-xl border border-slate-300 dark:border-charcoal-700 bg-slate-50 dark:bg-charcoal-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white"
              >
                <option value="calendar_month">Calendar Month</option>
                <option value="salary_cycle">Salary Cycle</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-2">Motivation Mode</label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { id: 'gentle', title: 'Gentle Mode', desc: 'Positive & supportive coaching' },
                { id: 'normal', title: 'Normal Mode', desc: 'Practical financial discipline' },
                { id: 'roast', title: 'Roast Mode 🔥', desc: 'Playful Malayalam-English roasts' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMotivationMode(m.id as MotivationMode)}
                  className={`rounded-xl border p-3.5 text-left transition ${
                    motivationMode === m.id
                      ? 'border-emerald-500 bg-emerald-50 text-slate-900 dark:bg-emerald-500/15 dark:text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 dark:border-charcoal-700 dark:bg-charcoal-950 dark:text-slate-400 dark:hover:border-charcoal-600'
                  }`}
                >
                  <div className="text-sm font-bold">{m.title}</div>
                  <div className="mt-1 text-xs opacity-80">{m.desc}</div>
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 py-3 text-sm font-bold text-white dark:text-charcoal-950 transition"
          >
            {submitting ? 'Saving Configuration...' : 'Launch My Dashboard'}
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
