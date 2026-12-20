import { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  X,
  SlidersHorizontal,
  ArrowUpDown,
  Paperclip,
  Pencil,
  Trash2,
  ReceiptText,
} from 'lucide-react';
import type { Expense, ExpenseCategory, SortOrder } from '../types';
import {
  formatCurrency,
  formatDateShort,
  getMonthBounds,
  getTodayISO,
  getWeekBounds,
} from '../lib/format';
import { EmptyState } from '../components/EmptyState';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { ReceiptViewer } from '../components/ReceiptViewer';

interface ExpensesPageProps {
  expenses: Expense[];
  categories: ExpenseCategory[];
  currencySymbol: string;
  weekStartsOn: 0 | 1;
  confirmBeforeDelete: boolean;
  loading: boolean;
  error: string | null;
  onAddNew: () => void;
  onEdit: (expense: Expense) => void;
  onDelete: (expense: Expense) => Promise<void>;
  onRetry: () => void;
  getReceiptSignedUrl: (path: string) => Promise<string>;
  notify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export function ExpensesPage({
  expenses,
  categories,
  currencySymbol,
  weekStartsOn,
  confirmBeforeDelete,
  loading,
  error,
  onAddNew,
  onEdit,
  onDelete,
  onRetry,
  getReceiptSignedUrl,
  notify,
}: ExpensesPageProps) {
  const [search, setSearch] = useState('');
  const [filterOpen, setFilterOpen] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortOrder, setSortOrder] = useState<SortOrder>('newest');

  const [deletingExpense, setDeletingExpense] = useState<Expense | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [viewingReceipt, setViewingReceipt] = useState<Expense | null>(null);

  // Live financial calculations from actual saved transactions
  const totals = useMemo(() => {
    const today = getTodayISO();
    const week = getWeekBounds(weekStartsOn);
    const month = getMonthBounds();

    let todaySum = 0;
    let weekSum = 0;
    let monthSum = 0;
    let overallSum = 0;

    for (const e of expenses) {
      const amt = Number(e.amount);
      overallSum += amt;
      if (e.expense_date === today) todaySum += amt;
      if (e.expense_date >= week.start && e.expense_date <= week.end) {
        weekSum += amt;
      }
      if (e.expense_date >= month.start && e.expense_date <= month.end) {
        monthSum += amt;
      }
    }

    return {
      today: todaySum,
      week: weekSum,
      month: monthSum,
      overall: overallSum,
      count: expenses.length,
    };
  }, [expenses, weekStartsOn]);

