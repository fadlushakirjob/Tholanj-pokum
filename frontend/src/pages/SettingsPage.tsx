import React, { useEffect, useState } from 'react';
import { Bell, Camera, Lock, LogOut, Palette, Shield, Sparkles, Trash2, User, Wallet } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { BudgetPeriodType, MotivationMode, ReminderFrequency, ThemePreference } from '../types';
import { extractApiError } from '../utils/format';

export const SettingsPage: React.FC = () => {
  const { user, financialProfile, refreshUser, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const { showToast } = useToast();

  // Profile
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [photoUploading, setPhotoUploading] = useState(false);
  const [photoPreview, setPhotoPreview] = useState<string | null>(user?.profile_image || null);

  // Password
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Financial
  const [salary, setSalary] = useState(financialProfile?.monthly_salary || '0');
  const [salaryDate, setSalaryDate] = useState(String(financialProfile?.salary_receiving_date || 1));
  const [savingsGoal, setSavingsGoal] = useState(financialProfile?.monthly_savings_goal || '0');
  const [currency, setCurrency] = useState(financialProfile?.currency || 'INR');
  const [budgetPeriod, setBudgetPeriod] = useState<BudgetPeriodType>(
    financialProfile?.budget_period || 'calendar_month'
  );

  // Notifications & Motivation
  const [browserNotif, setBrowserNotif] = useState(financialProfile?.browser_notifications_enabled || false);
  const [reminderTime, setReminderTime] = useState((financialProfile?.reminder_time || '20:00:00').slice(0, 5));
  const [reminderFrequency, setReminderFrequency] = useState<ReminderFrequency>(
    financialProfile?.reminder_frequency || 'daily'
  );
  const [monthlyReportReminder, setMonthlyReportReminder] = useState(
    financialProfile?.monthly_report_reminder ?? true
  );
  const [motivationMode, setMotivationMode] = useState<MotivationMode>(
    financialProfile?.motivation_mode || 'normal'
  );

  // Delete account
  const [deletePassword, setDeletePassword] = useState('');

  useEffect(() => {
    if (user) {
      setFullName(user.full_name);
      setEmail(user.email);
      setPhone(user.phone || '');
      setPhotoPreview(user.profile_image || null);
    }
    if (financialProfile) {
      setSalary(financialProfile.monthly_salary);
      setSalaryDate(String(financialProfile.salary_receiving_date));
      setSavingsGoal(financialProfile.monthly_savings_goal);
      setCurrency(financialProfile.currency);
      setBudgetPeriod(financialProfile.budget_period);
      setBrowserNotif(financialProfile.browser_notifications_enabled);
      setReminderTime((financialProfile.reminder_time || '20:00:00').slice(0, 5));
      setReminderFrequency(financialProfile.reminder_frequency);
      setMonthlyReportReminder(financialProfile.monthly_report_reminder);
      setMotivationMode(financialProfile.motivation_mode);
    }
  }, [user, financialProfile]);

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      showToast('Profile photo must be 5 MB or smaller.', 'warning');
      return;
    }
    setPhotoUploading(true);
    try {
      const formData = new FormData();
      formData.append('profile_image', file);
      const resp = await api.patch('/auth/profile/', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setPhotoPreview(resp.data.profile_image || null);
      await refreshUser();
      showToast('Profile photo saved!', 'success');
    } catch (err) {
      showToast(extractApiError(err, 'Failed to upload profile photo.'), 'error');
    } finally {
      setPhotoUploading(false);
    }
  };

  const handleRemovePhoto = async () => {
    setPhotoUploading(true);
    try {
      await api.patch('/auth/profile/', { remove_profile_image: true });
      setPhotoPreview(null);
      await refreshUser();
      showToast('Profile photo removed.', 'success');
    } catch (err) {
      showToast(extractApiError(err, 'Failed to remove profile photo.'), 'error');
    } finally {
      setPhotoUploading(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.patch('/auth/profile/', { full_name: fullName, email, phone });
      await refreshUser();
      showToast('Profile updated!', 'success');
    } catch (err) {
      showToast(extractApiError(err, 'Failed to update profile.'), 'error');
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/auth/change-password/', {
        old_password: oldPassword,
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
      showToast('Password updated!', 'success');
    } catch (err) {
      showToast(extractApiError(err, 'Could not change password.'), 'error');
    }
  };

  const handleSaveFinancial = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.patch('/finance/profile/', {
        monthly_salary: salary,
        salary_receiving_date: Number(salaryDate),
        monthly_savings_goal: savingsGoal,
        currency,
        budget_period: budgetPeriod,
      });
      await refreshUser();
      showToast('Financial settings saved!', 'success');
    } catch (err) {
      showToast(extractApiError(err, 'Could not save financial settings.'), 'error');
    }
  };

  const handleToggleBrowserNotifications = async (enabled: boolean) => {
    if (enabled && 'Notification' in window) {
      const perm = await window.Notification.requestPermission();
      if (perm !== 'granted') {
        showToast('Browser notification permission was not granted.', 'warning');
        setBrowserNotif(false);
        return;
      }
      new window.Notification('Tholanju Pokum', {
        body: 'Browser reminders enabled! We will nudge you to protect your savings.',
      });
    }
    setBrowserNotif(enabled);
  };

  const handleSaveNotifications = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.patch('/notifications/preferences/', {
        browser_notifications_enabled: browserNotif,
        reminder_time: `${reminderTime}:00`,
        reminder_frequency: reminderFrequency,
        monthly_report_reminder: monthlyReportReminder,
      });
      await refreshUser();
      showToast('Notification preferences updated!', 'success');
    } catch (err) {
      showToast(extractApiError(err, 'Failed to update notification preferences.'), 'error');
    }
  };

  const handleSaveMotivation = async (mode: MotivationMode) => {
    setMotivationMode(mode);
    try {
      await api.patch('/finance/profile/', { motivation_mode: mode });
      await refreshUser();
      showToast(`Motivation mode switched to ${mode}.`, 'success');
    } catch (err) {
      showToast(extractApiError(err, 'Could not change mode.'), 'error');
    }
  };

  const handleThemeChange = async (newTheme: ThemePreference) => {
    setTheme(newTheme);
    try {
      await api.patch('/finance/profile/', { theme_preference: newTheme });
    } catch {
      // Theme still persisted locally
    }
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.delete('/auth/delete-account/', { data: { password: deletePassword } });
      showToast('Account deleted permanently.', 'info');
      await logout();
    } catch (err) {
      showToast(extractApiError(err, 'Could not delete account.'), 'error');
    }
  };

  return (
    <div className="space-y-6 animate-fade-slide-up max-w-4xl">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Settings</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Customize your profile, financial rules, motivation tone, alerts, and appearance.
        </p>
      </div>

      {/* Profile & Password */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <form
          onSubmit={handleSaveProfile}
          className="rounded-2xl border border-slate-200 dark:border-charcoal-800 bg-white dark:bg-charcoal-900 p-5 space-y-4"
        >
          <h2 className="text-base font-bold flex items-center gap-2">
            <User className="h-4 w-4 text-emerald-500 dark:text-emerald-400" /> Profile
          </h2>

          <div className="flex items-center gap-4">
            {photoPreview ? (
              <img
                src={photoPreview}
                alt={fullName || 'Profile'}
                onError={() => setPhotoPreview(null)}
                className="h-16 w-16 rounded-full object-cover border-2 border-emerald-500/40 shrink-0"
              />
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/15 border border-emerald-500/30 text-xl font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
                {(fullName || 'U').charAt(0).toUpperCase()}
              </div>
            )}
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-charcoal-700 bg-slate-50 dark:bg-charcoal-950 px-3 py-1.5 text-xs font-semibold cursor-pointer hover:border-emerald-500/50 transition">
                  <Camera className="h-3.5 w-3.5 text-emerald-500" />
                  <span>{photoUploading ? 'Uploading...' : photoPreview ? 'Change Photo' : 'Add Photo (Optional)'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    disabled={photoUploading}
                    className="hidden"
                    onChange={handlePhotoChange}
                  />
                </label>
                {photoPreview && (
                  <button
                    type="button"
                    disabled={photoUploading}
                    onClick={handleRemovePhoto}
                    className="rounded-xl border border-rose-300 dark:border-rose-500/30 px-2.5 py-1.5 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition"
                  >
                    Remove
                  </button>
                )}
              </div>
              <p className="text-[11px] text-slate-400">PNG, JPG or WebP up to 5 MB (auto-saved)</p>
            </div>
          </div>
          <input
            required
            autoComplete="name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Full name"
            className="w-full rounded-xl border border-slate-300 dark:border-charcoal-700 bg-slate-50 dark:bg-charcoal-950 px-3.5 py-2 text-base sm:text-sm"
          />
          <input
            required
            type="email"
            inputMode="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email"
            className="w-full rounded-xl border border-slate-300 dark:border-charcoal-700 bg-slate-50 dark:bg-charcoal-950 px-3.5 py-2 text-base sm:text-sm"
          />
          <input
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Phone (optional)"
            className="w-full rounded-xl border border-slate-300 dark:border-charcoal-700 bg-slate-50 dark:bg-charcoal-950 px-3.5 py-2 text-base sm:text-sm"
          />
          <button
            type="submit"
            className="rounded-xl bg-emerald-500 hover:bg-emerald-600 px-4 py-2 text-xs font-bold text-charcoal-950"
          >
            Save Profile
          </button>
        </form>

        <form
          onSubmit={handleChangePassword}
          className="rounded-2xl border border-slate-200 dark:border-charcoal-800 bg-white dark:bg-charcoal-900 p-5 space-y-4"
        >
          <h2 className="text-base font-bold flex items-center gap-2">
            <Lock className="h-4 w-4 text-emerald-400" /> Change Password
          </h2>
          <input
            required
            type="password"
            autoComplete="current-password"
            value={oldPassword}
            onChange={(e) => setOldPassword(e.target.value)}
            placeholder="Current password"
            className="w-full rounded-xl border border-slate-300 dark:border-charcoal-700 bg-slate-50 dark:bg-charcoal-950 px-3.5 py-2 text-base sm:text-sm"
          />
          <input
            required
            minLength={8}
            type="password"
            autoComplete="new-password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="New password"
            className="w-full rounded-xl border border-slate-300 dark:border-charcoal-700 bg-slate-50 dark:bg-charcoal-950 px-3.5 py-2 text-base sm:text-sm"
          />
          <input
            required
            minLength={8}
            type="password"
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Confirm new password"
            className="w-full rounded-xl border border-slate-300 dark:border-charcoal-700 bg-slate-50 dark:bg-charcoal-950 px-3.5 py-2 text-base sm:text-sm"
          />
          <button
            type="submit"
            className="rounded-xl bg-emerald-500 hover:bg-emerald-600 px-4 py-2 text-xs font-bold text-charcoal-950"
          >
            Update Password
          </button>
        </form>
      </div>

      {/* Financial Settings */}
      <form
        onSubmit={handleSaveFinancial}
        className="rounded-2xl border border-slate-200 dark:border-charcoal-800 bg-white dark:bg-charcoal-900 p-5 space-y-4"
      >
        <h2 className="text-base font-bold flex items-center gap-2">
          <Wallet className="h-4 w-4 text-emerald-400" /> Financial Configuration
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label className="block text-xs text-slate-400 mb-1">Salary</label>
            <input
              required
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              value={salary}
              onChange={(e) => setSalary(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-charcoal-700 bg-slate-50 dark:bg-charcoal-950 px-3 py-2 text-base sm:text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Salary Date</label>
            <input
              required
              type="number"
              inputMode="numeric"
              min="1"
              max="31"
              value={salaryDate}
              onChange={(e) => setSalaryDate(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-charcoal-700 bg-slate-50 dark:bg-charcoal-950 px-3 py-2 text-base sm:text-sm"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Savings Goal</label>
            <input
              required
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              value={savingsGoal}
              onChange={(e) => setSavingsGoal(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-charcoal-700 bg-slate-50 dark:bg-charcoal-950 px-3 py-2 text-base sm:text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Currency</label>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-charcoal-700 bg-slate-50 dark:bg-charcoal-950 px-3 py-2 text-base sm:text-sm"
            >
              <option value="INR">INR (₹)</option>
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
              <option value="GBP">GBP (£)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Budget Period</label>
            <select
              value={budgetPeriod}
              onChange={(e) => setBudgetPeriod(e.target.value as BudgetPeriodType)}
              className="w-full rounded-xl border border-slate-300 dark:border-charcoal-700 bg-slate-50 dark:bg-charcoal-950 px-3 py-2 text-base sm:text-sm"
            >
              <option value="calendar_month">Calendar Month</option>
              <option value="salary_cycle">Salary Cycle</option>
            </select>
          </div>
        </div>
        <button
          type="submit"
          className="rounded-xl bg-emerald-500 hover:bg-emerald-600 px-4 py-2 text-xs font-bold text-charcoal-950"
        >
          Save Financial Settings
        </button>
      </form>

      {/* Motivation Mode & Appearance */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-200 dark:border-charcoal-800 bg-white dark:bg-charcoal-900 p-5 space-y-3">
          <h2 className="text-base font-bold flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-lime-400" /> Motivation Mode
          </h2>
          <div className="space-y-2">
            {[
              { id: 'gentle', label: 'Gentle Mode', desc: 'Warm, encouraging reminders' },
              { id: 'normal', label: 'Normal Mode', desc: 'Balanced financial discipline' },
              { id: 'roast', label: 'Roast Mode 🔥', desc: 'Playful Malayalam-English roasts' },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => handleSaveMotivation(m.id as MotivationMode)}
                className={`w-full rounded-xl border p-3 text-left transition ${
                  motivationMode === m.id
                    ? 'border-emerald-500 bg-emerald-500/15'
                    : 'border-slate-200 dark:border-charcoal-800'
                }`}
              >
                <div className="text-sm font-semibold">{m.label}</div>
                <div className="text-xs text-slate-400">{m.desc}</div>
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-charcoal-800 bg-white dark:bg-charcoal-900 p-5 space-y-3">
          <h2 className="text-base font-bold flex items-center gap-2">
            <Palette className="h-4 w-4 text-emerald-400" /> Appearance
          </h2>
          <div className="space-y-2">
            {[
              { id: 'light', label: 'Light / White Mode (Default)' },
              { id: 'dark', label: 'Dark Mode' },
              { id: 'system', label: 'System Theme' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => handleThemeChange(t.id as ThemePreference)}
                className={`w-full rounded-xl border p-3 text-left text-sm font-semibold transition ${
                  theme === t.id
                    ? 'border-emerald-500 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                    : 'border-slate-200 dark:border-charcoal-800'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Notifications */}
      <form
        onSubmit={handleSaveNotifications}
        className="rounded-2xl border border-slate-200 dark:border-charcoal-800 bg-white dark:bg-charcoal-900 p-5 space-y-4"
      >
        <h2 className="text-base font-bold flex items-center gap-2">
          <Bell className="h-4 w-4 text-emerald-400" /> Notifications & Reminders
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
          <div>
            <label className="block text-xs text-slate-400 mb-1">Reminder Time</label>
            <input
              type="time"
              value={reminderTime}
              onChange={(e) => setReminderTime(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-charcoal-700 bg-slate-50 dark:bg-charcoal-950 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs text-slate-400 mb-1">Frequency</label>
            <select
              value={reminderFrequency}
              onChange={(e) => setReminderFrequency(e.target.value as ReminderFrequency)}
              className="w-full rounded-xl border border-slate-300 dark:border-charcoal-700 bg-slate-50 dark:bg-charcoal-950 px-3 py-2 text-sm"
            >
              <option value="daily">Daily</option>
              <option value="every_3_days">Every 3 Days</option>
              <option value="weekly">Weekly</option>
            </select>
          </div>
          <label className="flex items-center gap-2 text-xs cursor-pointer py-2">
            <input
              type="checkbox"
              checked={monthlyReportReminder}
              onChange={(e) => setMonthlyReportReminder(e.target.checked)}
            />
            Monthly report reminder
          </label>
        </div>

        <label className="flex items-center gap-2 text-xs cursor-pointer">
          <input
            type="checkbox"
            checked={browserNotif}
            onChange={(e) => handleToggleBrowserNotifications(e.target.checked)}
          />
          Enable browser notifications (asks permission only when checked)
        </label>

        <button
          type="submit"
          className="rounded-xl bg-emerald-500 hover:bg-emerald-600 px-4 py-2 text-xs font-bold text-charcoal-950"
        >
          Save Notification Preferences
        </button>
      </form>

      {/* Account Actions */}
      <div className="rounded-2xl border border-rose-500/30 bg-rose-500/5 p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-rose-400 flex items-center gap-2">
            <Shield className="h-4 w-4" /> Account Management
          </h2>
          <button
            onClick={logout}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-charcoal-700 px-3.5 py-2 text-xs font-semibold"
          >
            <LogOut className="h-3.5 w-3.5" /> Logout
          </button>
        </div>

        <form onSubmit={handleDeleteAccount} className="flex flex-col sm:flex-row gap-3 pt-2">
          <input
            required
            type="password"
            value={deletePassword}
            onChange={(e) => setDeletePassword(e.target.value)}
            placeholder="Enter password to confirm permanent deletion"
            className="flex-1 rounded-xl border border-rose-500/30 bg-white dark:bg-charcoal-950 px-3.5 py-2 text-sm"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 px-4 py-2 text-xs font-bold text-white"
          >
            <Trash2 className="h-3.5 w-3.5" /> Delete Account
          </button>
        </form>
      </div>
    </div>
  );
};
