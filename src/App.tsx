import { useMemo, useState } from 'react';
import { Check } from 'lucide-react';
import type { Expense, ExpenseFormData, TabId } from './types';
import { getMonthBounds, getTodayISO } from './lib/format';
import { AuthProvider, useAuth } from './hooks/useAuth';
import { ToastProvider, useToast } from './hooks/useToast';
import { useSettings } from './hooks/useSettings';
import { useTasks } from './hooks/useTasks';
import { useExpenses } from './hooks/useExpenses';
import { usePWAInstall } from './hooks/usePWAInstall';
import { SetupScreen } from './components/SetupScreen';
import { AuthScreen } from './components/AuthScreen';
import { BottomNav, DesktopNav } from './components/BottomNav';
import { ExpenseFormModal } from './components/ExpenseFormModal';
import { ToastContainer } from './components/ToastContainer';
import { TasksPage } from './pages/TasksPage';
import { ExpensesPage } from './pages/ExpensesPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';

function Workspace() {
  const {
    client,
    configured,
    configSource,
    user,
    loading: authLoading,
    signOut,
    disconnectSupabase,
  } = useAuth();
  const { showToast } = useToast();
  const pwa = usePWAInstall();

  const [activeTab, setActiveTab] = useState<TabId>('tasks');
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);

  const userId = user?.id ?? null;
  const settingsState = useSettings(client, userId);
  const tasksState = useTasks(client, userId);
  const expensesState = useExpenses(client, userId);

  const { todayExpenseTotal, monthExpenseTotal } = useMemo(() => {
    const today = getTodayISO();
    const month = getMonthBounds();
    let t = 0;
    let m = 0;
    for (const e of expensesState.expenses) {
      const amt = Number(e.amount);
      if (e.expense_date === today) t += amt;
      if (e.expense_date >= month.start && e.expense_date <= month.end) m += amt;
    }
    return { todayExpenseTotal: t, monthExpenseTotal: m };
  }, [expensesState.expenses]);

  const openNewExpense = () => {
    setEditingExpense(null);
    setExpenseModalOpen(true);
  };

  const openEditExpense = (expense: Expense) => {
    setEditingExpense(expense);
    setExpenseModalOpen(true);
  };

  const handleSaveExpense = async (
    form: ExpenseFormData,
    editing: Expense | null
  ) => {
    if (editing) {
      await expensesState.updateExpense(editing, form);
      showToast('Expense updated');
    } else {
      await expensesState.addExpense(form);
      showToast('Expense added');
    }
  };

  if (!configured) {
    return <SetupScreen />;
  }

  if (authLoading) {
    return (
      <main className="center-screen">
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
          <div className="brand-mark" style={{ width: 42, height: 42 }}>
            <Check size={24} strokeWidth={2.8} />
          </div>
          <div className="spinner" />
        </div>
      </main>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-header-inner">
          <div className="brand">
            <div className="brand-mark" aria-hidden="true">
              <Check size={17} strokeWidth={2.9} />
            </div>
            <div>
              <div className="brand-title">LedgerNote</div>
              <div className="brand-sub">Private Workspace</div>
            </div>
          </div>

          <DesktopNav activeTab={activeTab} onChange={setActiveTab} />
        </div>
      </header>

      <main className="app-main">
        {activeTab === 'tasks' ? (
          <TasksPage
            tasks={tasksState.tasks}
            pendingCount={tasksState.pendingCount}
            completedCount={tasksState.completedCount}
            todayExpenseTotal={todayExpenseTotal}
            monthExpenseTotal={monthExpenseTotal}
            currencySymbol={settingsState.currencySymbol}
            confirmBeforeDelete={settingsState.confirmBeforeDelete}
            loading={tasksState.loading}
            error={tasksState.error}
            onAddTask={tasksState.addTask}
            onToggleTask={tasksState.toggleTask}
            onUpdateTask={tasksState.updateTask}
            onDeleteTask={tasksState.deleteTask}
            onClearCompleted={tasksState.clearCompleted}
            onRetry={tasksState.refresh}
            onQuickAddExpense={openNewExpense}
            onNavigate={setActiveTab}
            notify={showToast}
          />
        ) : null}

        {activeTab === 'expenses' ? (
          <ExpensesPage
            expenses={expensesState.expenses}
            categories={expensesState.categories}
            currencySymbol={settingsState.currencySymbol}
            weekStartsOn={settingsState.weekStartsOn}
            confirmBeforeDelete={settingsState.confirmBeforeDelete}
            loading={expensesState.loading}
            error={expensesState.error}
            onAddNew={openNewExpense}
            onEdit={openEditExpense}
            onDelete={expensesState.deleteExpense}
            onRetry={expensesState.refresh}
            getReceiptSignedUrl={expensesState.getReceiptSignedUrl}
            notify={showToast}
          />
        ) : null}

        {activeTab === 'reports' ? (
          <ReportsPage
            expenses={expensesState.expenses}
            currencySymbol={settingsState.currencySymbol}
            currencyCode={settingsState.currencyCode}
            loading={expensesState.loading}
            notify={showToast}
          />
        ) : null}

        {activeTab === 'settings' ? (
          <SettingsPage
            userEmail={user.email ?? 'Signed in'}
            configSource={configSource}
            categories={expensesState.categories}
            expenses={expensesState.expenses}
            currencyCode={settingsState.currencyCode}
            defaultPaymentMethod={settingsState.defaultPaymentMethod}
            weekStartsOn={settingsState.weekStartsOn}
            confirmBeforeDelete={settingsState.confirmBeforeDelete}
            canInstallPWA={pwa.canInstall}
            isPWAInstalled={pwa.isInstalled}
            onInstallPWA={pwa.promptInstall}
            onAddCategory={expensesState.addCategory}
            onRenameCategory={expensesState.renameCategory}
            onDeleteCategory={expensesState.deleteCategory}
            onUpdateSettings={settingsState.updateSettings}
            onSignOut={signOut}
            onDisconnectSupabase={disconnectSupabase}
            notify={showToast}
          />
        ) : null}
      </main>

      <BottomNav activeTab={activeTab} onChange={setActiveTab} />

      <ExpenseFormModal
        open={expenseModalOpen}
        editingExpense={editingExpense}
        categories={expensesState.categories}
        defaultPaymentMethod={settingsState.defaultPaymentMethod}
        currencySymbol={settingsState.currencySymbol}
        onClose={() => {
          setExpenseModalOpen(false);
          setEditingExpense(null);
        }}
        onSave={handleSaveExpense}
      />

      <ToastContainer />
    </div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <Workspace />
      </AuthProvider>
    </ToastProvider>
  );
}