  // Distinct category labels including deleted historical snapshots for filtering
  const filterCategoryOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of categories) {
      map.set(`id:${c.id}`, c.name);
    }
    const deletedSnapshots = new Set<string>();
    for (const e of expenses) {
      if (!e.category_id && e.category_name_snapshot) {
        deletedSnapshots.add(e.category_name_snapshot);
      }
    }
    return {
      active: Array.from(map.entries()),
      archived: Array.from(deletedSnapshots).sort(),
    };
  }, [categories, expenses]);

  const activeFilterCount =
    (categoryFilter !== 'all' ? 1 : 0) + (dateFrom ? 1 : 0) + (dateTo ? 1 : 0);

  const filteredExpenses = useMemo(() => {
    const q = search.trim().toLowerCase();
    const result = expenses.filter((e) => {
      if (categoryFilter !== 'all') {
        if (categoryFilter.startsWith('id:')) {
          const targetId = categoryFilter.slice(3);
          if (e.category_id !== targetId) return false;
        } else if (categoryFilter.startsWith('snap:')) {
          const targetName = categoryFilter.slice(5);
          if (e.category_id !== null || e.category_name_snapshot !== targetName) {
            return false;
          }
        }
      }
      if (dateFrom && e.expense_date < dateFrom) return false;
      if (dateTo && e.expense_date > dateTo) return false;
      if (q) {
        const hay =
          `${e.description} ${e.category_name_snapshot} ${e.payment_method}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...result].sort((a, b) => {
      const cmp =
        a.expense_date.localeCompare(b.expense_date) ||
        a.created_at.localeCompare(b.created_at);
      return sortOrder === 'newest' ? -cmp : cmp;
    });
  }, [expenses, categoryFilter, dateFrom, dateTo, search, sortOrder]);

  // Group chronologically by date with daily subtotal
  const grouped = useMemo(() => {
    const groups: { date: string; total: number; items: Expense[] }[] = [];
    for (const item of filteredExpenses) {
      const last = groups[groups.length - 1];
      if (last && last.date === item.expense_date) {
        last.items.push(item);
        last.total += Number(item.amount);
      } else {
        groups.push({
          date: item.expense_date,
          total: Number(item.amount),
          items: [item],
        });
      }
    }
    return groups;
  }, [filteredExpenses]);

  const filteredTotal = useMemo(
    () => filteredExpenses.reduce((sum, e) => sum + Number(e.amount), 0),
    [filteredExpenses]
  );

  const requestDelete = (expense: Expense) => {
    if (!confirmBeforeDelete) {
      onDelete(expense)
        .then(() => notify('Expense deleted'))
        .catch((err) =>
          notify(
            err instanceof Error ? err.message : 'Could not delete expense.',
            'error'
          )
        );
      return;
    }
    setDeletingExpense(expense);
  };

  const confirmDelete = async () => {
    if (!deletingExpense) return;
    setDeleteBusy(true);
    try {
      await onDelete(deletingExpense);
      setDeletingExpense(null);
      notify('Expense deleted');
    } catch (err) {
      notify(
        err instanceof Error ? err.message : 'Could not delete expense.',
        'error'
      );
    } finally {
      setDeleteBusy(false);
    }
  };

  const clearFilters = () => {
    setCategoryFilter('all');
    setDateFrom('');
    setDateTo('');
    setSearch('');
  };

  return (
    <div className="page-enter">
      <div className="page-title-row">
        <div>
          <h1 className="page-title">Expenses</h1>
          <p className="page-subtitle">
            {totals.count} {totals.count === 1 ? 'transaction' : 'transactions'} recorded
          </p>
        </div>
        <button
          id="add-expense-header-btn"
          type="button"
          className="btn btn-primary btn-sm"
          onClick={onAddNew}
        >
          <Plus size={16} />
          Add expense
        </button>
      </div>

      {/* Expense Dashboard KPIs */}
      <div className="kpi-grid" style={{ marginBottom: 16 }}>
        <div className="kpi-hero">
          <div>
            <div className="kpi-hero-label">This month</div>
            <div className="kpi-hero-value">
              {formatCurrency(totals.month, currencySymbol)}
            </div>
          </div>
          <div className="kpi-hero-meta">
            <div style={{ fontWeight: 600, color: 'var(--text)' }}>
              {formatCurrency(totals.overall, currencySymbol)}
            </div>
            <div>Overall total</div>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-card-label">Today</div>
          <div className="kpi-card-value">
            {formatCurrency(totals.today, currencySymbol)}
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-card-label">This week</div>
          <div className="kpi-card-value">
            {formatCurrency(totals.week, currencySymbol)}
          </div>
        </div>
      </div>

      {/* Search, Filter & Sort Controls */}
      <div className="stack-sm" style={{ marginBottom: 14 }}>
        <div className="filter-bar">
          <div className="search-wrap">
            <Search size={16} className="search-icon" />
            <input
              id="expense-search-input"
              type="search"
              className="input input-sm"
              placeholder="Search description, category…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search ? (
              <button
                type="button"
                className="search-clear"
                onClick={() => setSearch('')}
                aria-label="Clear search"
              >
                <X size={14} />
              </button>
            ) : null}
          </div>

          <button
            id="expense-filter-toggle"
            type="button"
            className={`btn btn-sm ${
              filterOpen || activeFilterCount > 0 ? 'btn-soft' : 'btn-secondary'
            }`}
            onClick={() => setFilterOpen((v) => !v)}
            aria-expanded={filterOpen}
            style={{ minHeight: 38, padding: '0 11px' }}
          >
            <SlidersHorizontal size={15} />
            {activeFilterCount > 0 ? activeFilterCount : null}
          </button>

          <button
            id="expense-sort-toggle"
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() =>
              setSortOrder((s) => (s === 'newest' ? 'oldest' : 'newest'))
            }
            title={
              sortOrder === 'newest'
                ? 'Sorted newest to oldest'
                : 'Sorted oldest to newest'
            }
            style={{ minHeight: 38, padding: '0 11px' }}
          >
            <ArrowUpDown size={15} />
          </button>
        </div>

        {filterOpen ? (
          <div className="filter-panel">
            <div className="field">
              <label className="field-label" htmlFor="filter-category">
                Category
              </label>
              <select
                id="filter-category"
                className="select select-sm"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
              >
                <option value="all">All categories</option>
                {filterCategoryOptions.active.map(([key, name]) => (
                  <option key={key} value={key}>
                    {name}
                  </option>
                ))}
                {filterCategoryOptions.archived.map((name) => (
                  <option key={`snap:${name}`} value={`snap:${name}`}>
                    {name} (archived)
                  </option>
                ))}
              </select>
            </div>

            <div className="form-grid-2">
              <div className="field">
                <label className="field-label" htmlFor="filter-date-from">
                  From date
                </label>
                <input
                  id="filter-date-from"
                  type="date"
                  className="input input-sm"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="filter-date-to">
                  To date
                </label>
                <input
                  id="filter-date-to"
                  type="date"
                  className="input input-sm"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                />
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                fontSize: 12.5,
                color: 'var(--text-secondary)',
              }}
            >
              <span>
                Sort: <strong>{sortOrder === 'newest' ? 'Newest first' : 'Oldest first'}</strong>
              </span>
              {activeFilterCount > 0 || search ? (
                <button
                  type="button"
                  className="btn btn-ghost btn-xs"
                  onClick={clearFilters}
                >
                  Reset filters
                </button>
              ) : null}
            </div>
          </div>
        ) : null}

        {(activeFilterCount > 0 || search) && !loading ? (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontSize: 12.5,
              color: 'var(--text-secondary)',
              padding: '0 2px',
            }}
          >
            <span>
              Showing {filteredExpenses.length} of {expenses.length}
            </span>
            <span className="tabular" style={{ fontWeight: 600, color: 'var(--text)' }}>
              Total: {formatCurrency(filteredTotal, currencySymbol)}
            </span>
          </div>
        ) : null}
      </div>

      {/* Error */}
      {error ? (
        <div className="alert alert-error" style={{ marginBottom: 14 }}>
          <div style={{ flex: 1 }}>{error}</div>
          <button type="button" className="btn btn-xs btn-secondary" onClick={onRetry}>
            Retry
          </button>
        </div>
      ) : null}

      {/* Loading */}
      {loading ? (
        <div className="card card-padded stack-md">
          {[1, 2, 3].map((i) => (
            <div key={i} style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
              <div className="skeleton" style={{ width: 38, height: 38, borderRadius: 11 }} />
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div className="skeleton" style={{ height: 14, width: '58%' }} />
                <div className="skeleton" style={{ height: 11, width: '38%' }} />
              </div>
              <div className="skeleton" style={{ height: 16, width: 64 }} />
            </div>
          ))}
        </div>
      ) : grouped.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<ReceiptText size={22} />}
            title={
              expenses.length === 0
                ? 'No expenses recorded yet'
                : 'No matching transactions'
            }
            description={
              expenses.length === 0
                ? 'Log your first company expense in seconds to see real-time totals and reports.'
                : 'Try adjusting your search or filter criteria.'
            }
            action={
              expenses.length === 0 ? (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={onAddNew}
                >
                  <Plus size={15} />
                  Add first expense
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={clearFilters}
                >
                  Reset filters
                </button>
              )
            }
          />
        </div>
      ) : (
        <div className="card" style={{ overflow: 'hidden' }}>
          {grouped.map((group) => (
            <div key={group.date}>
              <div className="tx-date-header">
                <span>{formatDateShort(group.date)}</span>
                <span className="tabular">
                  {formatCurrency(group.total, currencySymbol)}
                </span>
              </div>
              {group.items.map((tx) => {
                const catLabel = tx.category_name_snapshot || 'Uncategorized';
                const monogram = catLabel.slice(0, 1).toUpperCase();
                return (
                  <div key={tx.id} className="tx-item">
                    <div className="tx-icon" aria-hidden="true">
                      {monogram}
                    </div>
                    <div className="tx-main">
                      <div className="tx-title">
                        {tx.description || catLabel}
                      </div>
                      <div className="tx-meta">
                        <span>{catLabel}</span>
                        <span className="tx-dot">·</span>
                        <span>{tx.payment_method}</span>
                        {tx.receipt_path ? (
                          <>
                            <span className="tx-dot">·</span>
                            <button
                              type="button"
                              onClick={() => setViewingReceipt(tx)}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 3,
                                color: 'var(--accent)',
                                fontWeight: 600,
                                fontSize: 12,
                              }}
                            >
                              <Paperclip size={11} />
                              Receipt
                            </button>
                          </>
                        ) : null}
                      </div>
                    </div>

                    <div className="tx-right">
                      <div className="tx-amount">
                        {formatCurrency(tx.amount, currencySymbol)}
                      </div>
                      <div className="tx-actions">
                        <button
                          type="button"
                          className="icon-btn"
                          style={{ width: 30, height: 30 }}
                          onClick={() => onEdit(tx)}
                          aria-label={`Edit expense ${tx.description || catLabel}`}
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn danger"
                          style={{ width: 30, height: 30 }}
                          onClick={() => requestDelete(tx)}
                          aria-label={`Delete expense ${tx.description || catLabel}`}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      )}

      {/* One-handed mobile FAB */}
      <button
        type="button"
        className="fab"
        onClick={onAddNew}
        aria-label="Add expense"
      >
        <Plus size={19} />
        Expense
      </button>

      {/* Receipt Preview */}
      <ReceiptViewer
        expense={viewingReceipt}
        currencySymbol={currencySymbol}
        getSignedUrl={getReceiptSignedUrl}
        onClose={() => setViewingReceipt(null)}
      />

      {/* Delete Confirm */}
      <ConfirmDialog
        open={Boolean(deletingExpense)}
        title="Delete expense?"
        message={
          deletingExpense
            ? `Remove ${formatCurrency(deletingExpense.amount, currencySymbol)} (${
                deletingExpense.description ||
                deletingExpense.category_name_snapshot
              }) permanently?`
            : ''
        }
        confirmLabel="Delete"
        busy={deleteBusy}
        onConfirm={confirmDelete}
        onCancel={() => setDeletingExpense(null)}
      />
    </div>
  );
}
