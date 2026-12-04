import React, { useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import api from '../services/api';
import { AddExpenseModal } from '../components/AddExpenseModal';
import { MobileNavigation } from '../components/MobileNavigation';
import { Navbar } from '../components/Navbar';
import { NotificationPanel } from '../components/NotificationPanel';
import { Sidebar } from '../components/Sidebar';

export const AppLayout: React.FC = () => {
  const [notifOpen, setNotifOpen] = useState(false);
  const [addExpenseOpen, setAddExpenseOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [refreshSignal, setRefreshSignal] = useState(0);

  useEffect(() => {
    api.get('/notifications/')
      .then((res) => setUnreadCount(res.data.unread_count || 0))
      .catch(() => {});
  }, [refreshSignal]);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-charcoal-950 text-slate-900 dark:text-slate-100">
      <Sidebar />
      <div className="lg:pl-64 flex flex-col min-h-screen">
        <Navbar
          unreadCount={unreadCount}
          onOpenNotifications={() => setNotifOpen(true)}
          onOpenAddExpense={() => setAddExpenseOpen(true)}
        />
        <main className="flex-1 px-3.5 py-5 sm:px-6 lg:px-8 pb-28 lg:pb-8 max-w-7xl w-full mx-auto">
          <Outlet context={{ refreshSignal, triggerRefresh: () => setRefreshSignal((s) => s + 1) }} />
        </main>
      </div>
      <MobileNavigation />
      <NotificationPanel
        open={notifOpen}
        onClose={() => setNotifOpen(false)}
        onUnreadChange={setUnreadCount}
      />
      <AddExpenseModal
        open={addExpenseOpen}
        onClose={() => setAddExpenseOpen(false)}
        onSaved={() => setRefreshSignal((s) => s + 1)}
      />
    </div>
  );
};
