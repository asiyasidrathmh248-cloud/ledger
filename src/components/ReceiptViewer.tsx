import { useEffect, useState } from 'react';
import { X, ExternalLink, FileText } from 'lucide-react';
import type { Expense } from '../types';
import { formatCurrency, formatDateFull } from '../lib/format';

interface ReceiptViewerProps {
  expense: Expense | null;
  currencySymbol: string;
  getSignedUrl: (path: string) => Promise<string>;
  onClose: () => void;
}

export function ReceiptViewer({
  expense,
  currencySymbol,
  getSignedUrl,
  onClose,
}: ReceiptViewerProps) {
  const [url, setUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!expense?.receipt_path) {
      setUrl(null);
      return;
    }
    let active = true;
    setLoading(true);
    setError(null);
    getSignedUrl(expense.receipt_path)
      .then((signed) => {
        if (active) setUrl(signed);
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error ? err.message : 'Unable to load receipt.'
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [expense, getSignedUrl]);

  if (!expense) return null;

  const isPdf = (expense.receipt_name || expense.receipt_path || '')
    .toLowerCase()
    .endsWith('.pdf');

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="receipt-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-sheet">
        <div className="modal-handle" />
        <div className="modal-header">
          <div style={{ minWidth: 0 }}>
            <h3 id="receipt-modal-title" className="modal-title">
              Receipt
            </h3>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
              {expense.description || expense.category_name_snapshot} ·{' '}
              {formatCurrency(expense.amount, currencySymbol)} ·{' '}
              {formatDateFull(expense.expense_date)}
            </div>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        <div className="modal-body" style={{ alignItems: 'center' }}>
          {loading ? (
            <div
              style={{
                padding: '48px 0',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 10,
                color: 'var(--text-muted)',
                fontSize: 13,
              }}
            >
              <div className="spinner" />
              Loading private receipt…
            </div>
          ) : error ? (
            <div className="alert alert-error" style={{ width: '100%' }}>
              {error}
            </div>
          ) : url && isPdf ? (
            <div
              style={{
                padding: '28px 16px',
                textAlign: 'center',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 12,
              }}
            >
              <div className="empty-icon">
                <FileText size={24} />
              </div>
              <div style={{ fontSize: 14, fontWeight: 600 }}>
                {expense.receipt_name || 'receipt.pdf'}
              </div>
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-primary btn-sm"
              >
                <ExternalLink size={15} />
                Open PDF
              </a>
            </div>
          ) : url ? (
            <img
              src={url}
              alt={expense.receipt_name || 'Expense receipt'}
              className="receipt-img"
            />
          ) : null}
        </div>

        {url ? (
          <div className="modal-footer">
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-secondary btn-sm"
            >
              <ExternalLink size={14} />
              Open full size
            </a>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={onClose}
            >
              Done
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
