import { CheckCircle2, AlertCircle, Info } from 'lucide-react';
import { useToast } from '../hooks/useToast';

export function ToastContainer() {
  const { toasts, dismissToast } = useToast();
  if (toasts.length === 0) return null;

  return (
    <div className="toast-container" aria-live="polite" aria-atomic="true">
      {toasts.map((toast) => (
        <button
          key={toast.id}
          type="button"
          className={`toast ${toast.type}`}
          onClick={() => dismissToast(toast.id)}
        >
          <span className="toast-icon" style={{ display: 'grid', placeItems: 'center' }}>
            {toast.type === 'success' ? (
              <CheckCircle2 size={16} />
            ) : toast.type === 'error' ? (
              <AlertCircle size={16} />
            ) : (
              <Info size={16} />
            )}
          </span>
          <span>{toast.message}</span>
        </button>
      ))}
    </div>
  );
}
