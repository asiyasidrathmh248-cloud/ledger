import React, { useEffect, useRef, useState } from 'react';
import { X, Paperclip, Trash2, Image as ImageIcon } from 'lucide-react';
import {
  PAYMENT_METHODS,
  type Expense,
  type ExpenseCategory,
  type ExpenseFormData,
  type PaymentMethod,
} from '../types';
import { getTodayISO } from '../lib/format';

interface ExpenseFormModalProps {
  open: boolean;
  editingExpense: Expense | null;
  categories: ExpenseCategory[];
  defaultPaymentMethod: PaymentMethod;
  currencySymbol: string;
  onClose: () => void;
  onSave: (form: ExpenseFormData, editing: Expense | null) => Promise<void>;
}

export function ExpenseFormModal({
  open,
  editingExpense,
  categories,
  defaultPaymentMethod,
  currencySymbol,
  onClose,
  onSave,
}: ExpenseFormModalProps) {
  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState<string>('');
  const [description, setDescription] = useState('');
  const [expenseDate, setExpenseDate] = useState(getTodayISO());
  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethod>(defaultPaymentMethod);
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [removeExistingReceipt, setRemoveExistingReceipt] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    if (editingExpense) {
      setAmount(String(editingExpense.amount));
      setCategoryId(editingExpense.category_id ?? '');
      setDescription(editingExpense.description);
      setExpenseDate(editingExpense.expense_date);
      setPaymentMethod(editingExpense.payment_method);
      setReceiptFile(null);
      setRemoveExistingReceipt(false);
    } else {
      setAmount('');
      setCategoryId(categories[0]?.id ?? '');
      setDescription('');
      setExpenseDate(getTodayISO());
      setPaymentMethod(defaultPaymentMethod);
      setReceiptFile(null);
      setRemoveExistingReceipt(false);
    }
    setError(null);
  }, [open, editingExpense, categories, defaultPaymentMethod]);

  if (!open) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setError('Receipt file must be 10 MB or smaller.');
      return;
    }
    setError(null);
    setReceiptFile(file);
    setRemoveExistingReceipt(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = parseFloat(amount.replace(/,/g, ''));
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError('Enter a valid amount greater than zero.');
      return;
    }
    if (!expenseDate) {
      setError('Please select an expense date.');
      return;
    }

    const selectedCat = categories.find((c) => c.id === categoryId) ?? null;
    const snapshot = selectedCat
      ? selectedCat.name
      : editingExpense && editingExpense.category_id === null && !categoryId
        ? editingExpense.category_name_snapshot
        : 'Uncategorized';

    setSaving(true);
    setError(null);
    try {
      await onSave(
        {
          amount: numericAmount,
          category_id: selectedCat ? selectedCat.id : null,
          category_name_snapshot: snapshot,
          description: description.trim(),
          expense_date: expenseDate,
          payment_method: paymentMethod,
          receipt_file: receiptFile,
          remove_receipt: removeExistingReceipt,
        },
        editingExpense
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save expense.');
    } finally {
      setSaving(false);
    }
  };

  const hasExistingReceipt =
    Boolean(editingExpense?.receipt_path) &&
    !removeExistingReceipt &&
    !receiptFile;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="expense-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <form className="modal-sheet" onSubmit={handleSubmit}>
        <div className="modal-handle" />
        <div className="modal-header">
          <h3 id="expense-modal-title" className="modal-title">
            {editingExpense ? 'Edit expense' : 'Add expense'}
          </h3>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            disabled={saving}
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          {error ? <div className="alert alert-error" role="alert">{error}</div> : null}

          <div className="field">
            <label className="field-label" htmlFor="expense-amount">
              Amount
            </label>
            <div className="amount-input-wrap">
              <span className="amount-prefix">{currencySymbol}</span>
              <input
                id="expense-amount"
                type="number"
                step="0.01"
                min="0.01"
                inputMode="decimal"
                className="input amount-input"
                placeholder="0"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
                autoFocus={!editingExpense}
              />
            </div>
          </div>

          <div className="form-grid-2 stack-xs">
            <div className="field">
              <label className="field-label" htmlFor="expense-category">
                Category
              </label>
              <select
                id="expense-category"
                className="select"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
              >
                {editingExpense && editingExpense.category_id === null ? (
                  <option value="">
                    {editingExpense.category_name_snapshot} (deleted)
                  </option>
                ) : (
                  <option value="">Uncategorized</option>
                )}
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="expense-date">
                Date
              </label>
              <input
                id="expense-date"
                type="date"
                className="input"
                value={expenseDate}
                onChange={(e) => setExpenseDate(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="field">
            <label className="field-label" htmlFor="expense-description">
              Description / Note
            </label>
            <input
              id="expense-description"
              type="text"
              className="input"
              placeholder="e.g. Cloud hosting renewal, client lunch…"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="field">
            <span className="field-label">Payment method</span>
            <div className="pm-grid" role="radiogroup" aria-label="Payment method">
              {PAYMENT_METHODS.map((pm) => (
                <button
                  key={pm}
                  type="button"
                  role="radio"
                  aria-checked={paymentMethod === pm}
                  className={`pm-pill ${paymentMethod === pm ? 'active' : ''}`}
                  onClick={() => setPaymentMethod(pm)}
                >
                  {pm}
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <span className="field-label">Receipt (optional)</span>
            <input
              ref={fileInputRef}
              id="expense-receipt-input"
              type="file"
              accept="image/*,application/pdf"
              className="sr-only"
              onChange={handleFileChange}
            />

            {receiptFile ? (
              <div className="upload-preview">
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    minWidth: 0,
                  }}
                >
                  <ImageIcon size={16} color="var(--accent)" />
                  <span
                    style={{
                      fontSize: 13,
                      fontWeight: 500,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {receiptFile.name}
                  </span>
                </div>
                <button
                  type="button"
                  className="icon-btn danger"
                  onClick={() => {
                    setReceiptFile(null);
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                  aria-label="Remove selected receipt"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ) : hasExistingReceipt ? (
              <div className="upload-preview">
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    minWidth: 0,
                  }}
                >
                  <Paperclip size={16} color="var(--accent)" />
                  <span
                    style={{
                      fontSize: 13,
                      fontWeight: 500,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {editingExpense?.receipt_name || 'Attached receipt'}
                  </span>
                </div>
                <div style={{ display: 'flex', gap: 4 }}>
                  <button
                    type="button"
                    className="btn btn-xs btn-secondary"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    Replace
                  </button>
                  <button
                    type="button"
                    className="icon-btn danger"
                    onClick={() => setRemoveExistingReceipt(true)}
                    aria-label="Remove existing receipt"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                className="upload-box"
                onClick={() => fileInputRef.current?.click()}
              >
                <span
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    fontSize: 13.5,
                    color: 'var(--text-secondary)',
                    fontWeight: 500,
                  }}
                >
                  <Paperclip size={16} />
                  Attach photo or PDF
                </span>
                <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  Max 10 MB
                </span>
              </button>
            )}
          </div>
        </div>

        <div className="modal-footer">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onClose}
            disabled={saving}
          >
            Cancel
          </button>
          <button
            id="save-expense-btn"
            type="submit"
            className="btn btn-primary btn-sm"
            disabled={saving}
          >
            {saving ? <span className="spinner spinner-sm spinner-white" /> : null}
            {editingExpense ? 'Save changes' : 'Add expense'}
          </button>
        </div>
      </form>
    </div>
  );
}
