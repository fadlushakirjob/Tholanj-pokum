import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowDownRight, Flame, HeartCrack, PiggyBank, Sparkles, TrendingDown, Trophy, X } from 'lucide-react';
import api from '../services/api';
import { SavingsCheckIn } from '../types';
import { extractApiError, formatCurrency } from '../utils/format';
import { useToast } from '../context/ToastContext';

interface SavingsCheckInModalProps {
  open: boolean;
  previousAmount: string;
  savingsTarget: string;
  currency: string;
  editingCheckIn?: SavingsCheckIn | null;
  initialMode?: 'checkin' | 'decrease';
  onClose: () => void;
  onSkip?: () => void;
  onCompleted: (checkin: SavingsCheckIn) => void;
}

export const SavingsCheckInModal: React.FC<SavingsCheckInModalProps> = ({
  open,
  previousAmount,
  savingsTarget,
  currency,
  editingCheckIn = null,
  initialMode = 'checkin',
  onClose,
  onSkip,
  onCompleted,
}) => {
  const { showToast } = useToast();
  const [mode, setMode] = useState<'checkin' | 'decrease'>(initialMode);
  const [amount, setAmount] = useState(editingCheckIn ? editingCheckIn.current_amount : previousAmount);
  const [decreaseAmount, setDecreaseAmount] = useState('');
  const [note, setNote] = useState(editingCheckIn?.note || '');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<(SavingsCheckIn & { streak_reset?: boolean }) | null>(null);

  useEffect(() => {
    if (open) {
      setMode(editingCheckIn ? 'checkin' : initialMode);
      setAmount(editingCheckIn ? editingCheckIn.current_amount : previousAmount);
      setDecreaseAmount('');
      setNote(editingCheckIn?.note || '');
      setResult(null);
    }
  }, [open, editingCheckIn, previousAmount, initialMode]);

  if (!open) return null;

  const prevNum = parseFloat(previousAmount || '0') || 0;
  const decNum = parseFloat(decreaseAmount || '0') || 0;
  const projectedAfterDecrease = Math.max(0, prevNum - decNum);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      let resp;
      if (editingCheckIn) {
        resp = await api.patch<SavingsCheckIn>(`/savings/check-ins/${editingCheckIn.id}/`, {
          current_amount: amount,
          note,
        });
      } else if (mode === 'decrease') {
        resp = await api.post<SavingsCheckIn & { streak_reset?: boolean }>('/savings/check-ins/decrease/', {
          decrease_amount: decreaseAmount,
          note,
        });
        showToast(resp.data.headline || 'Savings decreased! Streak reset to 0.', 'error');
      } else {
        resp = await api.post<SavingsCheckIn>('/savings/check-ins/', {
          current_amount: amount,
          note,
        });
        if (resp.data.status === 'decreased' || resp.data.status === 'depleted') {
          showToast(resp.data.headline, 'error');
        }
      }
      setResult(resp.data);
      onCompleted(resp.data);
    } catch (err) {
      showToast(extractApiError(err, 'Failed to submit savings update.'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleClose = () => {
    setResult(null);
    onClose();
  };

  const statusBadge = () => {
    if (!result) return null;
    if (result.status === 'goal_achieved') {
      return {
        icon: Trophy,
        boxClass: 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-lime-400/40 dark:bg-lime-400/10 dark:text-lime-300',
      };
    }
    if (result.status === 'increased') {
      return {
        icon: Flame,
        boxClass: 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-500/40 dark:bg-emerald-500/10 dark:text-emerald-300',
      };
    }
    if (result.status === 'decreased' || result.status === 'depleted') {
      return {
        icon: TrendingDown,
        boxClass: 'border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-500/40 dark:bg-rose-500/10 dark:text-rose-300',
      };
    }
    return {
      icon: Sparkles,
      boxClass: 'border-sky-300 bg-sky-50 text-sky-900 dark:border-sky-500/40 dark:bg-sky-500/10 dark:text-sky-300',
    };
  };

  const badge = statusBadge();

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full max-w-md rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-charcoal-700 bg-white dark:bg-charcoal-900 p-5 sm:p-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl animate-fade-slide-up max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                mode === 'decrease'
                  ? 'bg-rose-100 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400'
                  : 'bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400'
              }`}
            >
              {mode === 'decrease' ? <ArrowDownRight className="h-5 w-5" /> : <PiggyBank className="h-5 w-5" />}
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {editingCheckIn
                  ? 'Update Savings Check-in'
                  : mode === 'decrease'
                  ? 'Decrease / Withdraw Savings'
                  : 'How are your savings doing?'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {mode === 'decrease'
                  ? 'Record money spent from your saved pool'
                  : 'User-reported savings accountability check-in'}
              </p>
            </div>
          </div>
          <button onClick={handleClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-charcoal-800">
            <X className="h-5 w-5" />
          </button>
        </div>

        {!result && !editingCheckIn && (
          <div className="mt-4 grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 dark:bg-charcoal-950 p-1 border border-slate-200 dark:border-charcoal-800">
            <button
              type="button"
              onClick={() => setMode('checkin')}
              className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                mode === 'checkin'
                  ? 'bg-white dark:bg-charcoal-800 text-emerald-600 dark:text-emerald-400 shadow-xs'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              Update Total
            </button>
            <button
              type="button"
              onClick={() => setMode('decrease')}
              className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                mode === 'decrease'
                  ? 'bg-rose-500 text-white shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-rose-500'
              }`}
            >
              Decrease Savings
            </button>
          </div>
        )}

        {!result ? (
          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div className="rounded-xl border border-slate-200 dark:border-charcoal-800 bg-slate-50 dark:bg-charcoal-950 p-4">
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {mode === 'decrease' ? 'Current reported savings:' : 'Last time, you reported'}{' '}
                <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                  {formatCurrency(editingCheckIn ? editingCheckIn.previous_amount : previousAmount, currency)}
                </span>
                {mode === 'checkin' && '. How much do you have now?'}
              </p>
              <div className="mt-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Monthly Target</span>
                <span className="font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {formatCurrency(savingsTarget, currency)}
                </span>
              </div>
            </div>

            {mode === 'decrease' ? (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Amount to Decrease ({currency}) *
                  </label>
                  <input
                    required
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0.01"
                    value={decreaseAmount}
                    onChange={(e) => setDecreaseAmount(e.target.value)}
                    placeholder="e.g. 500"
                    className="w-full rounded-xl border border-rose-300 dark:border-rose-500/40 bg-slate-50 dark:bg-charcoal-950 px-4 py-3 text-lg font-mono font-bold text-rose-600 dark:text-rose-400 focus:border-rose-500 focus:outline-none"
                  />
                  <div className="mt-2 flex flex-wrap gap-2">
                    {[100, 300, 500, 1000].map((quick) => (
                      <button
                        key={quick}
                        type="button"
                        onClick={() => setDecreaseAmount(String(quick))}
                        className="rounded-lg border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 px-2.5 py-1 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-100"
                      >
                        -{formatCurrency(quick, currency)}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 p-3 text-xs text-rose-700 dark:text-rose-300">
                  <div>
                    New savings balance after decrease:{' '}
                    <span className="font-bold tabular-nums">{formatCurrency(projectedAfterDecrease, currency)}</span>
                  </div>
                  <div className="mt-1 opacity-90">
                    Warning: Dipping into your savings resets your discipline streak to 0 days.
                  </div>
                </div>
              </>
            ) : (
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Current Reported Savings ({currency})
                </label>
                <input
                  required
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-charcoal-700 bg-slate-50 dark:bg-charcoal-950 px-4 py-3 text-lg font-mono font-bold focus:border-emerald-500 focus:outline-none"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                {mode === 'decrease' ? 'Why did your savings decrease? (Optional)' : 'Quick Note (Optional)'}
              </label>
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={
                  mode === 'decrease'
                    ? 'e.g. Impulse food order / unplanned shopping'
                    : 'e.g. Moved ₹500 to emergency fund'
                }
                className="w-full rounded-xl border border-slate-300 dark:border-charcoal-700 bg-slate-50 dark:bg-charcoal-950 px-3.5 py-2 text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-between gap-3 pt-2">
              {onSkip && !editingCheckIn ? (
                <button
                  type="button"
                  onClick={onSkip}
                  className="text-xs font-medium text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
                >
                  Skip for now
                </button>
              ) : (
                <span />
              )}
              <button
                type="submit"
                disabled={submitting || (mode === 'decrease' && prevNum <= 0)}
                className={`rounded-xl disabled:opacity-50 px-5 py-2.5 text-sm font-semibold transition ${
                  mode === 'decrease'
                    ? 'bg-rose-600 hover:bg-rose-700 text-white'
                    : 'bg-emerald-500 hover:bg-emerald-600 text-white dark:text-charcoal-950'
                }`}
              >
                {submitting
                  ? 'Saving...'
                  : editingCheckIn
                  ? 'Update Check-in'
                  : mode === 'decrease'
                  ? 'Confirm Decrease'
                  : 'Check In Now'}
              </button>
            </div>
          </form>
        ) : (
          <div className="mt-5 space-y-4">
            {badge && (
              <div className={`rounded-2xl border p-5 text-center ${badge.boxClass}`}>
                <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-white/80 dark:bg-black/20">
                  <badge.icon className="h-6 w-6" />
                </div>
                <h3 className="text-lg font-extrabold tracking-tight">{result.headline}</h3>
                <p className="mt-2 text-sm leading-relaxed opacity-95">{result.motivation_message}</p>

                {(result.status === 'decreased' || result.status === 'depleted') && (
                  <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-rose-600/15 border border-rose-500/30 px-3 py-1 text-xs font-bold text-rose-700 dark:text-rose-300">
                    <HeartCrack className="h-3.5 w-3.5" />
                    Discipline Streak Broken (0 Days)
                  </div>
                )}

                <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-white/80 dark:bg-black/20 p-3 text-xs">
                  <div>
                    <div className="opacity-70">Previous</div>
                    <div className="font-bold tabular-nums mt-0.5">
                      {formatCurrency(result.previous_amount, currency)}
                    </div>
                  </div>
                  <div>
                    <div className="opacity-70">Current</div>
                    <div className="font-bold tabular-nums mt-0.5">
                      {formatCurrency(result.current_amount, currency)}
                    </div>
                  </div>
                  <div>
                    <div className="opacity-70">Change</div>
                    <div className="font-bold tabular-nums mt-0.5">
                      {parseFloat(result.difference) > 0 ? '+' : ''}
                      {formatCurrency(result.difference, currency)}
                    </div>
                  </div>
                </div>
              </div>
            )}

            <button
              onClick={handleClose}
              className="w-full rounded-xl bg-emerald-500 hover:bg-emerald-600 py-2.5 text-sm font-semibold text-white dark:text-charcoal-950 transition"
            >
              Back to Dashboard
            </button>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};
