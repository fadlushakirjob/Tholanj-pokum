import React, { useEffect, useState } from 'react';
import { Bell, Check, CheckCheck, X } from 'lucide-react';
import api from '../services/api';
import { NotificationItem } from '../types';
import { formatDate } from '../utils/format';

interface NotificationPanelProps {
  open: boolean;
  onClose: () => void;
  onUnreadChange?: (count: number) => void;
}

export const NotificationPanel: React.FC<NotificationPanelProps> = ({
  open,
  onClose,
  onUnreadChange,
}) => {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(false);

  const loadNotifications = async () => {
    setLoading(true);
    try {
      const resp = await api.get('/notifications/');
      setNotifications(resp.data.notifications || []);
      onUnreadChange?.(resp.data.unread_count || 0);
    } catch {
      // Ignore silent load errors
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) {
      loadNotifications();
    }
  }, [open]);

  const markRead = async (id: number) => {
    try {
      await api.post(`/notifications/${id}/read/`);
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
      const remaining = notifications.filter((n) => n.id !== id && !n.is_read).length;
      onUnreadChange?.(remaining);
    } catch {
      // Ignore silent network error
    }
  };

  const markAllRead = async () => {
    try {
      await api.post('/notifications/mark-all-read/');
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      onUnreadChange?.(0);
    } catch {
      // Ignore silent network error
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs" onClick={onClose}>
      <div
        className="h-full w-full max-w-md border-l border-slate-200 dark:border-charcoal-700 bg-white dark:bg-charcoal-900 p-5 shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-charcoal-700 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <Bell className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">Notifications</h2>
            </div>
            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              Alerts automatically vanish after 2 days
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={markAllRead}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-emerald-600 dark:text-emerald-500 hover:bg-emerald-500/10 transition"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              Mark all read
            </button>
            <button
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-charcoal-800 hover:text-slate-700 dark:hover:text-white transition"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="mt-4 flex-1 overflow-y-auto space-y-3 pr-1">
          {loading ? (
            <p className="text-sm text-slate-400 py-8 text-center">Loading alerts...</p>
          ) : notifications.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-400">
              No notifications yet. Keep tracking your budget and savings!
            </div>
          ) : (
            notifications.map((item) => (
              <div
                key={item.id}
                className={`rounded-xl border p-3.5 transition ${
                  item.is_read
                    ? 'border-slate-200 dark:border-charcoal-800 bg-slate-50/70 dark:bg-charcoal-950/50 opacity-75'
                    : 'border-emerald-500/30 bg-emerald-500/5'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">{item.title}</div>
                  {!item.is_read && (
                    <button
                      onClick={() => markRead(item.id)}
                      title="Mark as read"
                      className="rounded-md p-1 text-emerald-400 hover:bg-emerald-500/15"
                    >
                      <Check className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {item.message}
                </p>
                <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
                  <span className="uppercase tracking-wider">{item.category.replace('_', ' ')}</span>
                  <span>{formatDate(item.created_at)}</span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
