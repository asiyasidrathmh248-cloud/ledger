import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronRight,
  Plus,
  Search,
  X,
  Calendar,
  Flag,
  Pencil,
  Trash2,
  SlidersHorizontal,
  ClipboardList,
  ReceiptText,
} from 'lucide-react';
import type { Task, TaskFilter, TaskPriority, TabId } from '../types';
import {
  formatCurrency,
  formatDateShort,
  formatTimestampDate,
  isDueDateOverdue,
} from '../lib/format';
import { EmptyState } from '../components/EmptyState';
import { TaskEditModal } from '../components/TaskEditModal';
import { ConfirmDialog } from '../components/ConfirmDialog';

interface TasksPageProps {
  tasks: Task[];
  pendingCount: number;
  completedCount: number;
  todayExpenseTotal: number;
  monthExpenseTotal: number;
  currencySymbol: string;
  confirmBeforeDelete: boolean;
  loading: boolean;
  error: string | null;
  onAddTask: (input: {
    title: string;
    due_date?: string | null;
    priority?: TaskPriority | null;
  }) => Promise<Task>;
  onToggleTask: (task: Task) => Promise<Task>;
  onUpdateTask: (
    id: string,
    patch: { title: string; due_date: string | null; priority: TaskPriority | null }
  ) => Promise<Task>;
  onDeleteTask: (id: string) => Promise<void>;
  onClearCompleted: () => Promise<void>;
  onRetry: () => void;
  onQuickAddExpense: () => void;
  onNavigate: (tab: TabId) => void;
  notify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export function TasksPage({
  tasks,
  pendingCount,
  completedCount,
  todayExpenseTotal,
  monthExpenseTotal,
  currencySymbol,
  confirmBeforeDelete,
  loading,
  error,
  onAddTask,
  onToggleTask,
  onUpdateTask,
  onDeleteTask,
  onClearCompleted,
  onRetry,
  onQuickAddExpense,
  onNavigate,
  notify,
}: TasksPageProps) {
  const [newTitle, setNewTitle] = useState('');
  const [newDueDate, setNewDueDate] = useState('');
  const [newPriority, setNewPriority] = useState<string>('');
  const [showExtras, setShowExtras] = useState(false);
  const [adding, setAdding] = useState(false);

  const [filter, setFilter] = useState<TaskFilter>('all');
  const [search, setSearch] = useState('');
  const [completedOpen, setCompletedOpen] = useState(false);

  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [deletingTask, setDeletingTask] = useState<Task | null>(null);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);

  const inputRef = useRef<HTMLInputElement | null>(null);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTitle.trim();
    if (!trimmed || adding) return;

