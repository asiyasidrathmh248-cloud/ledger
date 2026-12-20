import React, { useState } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  Check,
  X,
  LogOut,
  Download,
  FileSpreadsheet,
  Smartphone,
  ShieldCheck,
  Database,
} from 'lucide-react';
import {
  PAYMENT_METHODS,
  type Expense,
  type ExpenseCategory,
  type PaymentMethod,
  type UserSettings,
} from '../types';
import { exportExpensesToCSV, exportExpensesToExcel } from '../lib/export';
import { ConfirmDialog } from '../components/ConfirmDialog';

interface SettingsPageProps {
  userEmail: string;
  configSource: 'env' | 'local' | null;
  categories: ExpenseCategory[];
  expenses: Expense[];
  currencyCode: string;
  defaultPaymentMethod: PaymentMethod;
  weekStartsOn: 0 | 1;
  confirmBeforeDelete: boolean;
  canInstallPWA: boolean;
  isPWAInstalled: boolean;
  onInstallPWA: () => Promise<boolean>;
  onAddCategory: (name: string) => Promise<ExpenseCategory>;
  onRenameCategory: (id: string, name: string) => Promise<ExpenseCategory>;
  onDeleteCategory: (id: string) => Promise<void>;
  onUpdateSettings: (
    patch: Partial<
      Pick<
        UserSettings,
        'default_payment_method' | 'week_starts_on' | 'confirm_before_delete'
      >
    >
  ) => Promise<UserSettings>;
  onSignOut: () => Promise<void>;
  onDisconnectSupabase: () => Promise<void>;
  notify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export function SettingsPage({
  userEmail,
  configSource,
  categories,
  expenses,
  currencyCode,
  defaultPaymentMethod,
  weekStartsOn,
  confirmBeforeDelete,
  canInstallPWA,
  isPWAInstalled,
  onInstallPWA,
  onAddCategory,
  onRenameCategory,
  onDeleteCategory,
  onUpdateSettings,
  onSignOut,
  onDisconnectSupabase,
  notify,
}: SettingsPageProps) {
  const [newCatName, setNewCatName] = useState('');
  const [addingCat, setAddingCat] = useState(false);

  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editingCatName, setEditingCatName] = useState('');
  const [savingCat, setSavingCat] = useState(false);

  const [deletingCat, setDeletingCat] = useState<ExpenseCategory | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

