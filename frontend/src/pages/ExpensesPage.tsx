import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useOutletContext } from 'react-router-dom';
import { AlertTriangle, FileText, Plus, Receipt, Search, Trash2, X } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Category, Expense } from '../types';
import { AddExpenseModal } from '../components/AddExpenseModal';
import { EmptyState } from '../components/EmptyState';
import { ExpenseCard } from '../components/ExpenseCard';
import { ExpenseModal } from '../components/ExpenseModal';
import { ExpenseStatementModal } from '../components/ExpenseStatementModal';
import { LoadingSkeleton } from '../components/LoadingSkeleton';
import { extractApiError, formatCurrency, formatDate } from '../utils/format';

export const ExpensesPage: React.FC = () => {
  const { financialProfile } = useAuth();
  const { showToast } = useToast();
  const { refreshSignal, triggerRefresh } = useOutletContext<{
    refreshSignal: number;
    triggerRefresh: () => void;
  }>();

  const currency = financialProfile?.currency || 'INR';
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [count, setCount] = useState(0);
  const [page, setPage] = useState(1);

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [paymentFilter, setPaymentFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [ordering, setOrdering] = useState('-date,-time');

  const [addOpen, setAddOpen] = useState(false);
  const [statementOpen, setStatementOpen] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [viewing, setViewing] = useState<Expense | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Expense | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [dailyWarning, setDailyWarning] = useState<string | null>(null);

  const loadExpenses = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string | number> = { page, ordering };
      if (search.trim()) params.search = search.trim();
      if (categoryFilter) params.category = categoryFilter;
      if (paymentFilter) params.payment_method = paymentFilter;
      if (dateFrom) params.date_from = dateFrom;
      if (dateTo) params.date_to = dateTo;

      const [resp, todayRes] = await Promise.all([
        api.get('/expenses/', { params }),
        api.get('/expenses/today-summary/'),
      ]);
      setExpenses(resp.data.results || []);
      setCount(resp.data.count || 0);
      setDailyWarning(todayRes.data?.warning || null);
    } catch (err) {
      showToast(extractApiError(err, 'Failed to fetch expenses.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [page, ordering, search, categoryFilter, paymentFilter, dateFrom, dateTo, showToast]);

  useEffect(() => {
    api.get<Category[]>('/expenses/categories/').then((res) => setCategories(res.data)).catch(() => {});
  }, []);

  useEffect(() => {
    loadExpenses();
  }, [loadExpenses, refreshSignal]);

  const handleRequestDelete = (id: number) => {
    const target = expenses.find((item) => item.id === id) || (viewing?.id === id ? viewing : null);
    if (target) {
      setPendingDelete(target);
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete || deleting) return;
    setDeleting(true);
    try {
      await api.delete(`/expenses/${pendingDelete.id}/`);
      showToast('Expense deleted.', 'success');
      setPendingDelete(null);
      setViewing(null);
      loadExpenses();
      triggerRefresh();
    } catch (err) {
      showToast(extractApiError(err, 'Could not delete expense.'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(count / 20));

  return (
    <div className="space-y-6 animate-fade-slide-up">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Expenses</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Track, search, filter, and attach receipts to every daily expense.
          </p>
        </div>
        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2.5">
          <button
            type="button"
            onClick={() => setStatementOpen(true)}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 dark:border-charcoal-700 bg-white dark:bg-charcoal-900 hover:border-emerald-500/50 hover:bg-slate-50 dark:hover:bg-charcoal-800 px-4 py-2.5 text-sm font-semibold text-slate-800 dark:text-slate-100 transition"
          >
            <FileText className="h-4 w-4 text-emerald-500" /> Statement
          </button>
          <button
            type="button"
            onClick={() => {
              setEditing(null);
              setAddOpen(true);
            }}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-charcoal-950 transition"
          >
            <Plus className="h-4 w-4" /> Add Expense
          </button>
        </div>
      </div>

      {/* Daily >1000 Expense Warning */}
      {dailyWarning && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 dark:border-amber-500/40 dark:bg-amber-500/10 px-4 py-3.5 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="text-sm font-medium text-amber-900 dark:text-amber-200">{dailyWarning}</div>
        </div>
      )}

      {/* Filters Bar */}
      <div className="rounded-2xl border border-slate-200 dark:border-charcoal-800 bg-white dark:bg-charcoal-900 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
        <div className="relative lg:col-span-2">
          <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Search title, notes, category..."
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
          value={paymentFilter}
          onChange={(e) => {
            setPage(1);
            setPaymentFilter(e.target.value);
          }}
          className="rounded-xl border border-slate-300 dark:border-charcoal-700 bg-slate-50 dark:bg-charcoal-950 px-3 py-2 text-sm"
        >
          <option value="">All Methods</option>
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
          title="From date"
          className="rounded-xl border border-slate-300 dark:border-charcoal-700 bg-slate-50 dark:bg-charcoal-950 px-3 py-2 text-sm"
        />

        <select
          value={ordering}
          onChange={(e) => setOrdering(e.target.value)}
          className="rounded-xl border border-slate-300 dark:border-charcoal-700 bg-slate-50 dark:bg-charcoal-950 px-3 py-2 text-sm"
        >
          <option value="-date,-time">Newest First</option>
          <option value="date,time">Oldest First</option>
          <option value="-amount">Highest Amount</option>
          <option value="amount">Lowest Amount</option>
          <option value="title">Title (A–Z)</option>
        </select>
      </div>

      {/* Date To quick row when From is selected */}
      {(dateFrom || dateTo || categoryFilter || paymentFilter || search) && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
          <div className="flex items-center gap-2">
            <span>End date:</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => {
                setPage(1);
                setDateTo(e.target.value);
              }}
              className="rounded-lg border border-charcoal-700 bg-charcoal-900 px-2.5 py-1 text-xs"
            />
          </div>
          <button
            onClick={() => {
              setSearch('');
              setCategoryFilter('');
              setPaymentFilter('');
              setDateFrom('');
              setDateTo('');
              setPage(1);
            }}
            className="text-emerald-400 hover:underline"
          >
            Clear all filters
          </button>
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          <LoadingSkeleton className="h-20" count={5} />
        </div>
      ) : expenses.length === 0 ? (
        <EmptyState
          icon={Receipt}
          title="No expenses found"
          description="Log your daily expenses or adjust your search filters to see entries."
          action={
            <button
              onClick={() => {
                setEditing(null);
                setAddOpen(true);
              }}
              className="rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-charcoal-950"
            >
              Add First Expense
            </button>
          }
        />
      ) : (
        <div className="space-y-3">
          {expenses.map((exp) => (
            <ExpenseCard
              key={exp.id}
              expense={exp}
              currency={currency}
              onView={setViewing}
              onEdit={(item) => {
                setEditing(item);
                setAddOpen(true);
              }}
              onDelete={handleRequestDelete}
            />
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-2 text-xs text-slate-400">
          <span>
            Page {page} of {totalPages} ({count} total)
          </span>
          <div className="flex gap-2">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="rounded-lg border border-charcoal-700 px-3 py-1.5 disabled:opacity-40"
            >
              Previous
            </button>
            <button
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-lg border border-charcoal-700 px-3 py-1.5 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}

      <AddExpenseModal
        open={addOpen}
        expense={editing}
        onClose={() => {
          setAddOpen(false);
          setEditing(null);
        }}
        onSaved={() => {
          loadExpenses();
          triggerRefresh();
        }}
      />

      <ExpenseModal
        expense={viewing}
        currency={currency}
        onClose={() => setViewing(null)}
        onEdit={(item) => {
          setEditing(item);
          setAddOpen(true);
        }}
        onDelete={handleRequestDelete}
      />

      <ExpenseStatementModal
        open={statementOpen}
        onClose={() => setStatementOpen(false)}
        activeFilters={{
          search,
          category: categoryFilter,
          payment_method: paymentFilter,
          date_from: dateFrom,
          date_to: dateTo,
          ordering,
        }}
      />

      {pendingDelete &&
        createPortal(
          <div
            className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm p-0 sm:p-4"
            onClick={() => !deleting && setPendingDelete(null)}
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-expense-title"
          >
            <div
              className="w-full max-w-sm rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-charcoal-700 bg-white dark:bg-charcoal-900 p-5 sm:p-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl animate-fade-slide-up"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-500/15 text-rose-500 dark:text-rose-400">
                    <Trash2 className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 id="delete-expense-title" className="text-base font-bold text-slate-900 dark:text-white">
                      Delete Expense?
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      This action cannot be undone.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => setPendingDelete(null)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-charcoal-800 disabled:opacity-40"
                  aria-label="Close confirmation"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <p className="mt-4 text-sm text-slate-600 dark:text-slate-300">
                Are you sure you want to delete this expense?
              </p>

              <div className="mt-3 rounded-xl border border-slate-200 dark:border-charcoal-800 bg-slate-50 dark:bg-charcoal-950 px-3.5 py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                    {pendingDelete.title}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {pendingDelete.category_name} • {formatDate(pendingDelete.date)}
                  </div>
                </div>
                <span className="text-sm font-bold tabular-nums text-rose-600 dark:text-rose-400 shrink-0">
                  {formatCurrency(pendingDelete.amount, currency)}
                </span>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={deleting}
                  onClick={() => setPendingDelete(null)}
                  className="rounded-xl border border-slate-300 dark:border-charcoal-700 bg-white dark:bg-charcoal-800 px-4 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-charcoal-700 disabled:opacity-40"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={handleConfirmDelete}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-rose-500 hover:bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
                >
                  <Trash2 className="h-4 w-4" />
                  {deleting ? 'Deleting...' : 'Yes, Delete'}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