    setAdding(true);
    try {
      await onAddTask({
        title: trimmed,
        due_date: newDueDate || null,
        priority: (newPriority || null) as TaskPriority | null,
      });
      setNewTitle('');
      setNewDueDate('');
      setNewPriority('');
      setShowExtras(false);
      inputRef.current?.focus();
    } catch (err) {
      notify(
        err instanceof Error ? err.message : 'Could not add task.',
        'error'
      );
    } finally {
      setAdding(false);
    }
  };

  const handleToggle = async (task: Task) => {
    try {
      await onToggleTask(task);
    } catch (err) {
      notify(
        err instanceof Error ? err.message : 'Could not update task.',
        'error'
      );
    }
  };

  const handleSaveEdit = async (
    id: string,
    patch: { title: string; due_date: string | null; priority: TaskPriority | null }
  ) => {
    await onUpdateTask(id, patch);
    notify('Task updated');
  };

  const requestDelete = (task: Task) => {
    if (!confirmBeforeDelete) {
      onDeleteTask(task.id)
        .then(() => notify('Task deleted'))
        .catch((err) =>
          notify(
            err instanceof Error ? err.message : 'Could not delete task.',
            'error'
          )
        );
      return;
    }
    setDeletingTask(task);
  };

  const confirmDelete = async () => {
    if (!deletingTask) return;
    setActionBusy(true);
    try {
      await onDeleteTask(deletingTask.id);
      setDeletingTask(null);
      notify('Task deleted');
    } catch (err) {
      notify(
        err instanceof Error ? err.message : 'Could not delete task.',
        'error'
      );
    } finally {
      setActionBusy(false);
    }
  };

  const confirmClear = async () => {
    setActionBusy(true);
    try {
      await onClearCompleted();
      setConfirmClearOpen(false);
      notify('Cleared completed tasks');
    } catch (err) {
      notify(
        err instanceof Error ? err.message : 'Could not clear completed tasks.',
        'error'
      );
    } finally {
      setActionBusy(false);
    }
  };

  const normalizedSearch = search.trim().toLowerCase();

  const { pendingTasks, completedTasks } = useMemo(() => {
    const matched = normalizedSearch
      ? tasks.filter((t) => t.title.toLowerCase().includes(normalizedSearch))
      : tasks;
    return {
      pendingTasks: matched.filter((t) => !t.completed),
      completedTasks: matched.filter((t) => t.completed),
    };
  }, [tasks, normalizedSearch]);

  const showPendingSection = filter === 'all' || filter === 'pending';
  const showCompletedSection = filter === 'all' || filter === 'completed';

  const renderTaskItem = (task: Task) => {
    const overdue = isDueDateOverdue(task.due_date, task.completed);
    const dueLabel = task.due_date ? formatDateShort(task.due_date) : null;
    const isDueToday = dueLabel === 'Today' && !task.completed;

    return (
      <div key={task.id} className="task-item">
        <button
          type="button"
          className="checkbox-btn"
          onClick={() => handleToggle(task)}
          aria-label={
            task.completed
              ? `Mark "${task.title}" as pending`
              : `Mark "${task.title}" as completed`
          }
          aria-pressed={task.completed}
        >
          <span className={`checkbox-circle ${task.completed ? 'checked' : ''}`}>
            {task.completed ? <Check size={14} strokeWidth={3} /> : null}
          </span>
        </button>

        <div className="task-body">
          <div className={`task-title ${task.completed ? 'completed' : ''}`}>
            {task.title}
          </div>
          <div className="task-meta">
            <span>{formatTimestampDate(task.created_at)}</span>
            {dueLabel ? (
              <span
                className={`meta-pill ${
                  overdue ? 'overdue' : isDueToday ? 'due-today' : 'due'
                }`}
              >
                <Calendar size={10} />
                {overdue ? `Overdue · ${dueLabel}` : dueLabel}
              </span>
            ) : null}
            {task.priority ? (
              <span className={`meta-pill priority-${task.priority}`}>
                <Flag size={10} />
                {task.priority.charAt(0).toUpperCase() + task.priority.slice(1)}
              </span>
            ) : null}
          </div>
        </div>

        <div className="task-actions">
          <button
            type="button"
            className="icon-btn"
            onClick={() => setEditingTask(task)}
            aria-label={`Edit "${task.title}"`}
          >
            <Pencil size={15} />
          </button>
          <button
            type="button"
            className="icon-btn danger"
            onClick={() => requestDelete(task)}
            aria-label={`Delete "${task.title}"`}
          >
            <Trash2 size={15} />
          </button>
        </div>
      </div>
    );
  };

  const hasExtrasValue = Boolean(newDueDate || newPriority);

  return (
    <div className="page-enter">
      {/* Minimal Home Overview Row */}
      <div className="page-title-row">
        <div>
          <h1 className="page-title">Tasks</h1>
          <p className="page-subtitle">
            {pendingCount} pending · {completedCount} completed
          </p>
        </div>
        <button
          id="quick-add-expense-btn"
          type="button"
          className="btn btn-soft btn-sm"
          onClick={onQuickAddExpense}
        >
          <ReceiptText size={15} />
          + Expense
        </button>
      </div>

      {/* Minimal Dashboard Snapshot */}
      <div className="summary-strip">
        <button
          type="button"
          className="summary-tile"
          onClick={() => onNavigate('expenses')}
        >
          <span className="summary-tile-label">Today&apos;s spend</span>
          <span className="summary-tile-value">
            {formatCurrency(todayExpenseTotal, currencySymbol)}
          </span>
        </button>
        <button
          type="button"
          className="summary-tile"
          onClick={() => onNavigate('reports')}
        >
          <span className="summary-tile-label">This month</span>
          <span className="summary-tile-value accent">
            {formatCurrency(monthExpenseTotal, currencySymbol)}
          </span>
        </button>
      </div>

      {/* Fast Free-Form Task Composer */}
      <form
        className="task-composer"
        onSubmit={handleAdd}
        style={{ marginBottom: 14 }}
      >
        <div className="task-composer-main">
          <input
            ref={inputRef}
            id="quick-task-input"
            type="text"
            enterKeyHint="done"
            className="task-composer-input"
            placeholder="What do you need to do?"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            aria-label="New task description"
          />
          <button
            type="button"
            className="icon-btn"
            onClick={() => setShowExtras((v) => !v)}
            aria-label="Add due date or priority"
            title="Optional due date or priority"
            style={
              showExtras || hasExtrasValue
                ? { color: 'var(--accent)', background: 'var(--accent-soft)' }
                : undefined
            }
          >
            <SlidersHorizontal size={16} />
          </button>
          <button
            id="quick-task-add-btn"
            type="submit"
            className="btn btn-primary btn-sm"
            disabled={!newTitle.trim() || adding}
            style={{ minHeight: 38, padding: '0 14px' }}
          >
            {adding ? (
              <span className="spinner spinner-sm spinner-white" />
            ) : (
              <>
                <Plus size={16} />
                Add
              </>
            )}
          </button>
        </div>

        {showExtras || hasExtrasValue ? (
          <div className="task-composer-extras">
            <div className="task-meta-controls">
              <label className={`chip-input ${newDueDate ? 'has-value' : ''}`}>
                <Calendar size={12} />
                <input
                  type="date"
                  value={newDueDate}
                  onChange={(e) => setNewDueDate(e.target.value)}
                  aria-label="Task due date"
                />
              </label>

              <label className={`chip-input ${newPriority ? 'has-value' : ''}`}>
                <Flag size={12} />
                <select
                  value={newPriority}
                  onChange={(e) => setNewPriority(e.target.value)}
                  aria-label="Task priority"
                >
                  <option value="">Priority</option>
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </select>
              </label>
            </div>
            {hasExtrasValue ? (
              <button
                type="button"
                className="btn btn-ghost btn-xs"
                onClick={() => {
                  setNewDueDate('');
                  setNewPriority('');
                }}
              >
                Clear
              </button>
            ) : null}
          </div>
        ) : null}
      </form>

      {/* Search & Filters */}
      <div className="stack-sm" style={{ marginBottom: 14 }}>
        <div className="search-wrap">
          <Search size={16} className="search-icon" />
          <input
            id="task-search-input"
            type="search"
            className="input input-sm"
            placeholder="Search tasks…"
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

        <div className="segmented" role="tablist" aria-label="Task filter">
          <button
            id="task-filter-all"
            type="button"
            role="tab"
            aria-selected={filter === 'all'}
            className={`segmented-btn ${filter === 'all' ? 'active' : ''}`}
            onClick={() => setFilter('all')}
          >
            All <span className="count-badge">{tasks.length}</span>
          </button>
          <button
            id="task-filter-pending"
            type="button"
            role="tab"
            aria-selected={filter === 'pending'}
            className={`segmented-btn ${filter === 'pending' ? 'active' : ''}`}
            onClick={() => setFilter('pending')}
          >
            Pending <span className="count-badge">{pendingCount}</span>
          </button>
          <button
            id="task-filter-completed"
            type="button"
            role="tab"
            aria-selected={filter === 'completed'}
            className={`segmented-btn ${filter === 'completed' ? 'active' : ''}`}
            onClick={() => setFilter('completed')}
          >
            Completed <span className="count-badge">{completedCount}</span>
          </button>
        </div>
      </div>

      {/* Error State */}
      {error ? (
        <div className="alert alert-error" style={{ marginBottom: 14 }}>
          <div style={{ flex: 1 }}>{error}</div>
          <button type="button" className="btn btn-xs btn-secondary" onClick={onRetry}>
            Retry
          </button>
        </div>
      ) : null}

      {/* Loading Skeleton */}
      {loading ? (
        <div className="card card-padded stack-md">
          {[1, 2, 3].map((i) => (
            <div key={i} style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
              <div className="skeleton" style={{ width: 22, height: 22, borderRadius: 7 }} />
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div className="skeleton" style={{ height: 15, width: '65%' }} />
                <div className="skeleton" style={{ height: 11, width: '32%' }} />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="stack-md">
          {/* Pending Tasks */}
          {showPendingSection ? (
            <div className="card">
              {pendingTasks.length > 0 ? (
                <div className="task-list">{pendingTasks.map(renderTaskItem)}</div>
              ) : (
                <EmptyState
                  icon={<ClipboardList size={22} />}
                  title={
                    normalizedSearch
                      ? 'No matching pending tasks'
                      : 'Your checklist is clear'
                  }
                  description={
                    normalizedSearch
                      ? 'Try a different search keyword.'
                      : 'Type anything above and press Enter or Add to get started.'
                  }
                  action={
                    !normalizedSearch ? (
                      <button
                        type="button"
                        className="btn btn-soft btn-sm"
                        onClick={() => inputRef.current?.focus()}
                      >
                        <Plus size={15} />
                        Add your first task
                      </button>
                    ) : undefined
                  }
                />
              )}
            </div>
          ) : null}

          {/* Collapsible Completed Section */}
          {showCompletedSection && (completedTasks.length > 0 || filter === 'completed') ? (
            <div className="card">
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingRight: 10,
                }}
              >
                <button
                  id="toggle-completed-section"
                  type="button"
                  className="collapsible-header"
                  style={{ flex: 1 }}
                  onClick={() => setCompletedOpen((v) => !v)}
                  aria-expanded={filter === 'completed' ? true : completedOpen}
                >
                  <span className="collapsible-left">
                    <ChevronRight
                      size={16}
                      className={`chevron-rotate ${
                        filter === 'completed' || completedOpen ? 'open' : ''
                      }`}
                    />
                    Completed
                    <span className="count-badge">{completedTasks.length}</span>
                  </span>
                </button>
                {completedCount > 0 ? (
                  <button
                    id="clear-completed-btn"
                    type="button"
                    className="btn btn-danger-ghost btn-xs"
                    onClick={() => setConfirmClearOpen(true)}
                  >
                    Clear completed
                  </button>
                ) : null}
              </div>

              {filter === 'completed' || completedOpen ? (
                completedTasks.length > 0 ? (
                  <div
                    className="task-list"
                    style={{ borderTop: '1px solid var(--border)' }}
                  >
                    {completedTasks.map(renderTaskItem)}
                  </div>
                ) : (
                  <div
                    style={{
                      padding: '24px 16px',
                      textAlign: 'center',
                      fontSize: 13,
                      color: 'var(--text-muted)',
                      borderTop: '1px solid var(--border)',
                    }}
                  >
                    {normalizedSearch
                      ? 'No matching completed tasks.'
                      : 'Completed tasks will appear here when you tick them off.'}
                  </div>
                )
              ) : null}
            </div>
          ) : null}
        </div>
      )}

      {/* Edit Modal */}
      <TaskEditModal
        task={editingTask}
        onClose={() => setEditingTask(null)}
        onSave={handleSaveEdit}
      />

      {/* Delete Task Confirmation */}
      <ConfirmDialog
        open={Boolean(deletingTask)}
        title="Delete task?"
        message={
          deletingTask
            ? `"${deletingTask.title}" will be permanently removed.`
            : ''
        }
        confirmLabel="Delete"
        busy={actionBusy}
        onConfirm={confirmDelete}
        onCancel={() => setDeletingTask(null)}
      />

      {/* Clear Completed Confirmation */}
      <ConfirmDialog
        open={confirmClearOpen}
        title="Clear completed tasks?"
        message={`This will permanently delete all ${completedCount} completed task${
          completedCount === 1 ? '' : 's'
        }.`}
        confirmLabel="Clear all"
        busy={actionBusy}
        onConfirm={confirmClear}
        onCancel={() => setConfirmClearOpen(false)}
      />
    </div>
  );
}
