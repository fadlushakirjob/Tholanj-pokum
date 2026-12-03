import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail } from 'lucide-react';
import api from '../services/api';
import { BrandLogo } from '../components/BrandLogo';
import { useToast } from '../context/ToastContext';
import { extractApiError } from '../utils/format';

export const ForgotPasswordPage: React.FC = () => {
  const { showToast } = useToast();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [devReset, setDevReset] = useState<{ uid: string; token: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const resp = await api.post('/auth/password-reset/', { email });
      showToast(resp.data.detail, 'success');
      if (resp.data.dev_reset) {
        setDevReset(resp.data.dev_reset);
      }
    } catch (err) {
      showToast(extractApiError(err, 'Failed to request reset.'), 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-charcoal-950 text-slate-900 dark:text-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-3xl border border-slate-200 dark:border-charcoal-800 bg-white dark:bg-charcoal-900 p-8 shadow-xl">
        <BrandLogo />
        <h1 className="mt-6 text-xl font-bold text-slate-900 dark:text-white">Reset your password</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Enter your email to receive a password reset link.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="relative">
            <Mail className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-xl border border-slate-300 dark:border-charcoal-700 bg-slate-50 dark:bg-charcoal-950 pl-10 pr-4 py-2.5 text-sm text-slate-900 dark:text-white"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-emerald-500 hover:bg-emerald-600 py-2.5 text-sm font-bold text-white dark:text-charcoal-950"
          >
            {loading ? 'Sending...' : 'Send Reset Link'}
          </button>
        </form>

        {devReset && (
          <div className="mt-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs">
            <p className="font-semibold text-emerald-700 dark:text-emerald-300">Development Reset Token Ready</p>
            <Link
              to={`/reset-password?uid=${encodeURIComponent(devReset.uid)}&token=${encodeURIComponent(devReset.token)}`}
              className="mt-1 inline-block text-emerald-600 dark:text-lime-400 underline"
            >
              Continue to Reset Password →
            </Link>
          </div>
        )}

        <p className="mt-6 text-center text-sm text-slate-500 dark:text-slate-400">
          <Link to="/login" className="text-emerald-600 dark:text-emerald-400 hover:underline">
            Back to Sign In
          </Link>
        </p>
      </div>
    </div>
  );
};