  const [confirmSignOut, setConfirmSignOut] = useState(false);

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newCatName.trim();
    if (!trimmed || addingCat) return;
    setAddingCat(true);
    try {
      await onAddCategory(trimmed);
      setNewCatName('');
      notify('Category created');
    } catch (err) {
      notify(
        err instanceof Error ? err.message : 'Could not create category.',
        'error'
      );
    } finally {
      setAddingCat(false);
    }
  };

  const handleRenameSubmit = async (id: string) => {
    const trimmed = editingCatName.trim();
    if (!trimmed || savingCat) return;
    setSavingCat(true);
    try {
      await onRenameCategory(id, trimmed);
      setEditingCatId(null);
      notify('Category renamed');
    } catch (err) {
      notify(
        err instanceof Error ? err.message : 'Could not rename category.',
        'error'
      );
    } finally {
      setSavingCat(false);
    }
  };

  const handleDeleteCategory = async () => {
    if (!deletingCat) return;
    setDeletingBusy(true);
    try {
      await onDeleteCategory(deletingCat.id);
      setDeletingCat(null);
      notify('Category deleted — transaction history preserved');
    } catch (err) {
      notify(
        err instanceof Error ? err.message : 'Could not delete category.',
        'error'
      );
    } finally {
      setDeletingBusy(false);
    }
  };

  const handleSettingChange = async (
    patch: Partial<
      Pick<
        UserSettings,
        'default_payment_method' | 'week_starts_on' | 'confirm_before_delete'
      >
    >
  ) => {
    try {
      await onUpdateSettings(patch);
      notify('Preference saved');
    } catch (err) {
      notify(
        err instanceof Error ? err.message : 'Could not save preference.',
        'error'
      );
    }
  };

  const countForCategory = (catId: string) =>
    expenses.filter((e) => e.category_id === catId).length;

  return (
    <div className="page-enter stack-lg">
      <div className="page-title-row" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">Settings</h1>
          <p className="page-subtitle">Categories, preferences &amp; account</p>
        </div>
      </div>

      {/* Account Card */}
      <section>
        <h2 className="section-label">Account</h2>
        <div className="card">
          <div className="settings-row">
            <div style={{ minWidth: 0 }}>
              <div className="settings-row-title" style={{ wordBreak: 'break-all' }}>
                {userEmail}
              </div>
              <div
                className="settings-row-desc"
                style={{ display: 'flex', alignItems: 'center', gap: 5 }}
              >
                <ShieldCheck size={13} color="var(--accent)" />
                Private single-user workspace
              </div>
            </div>
            <button
              id="sign-out-btn"
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setConfirmSignOut(true)}
            >
              <LogOut size={14} />
              Sign out
            </button>
          </div>
        </div>
      </section>

      {/* Expense Categories Manager */}
      <section>
        <h2 className="section-label">Expense Categories</h2>
        <div className="card" style={{ overflow: 'hidden' }}>
          <form
            onSubmit={handleAddCategory}
            style={{
              display: 'flex',
              gap: 8,
              padding: '12px 14px',
              borderBottom: '1px solid var(--border)',
              background: 'var(--bg)',
            }}
          >
            <input
              id="new-category-input"
              type="text"
              className="input input-sm"
              placeholder="New category name…"
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
            />
            <button
              id="add-category-btn"
              type="submit"
              className="btn btn-primary btn-sm"
              disabled={!newCatName.trim() || addingCat}
            >
              <Plus size={15} />
              Add
            </button>
          </form>

          {categories.length === 0 ? (
            <div
              style={{
                padding: '24px 16px',
                textAlign: 'center',
                fontSize: 13,
                color: 'var(--text-muted)',
              }}
            >
              No categories yet. Add one above to organize expenses.
            </div>
          ) : (
            categories.map((cat) => {
              const isEditing = editingCatId === cat.id;
              const usageCount = countForCategory(cat.id);

              return (
                <div key={cat.id} className="category-list-item">
                  {isEditing ? (
                    <div style={{ display: 'flex', gap: 6, flex: 1, alignItems: 'center' }}>
                      <input
                        type="text"
                        className="input input-sm"
                        value={editingCatName}
                        onChange={(e) => setEditingCatName(e.target.value)}
                        autoFocus
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleRenameSubmit(cat.id);
                          } else if (e.key === 'Escape') {
                            setEditingCatId(null);
                          }
                        }}
                      />
                      <button
                        type="button"
                        className="icon-btn"
                        style={{ color: 'var(--accent)' }}
                        onClick={() => handleRenameSubmit(cat.id)}
                        disabled={savingCat}
                        aria-label="Save category name"
                      >
                        <Check size={16} />
                      </button>
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => setEditingCatId(null)}
                        aria-label="Cancel rename"
                      >
                        <X size={16} />
                      </button>
                    </div>
                  ) : (
                    <>
                      <div style={{ minWidth: 0 }}>
                        <div
                          style={{
                            fontSize: 14,
                            fontWeight: 500,
                            color: 'var(--text)',
                          }}
                        >
                          {cat.name}
                        </div>
                        <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                          {usageCount}{' '}
                          {usageCount === 1 ? 'transaction' : 'transactions'}
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 2 }}>
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => {
                            setEditingCatId(cat.id);
                            setEditingCatName(cat.name);
                          }}
                          aria-label={`Rename ${cat.name}`}
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn danger"
                          onClick={() => setDeletingCat(cat)}
                          aria-label={`Delete ${cat.name}`}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })
          )}
        </div>
        <p
          style={{
            margin: '6px 4px 0',
            fontSize: 12,
            color: 'var(--text-muted)',
          }}
        >
          Deleting a category keeps all existing transactions intact with their
          original category label.
        </p>
      </section>

      {/* Preferences */}
      <section>
        <h2 className="section-label">Preferences</h2>
        <div className="card">
          <div className="settings-row">
            <div>
              <div className="settings-row-title">Default payment method</div>
              <div className="settings-row-desc">
                Pre-selected when adding a new expense
              </div>
            </div>
            <select
              aria-label="Default payment method"
              className="select select-sm"
              style={{ width: 142 }}
              value={defaultPaymentMethod}
              onChange={(e) =>
                handleSettingChange({
                  default_payment_method: e.target.value as PaymentMethod,
                })
              }
            >
              {PAYMENT_METHODS.map((pm) => (
                <option key={pm} value={pm}>
                  {pm}
                </option>
              ))}
            </select>
          </div>

          <div className="settings-row">
            <div>
              <div className="settings-row-title">Week starts on</div>
              <div className="settings-row-desc">
                Used for &ldquo;This week&rdquo; expense totals
              </div>
            </div>
            <select
              aria-label="Week start day"
              className="select select-sm"
              style={{ width: 122 }}
              value={String(weekStartsOn)}
              onChange={(e) =>
                handleSettingChange({
                  week_starts_on: Number(e.target.value) as 0 | 1,
                })
              }
            >
              <option value="1">Monday</option>
              <option value="0">Sunday</option>
            </select>
          </div>

          <div className="settings-row">
            <div>
              <div className="settings-row-title">Confirm before deleting</div>
              <div className="settings-row-desc">
                Ask for confirmation before removing tasks or expenses
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={confirmBeforeDelete}
              aria-label="Confirm before deleting"
              className={`switch ${confirmBeforeDelete ? 'on' : ''}`}
              onClick={() =>
                handleSettingChange({
                  confirm_before_delete: !confirmBeforeDelete,
                })
              }
            >
              <span className="switch-thumb" />
            </button>
          </div>
        </div>
      </section>

      {/* Install PWA & Export Data */}
      <section>
        <h2 className="section-label">App &amp; Data</h2>
        <div className="card">
          <div className="settings-row">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Smartphone size={18} color="var(--accent)" />
              <div>
                <div className="settings-row-title">Install on phone</div>
                <div className="settings-row-desc">
                  {isPWAInstalled
                    ? 'Installed as an app on this device'
                    : canInstallPWA
                      ? 'Add LedgerNote to your Android home screen'
                      : 'Use browser menu → Add to Home screen'}
                </div>
              </div>
            </div>
            {canInstallPWA ? (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={async () => {
                  const ok = await onInstallPWA();
                  if (ok) notify('App installed!');
                }}
              >
                Install
              </button>
            ) : isPWAInstalled ? (
              <span
                className="meta-pill due-today"
                style={{ fontSize: 11.5, padding: '4px 9px' }}
              >
                Installed
              </span>
            ) : null}
          </div>

          <div className="settings-row">
            <div>
              <div className="settings-row-title">Export all expenses</div>
              <div className="settings-row-desc">
                Download {expenses.length} saved{' '}
                {expenses.length === 1 ? 'record' : 'records'}
              </div>
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                className="btn btn-secondary btn-xs"
                disabled={expenses.length === 0}
                onClick={() => {
                  exportExpensesToCSV(expenses, currencyCode, 'ledgernote-all');
                  notify('Exported all expenses to CSV');
                }}
              >
                <Download size={13} />
                CSV
              </button>
              <button
                type="button"
                className="btn btn-soft btn-xs"
                disabled={expenses.length === 0}
                onClick={() => {
                  exportExpensesToExcel(expenses, currencyCode, 'ledgernote-all');
                  notify('Exported all expenses to Excel');
                }}
              >
                <FileSpreadsheet size={13} />
                Excel
              </button>
            </div>
          </div>

          {configSource === 'local' ? (
            <div className="settings-row">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <Database size={17} color="var(--text-muted)" />
                <div>
                  <div className="settings-row-title">Supabase connection</div>
                  <div className="settings-row-desc">
                    Connected via browser settings
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-xs"
                onClick={onDisconnectSupabase}
              >
                Change
              </button>
            </div>
          ) : null}
        </div>
      </section>

      {/* Delete Category Confirmation */}
      <ConfirmDialog
        open={Boolean(deletingCat)}
        title="Delete category?"
        message={
          deletingCat
            ? `Delete "${deletingCat.name}"? All existing transactions in this category will be preserved in your history.`
            : ''
        }
        confirmLabel="Delete"
        busy={deletingBusy}
        onConfirm={handleDeleteCategory}
        onCancel={() => setDeletingCat(null)}
      />

      {/* Sign Out Confirmation */}
      <ConfirmDialog
        open={confirmSignOut}
        title="Sign out?"
        message="You will need to sign back in to access your private tasks and expenses."
        confirmLabel="Sign out"
        danger={false}
        onConfirm={async () => {
          setConfirmSignOut(false);
          await onSignOut();
        }}
        onCancel={() => setConfirmSignOut(false)}
      />
    </div>
  );
}
