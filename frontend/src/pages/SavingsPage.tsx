import React, { useCallback, useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { ArrowDownRight, Award, Flame, Pencil, PiggyBank, Plus, Trophy } from 'lucide-react';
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
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { AchievementItem, SavingsCheckIn } from '../types';
import { SavingsCheckInModal } from '../components/SavingsCheckInModal';
import { SavingsProgress } from '../components/SavingsProgress';
import { extractApiError, formatCurrency, formatDate } from '../utils/format';

export const SavingsPage: React.FC = () => {
  const { financialProfile, refreshUser } = useAuth();
  const { showToast } = useToast();
  const { refreshSignal, triggerRefresh } = useOutletContext<{
    refreshSignal: number;
    triggerRefresh: () => void;
  }>();

  const currency = financialProfile?.currency || 'INR';
  const [statusData, setStatusData] = useState<{
    previous_amount: string;
    savings_target: string;
    remaining_to_goal: string;
    progress_percent: number;
  } | null>(null);
  const [checkIns, setCheckIns] = useState<SavingsCheckIn[]>([]);
  const [trends, setTrends] = useState<Array<{ date: string; amount: number; target: number }>>([]);
  const [achievements, setAchievements] = useState<AchievementItem[]>([]);
  const [streakInfo, setStreakInfo] = useState({ current_streak: 0, longest_streak: 0, unlocked_count: 0 });
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'checkin' | 'decrease'>('checkin');
  const [editingCheckIn, setEditingCheckIn] = useState<SavingsCheckIn | null>(null);

  const loadSavings = useCallback(async () => {
    try {
      const [statusRes, listRes, trendRes, achRes] = await Promise.all([
        api.get('/savings/check-ins/status_summary/'),
        api.get('/savings/check-ins/'),
        api.get('/savings/check-ins/trends/'),
        api.get('/notifications/achievements/'),
      ]);
      setStatusData(statusRes.data);
      setCheckIns(listRes.data.results || listRes.data || []);
      setTrends(trendRes.data.trends || []);
      setAchievements(achRes.data.achievements || []);
      setStreakInfo({
        current_streak: achRes.data.current_streak || 0,
        longest_streak: achRes.data.longest_streak || 0,
        unlocked_count: achRes.data.unlocked_count || 0,
      });
    } catch (err) {
      showToast(extractApiError(err, 'Could not load savings data.'), 'error');
    }
  }, [showToast]);

  useEffect(() => {
    loadSavings();
  }, [loadSavings, refreshSignal]);

  return (
    <div className="space-y-6 animate-fade-slide-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
            Savings Check-in & Accountability
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Track user-reported savings balances, streaks, and milestone badges.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => {
              setEditingCheckIn(null);
              setModalMode('decrease');
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-rose-300 bg-rose-50 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:hover:bg-rose-500/20 px-4 py-2.5 text-sm font-semibold text-rose-600 dark:text-rose-400 transition"
          >
            <ArrowDownRight className="h-4 w-4" /> Decrease Savings
          </button>
          <button
            onClick={() => {
              setEditingCheckIn(null);
              setModalMode('checkin');
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white dark:text-charcoal-950 transition"
          >
            <Plus className="h-4 w-4" /> New Savings Check-in
          </button>
        </div>
      </div>

      {/* Progress & Streak */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2">
          {statusData && (
            <SavingsProgress
              currentSavings={statusData.previous_amount}
              savingsTarget={statusData.savings_target}
              remainingToGoal={statusData.remaining_to_goal}
              progressPercent={statusData.progress_percent}
              currency={currency}
              onCheckInClick={() => {
                setEditingCheckIn(null);
                setModalMode('checkin');
                setModalOpen(true);
              }}
              onDecreaseClick={() => {
                setEditingCheckIn(null);
                setModalMode('decrease');
                setModalOpen(true);
              }}
            />
          )}
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 dark:border-lime-400/30 dark:bg-lime-400/10 p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-lime-400">
              Discipline Streak
            </span>
            <Flame className="h-5 w-5 text-emerald-600 dark:text-lime-400" />
          </div>
          <div className="mt-3">
            <div className="text-3xl font-extrabold tabular-nums text-slate-900 dark:text-white">
              {streakInfo.current_streak} Days
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
              Longest streak: {streakInfo.longest_streak} days • Badges unlocked: {streakInfo.unlocked_count}/
              {achievements.length}
            </p>
          </div>
        </div>
      </div>

      {/* Chart + Check-in History */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-200 dark:border-charcoal-800 bg-white dark:bg-charcoal-900 p-5">
          <h2 className="text-base font-bold text-slate-900 dark:text-white mb-4">Savings History Chart</h2>
          {trends.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-xs text-slate-400">
              Log your first check-in to plot savings history.
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trends}>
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
                    }}
                  />
                  <Line type="monotone" dataKey="amount" name="Savings" stroke="#a3e635" strokeWidth={2.5} />
                  <Line
                    type="monotone"
                    dataKey="target"
                    name="Goal"
                    stroke="#10b981"
                    strokeDasharray="4 4"
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-charcoal-800 bg-white dark:bg-charcoal-900 p-5">
          <h2 className="text-base font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
            <PiggyBank className="h-4 w-4 text-emerald-400" /> Check-in Log
          </h2>
          {checkIns.length === 0 ? (
            <p className="text-sm text-slate-400">No savings check-ins yet.</p>
          ) : (
            <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
              {checkIns.map((ci) => {
                const diffNum = parseFloat(ci.difference);
                return (
                  <div
                    key={ci.id}
                    className="rounded-xl border border-slate-200 dark:border-charcoal-800 p-3.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-sm text-slate-900 dark:text-white">
                        {formatCurrency(ci.current_amount, currency)}
                      </span>
                      <div className="flex items-center gap-2">
                        <span
                          className={`font-bold tabular-nums ${
                            diffNum > 0
                              ? 'text-emerald-400'
                              : diffNum < 0
                              ? 'text-rose-400'
                              : 'text-slate-400'
                          }`}
                        >
                          {diffNum > 0 ? '+' : ''}
                          {formatCurrency(ci.difference, currency)}
                        </span>
                        <button
                          onClick={() => {
                            setEditingCheckIn(ci);
                            setModalOpen(true);
                          }}
                          title="Update amount"
                          className="rounded-md p-1 text-slate-400 hover:bg-charcoal-800 hover:text-emerald-400"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="mt-1 font-medium text-emerald-400">{ci.headline}</p>
                    <p className="mt-0.5 text-slate-500 dark:text-slate-400">{ci.motivation_message}</p>
                    <div className="mt-1.5 text-[11px] text-slate-400">{formatDate(ci.checked_in_at)}</div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Achievements Grid */}
      <div className="rounded-2xl border border-slate-200 dark:border-charcoal-800 bg-white dark:bg-charcoal-900 p-5">
        <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2 mb-4">
          <Trophy className="h-4 w-4 text-lime-400" /> Milestones & Achievements
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {achievements.map((ach) => (
            <div
              key={ach.id}
              className={`rounded-xl border p-4 transition ${
                ach.unlocked
                  ? 'border-emerald-500/40 bg-emerald-500/10'
                  : 'border-slate-200 dark:border-charcoal-800 bg-slate-50/50 dark:bg-charcoal-950/50 opacity-60'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Award className="h-4 w-4" style={{ color: ach.badge_color }} />
                  <span className="text-sm font-bold text-slate-900 dark:text-white">{ach.name}</span>
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                    ach.unlocked ? 'bg-lime-400 text-charcoal-950' : 'bg-charcoal-800 text-slate-400'
                  }`}
                >
                  {ach.unlocked ? 'Unlocked' : 'Locked'}
                </span>
              </div>
              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">{ach.description}</p>
            </div>
          ))}
        </div>
      </div>

      <SavingsCheckInModal
        open={modalOpen}
        initialMode={modalMode}
        previousAmount={statusData?.previous_amount || '0'}
        savingsTarget={statusData?.savings_target || '0'}
        currency={currency}
        editingCheckIn={editingCheckIn}
        onClose={() => {
          setModalOpen(false);
          setEditingCheckIn(null);
        }}
        onCompleted={() => {
          loadSavings();
          refreshUser();
          triggerRefresh();
        }}
      />
    </div>
  );
};
