import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Upload, X, Plus } from 'lucide-react';
import api from '../services/api';
import { Category, Expense } from '../types';
import { extractApiError } from '../utils/format';
import { useToast } from '../context/ToastContext';

interface AddExpenseModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  expense?: Expense | null;
}

export const AddExpenseModal: React.FC<AddExpenseModalProps> = ({
  open,
  onClose,
  onSaved,
  expense = null,
}) => {
  const { showToast } = useToast();
  const [categories, setCategories] = useState<Category[]>([]);
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState<number | ''>('');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [time, setTime] = useState(() => new Date().toTimeString().slice(0, 5));
  const [paymentMethod, setPaymentMethod] = useState('upi');
  const [notes, setNotes] = useState('');
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [addingCat, setAddingCat] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    api.get<Category[]>('/expenses/categories/').then((res) => {
      setCategories(res.data);
      if (!expense && res.data.length > 0) {
        setCategoryId((prev) => prev || res.data[0].id);
      }
    }).catch(() => {});
  }, [open]);

  useEffect(() => {
    if (expense) {
      setTitle(expense.title);
      setAmount(expense.amount);
      setCategoryId(expense.category);
      setDate(expense.date);
      setTime((expense.time || '12:00').slice(0, 5));
      setPaymentMethod(expense.payment_method);
      setNotes(expense.notes || '');
      setReceiptFile(null);
    } else {
      setTitle('');
      setAmount('');
      setDate(new Date().toISOString().slice(0, 10));
      setTime(new Date().toTimeString().slice(0, 5));
      setPaymentMethod('upi');
      setNotes('');
      setReceiptFile(null);
    }
  }, [expense, open]);

  if (!open) return null;

  const handleCreateCategory = async () => {
    if (!newCategoryName.trim()) return;
    try {
      const resp = await api.post<Category>('/expenses/categories/', {
        name: newCategoryName.trim(),
        color: '#10b981',
      });
      setCategories((prev) => [...prev, resp.data]);
      setCategoryId(resp.data.id);
      setNewCategoryName('');
      setAddingCat(false);
      showToast(`Category "${resp.data.name}" added.`, 'success');
    } catch (err) {
      showToast(extractApiError(err, 'Could not add category.'), 'error');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!categoryId) {
      showToast('Please select a category.', 'warning');
      return;
    }
    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('title', title.trim());
      formData.append('amount', amount);
      formData.append('category', String(categoryId));
      formData.append('date', date);
      formData.append('time', `${time}:00`);
      formData.append('payment_method', paymentMethod);
      formData.append('notes', notes);
      if (receiptFile) {
        formData.append('receipt_image', receiptFile);
      }

      const config = { headers: { 'Content-Type': 'multipart/form-data' } };
      let resp;
      if (expense) {
        resp = await api.patch(`/expenses/${expense.id}/`, formData, config);
        showToast('Expense updated.', 'success');
      } else {
        resp = await api.post('/expenses/', formData, config);
        showToast('Expense logged!', 'success');
      }
      if (resp.data?.daily_warning) {
        showToast(resp.data.daily_warning, 'warning');
      }
      onSaved();
      onClose();
    } catch (err) {
      showToast(extractApiError(err, 'Failed to save expense.'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-charcoal-700 bg-white dark:bg-charcoal-900 p-5 sm:p-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl animate-fade-slide-up max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-charcoal-800 pb-3">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            {expense ? 'Edit Expense' : 'Log New Expense'}
          </h2>
          <button onClick={onClose} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-charcoal-800">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                Expense Title *
              </label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Lunch at Cafe"
                className="w-full rounded-xl border border-slate-300 dark:border-charcoal-700 bg-slate-50 dark:bg-charcoal-950 px-3.5 py-2.5 text-base sm:text-sm focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                Amount *
              </label>
              <input
                required
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                className="w-full rounded-xl border border-slate-300 dark:border-charcoal-700 bg-slate-50 dark:bg-charcoal-950 px-3.5 py-2.5 text-base sm:text-sm font-mono focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-medium text-slate-500 dark:text-slate-400">Category *</label>
              <button
                type="button"
                onClick={() => setAddingCat((v) => !v)}
                className="text-xs font-medium text-emerald-400 hover:underline inline-flex items-center gap-1"
              >
                <Plus className="h-3 w-3" /> Custom category
              </button>
            </div>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-300 dark:border-charcoal-700 bg-slate-50 dark:bg-charcoal-950 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} {!c.is_default ? '(Custom)' : ''}
                </option>
              ))}
            </select>

            {addingCat && (
              <div className="mt-2 flex gap-2">
                <input
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  placeholder="New category name"
                  className="flex-1 rounded-xl border border-slate-300 dark:border-charcoal-700 bg-slate-50 dark:bg-charcoal-950 px-3 py-2 text-sm"
                />
                <button
                  type="button"
                  onClick={handleCreateCategory}
                  className="rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-charcoal-950"
                >
                  Add
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Date</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-charcoal-700 bg-slate-50 dark:bg-charcoal-950 px-3 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Time</label>
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-charcoal-700 bg-slate-50 dark:bg-charcoal-950 px-3 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                Payment Method
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-charcoal-700 bg-slate-50 dark:bg-charcoal-950 px-3 py-2.5 text-sm"
              >
                <option value="upi">UPI</option>
                <option value="card">Card</option>
                <option value="cash">Cash</option>
                <option value="netbanking">Net Banking</option>
                <option value="wallet">Wallet</option>
                <option value="other">Other</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">Notes</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional description..."
              className="w-full rounded-xl border border-slate-300 dark:border-charcoal-700 bg-slate-50 dark:bg-charcoal-950 px-3.5 py-2 text-sm focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
              Receipt Image (Optional)
            </label>
            <label className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 dark:border-charcoal-700 px-4 py-3 text-xs text-slate-500 dark:text-slate-400 cursor-pointer hover:border-emerald-500/50">
              <Upload className="h-4 w-4 text-emerald-400" />
              <span>{receiptFile ? receiptFile.name : 'Click to attach receipt image'}</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => setReceiptFile(e.target.files?.[0] || null)}
              />
            </label>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-300 dark:border-charcoal-700 px-4 py-2.5 text-sm font-medium text-slate-600 dark:text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 px-5 py-2.5 text-sm font-semibold text-charcoal-950 transition"
            >
              {submitting ? 'Saving...' : expense ? 'Update Expense' : 'Save Expense'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
};
