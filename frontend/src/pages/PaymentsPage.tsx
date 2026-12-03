import React, { useCallback, useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Download, FileText, Search } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Category, TransactionRecord } from '../types';
import { TransactionTable } from '../components/TransactionTable';
import { EmptyState } from '../components/EmptyState';
import { extractApiError } from '../utils/format';

export const PaymentsPage: React.FC = () => {
  const { financialProfile } = useAuth();
  const { showToast } = useToast();
  const { refreshSignal } = useOutletContext<{
    refreshSignal: number;
    triggerRefresh: () => void;
  }>();

  const currency = financialProfile?.currency || 'INR';

  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [txCount, setTxCount] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [methodFilter, setMethodFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const loadData = useCallback(async () => {
    try {
      const params: Record<string, string | number> = { page };
      if (search.trim()) params.search = search.trim();
      if (categoryFilter) params.category = categoryFilter;
      if (methodFilter) params.payment_method = methodFilter;
      if (dateFrom) params.date_from = dateFrom;
      if (dateTo) params.date_to = dateTo;

      const [txRes, catRes] = await Promise.all([
        api.get('/payments/transactions/', { params }),
        api.get<Category[]>('/expenses/categories/'),
      ]);
      setTransactions(txRes.data.results || []);
      setTxCount(txRes.data.count || 0);
      setCategories(catRes.data || []);
    } catch (err) {
      showToast(extractApiError(err, 'Failed to load transaction history.'), 'error');
    }
  }, [page, search, categoryFilter, methodFilter, dateFrom, dateTo, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData, refreshSignal]);

  const handleExportCsv = async () => {
    try {
      const resp = await api.get('/payments/transactions/export/', {
        params: {
          search: search || undefined,
          category: categoryFilter || undefined,
          payment_method: methodFilter || undefined,
          date_from: dateFrom || undefined,
          date_to: dateTo || undefined,
        },
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([resp.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'tholanju_pokum_transactions.csv');
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch {
      showToast('Failed to export CSV.', 'error');
    }
  };

  const totalPages = Math.max(1, Math.ceil(txCount / 20));

  return (
    <div className="space-y-6 animate-fade-slide-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
            Transaction History
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Search, filter, paginate, and export your complete expense ledger.
          </p>
        </div>
        <button
          onClick={handleExportCsv}
          className="inline-flex items-center gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-400 dark:hover:bg-emerald-500/20"
        >
          <Download className="h-4 w-4" /> Export CSV
        </button>
      </div>

      {/* Transaction History Filters */}
      <div className="rounded-2xl border border-slate-200 dark:border-charcoal-800 bg-white dark:bg-charcoal-900 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative">
          <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Search title or reference ID..."
            className="w-full rounded-xl border border-slate-300 dark:border-charcoal-700 bg-slate-50 dark:bg-charcoal-950 pl-9 pr-3 py-2 text-sm"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => {
            setPage(1);
            setCategoryFilter(e.target.value);
          }}
          className="rounded-xl border border-slate-300 dark:border-charcoal-700 bg-slate-50 dark:bg-charcoal-950 px-3 py-2 text-sm"
        >
          <option value="">All Categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          value={methodFilter}
          onChange={(e) => {
            setPage(1);
            setMethodFilter(e.target.value);
          }}
          className="rounded-xl border border-slate-300 dark:border-charcoal-700 bg-slate-50 dark:bg-charcoal-950 px-3 py-2 text-sm"
        >
          <option value="">All Payment Methods</option>
          <option value="upi">UPI</option>
          <option value="card">Card</option>
          <option value="cash">Cash</option>
          <option value="netbanking">Net Banking</option>
          <option value="wallet">Wallet</option>
          <option value="other">Other</option>
        </select>
        <input
          type="date"
          value={dateFrom}
          onChange={(e) => {
            setPage(1);
            setDateFrom(e.target.value);
          }}
          className="rounded-xl border border-slate-300 dark:border-charcoal-700 bg-slate-50 dark:bg-charcoal-950 px-3 py-2 text-sm"
        />
        <input
          type="date"
          value={dateTo}
          onChange={(e) => {
            setPage(1);
            setDateTo(e.target.value);
          }}
          className="rounded-xl border border-slate-300 dark:border-charcoal-700 bg-slate-50 dark:bg-charcoal-950 px-3 py-2 text-sm"
        />
      </div>

      {transactions.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No transactions yet"
          description="Your logged expenses will appear here automatically."
        />
      ) : (
        <TransactionTable transactions={transactions} currency={currency} />
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span>
            Page {page} of {totalPages} ({txCount} transactions)
          </span>
          <div className="flex gap-2">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="rounded-lg border border-slate-300 dark:border-charcoal-700 px-3 py-1.5 disabled:opacity-40"
            >
              Previous
            </button>
            <button
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-lg border border-slate-300 dark:border-charcoal-700 px-3 py-1.5 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
