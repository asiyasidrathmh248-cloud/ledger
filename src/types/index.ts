export type TabId = 'tasks' | 'expenses' | 'reports' | 'settings';

export type TaskPriority = 'low' | 'medium' | 'high';

export type TaskFilter = 'all' | 'pending' | 'completed';

export type PaymentMethod = 'Cash' | 'UPI' | 'Card' | 'Bank Transfer' | 'Other';

export const PAYMENT_METHODS: PaymentMethod[] = [
  'UPI',
  'Cash',
  'Card',
  'Bank Transfer',
  'Other',
];

export type SortOrder = 'newest' | 'oldest';

export interface Task {
  id: string;
  user_id: string;
  title: string;
  completed: boolean;
  completed_at: string | null;
  due_date: string | null;
  priority: TaskPriority | null;
  created_at: string;
  updated_at: string;
}

export interface ExpenseCategory {
  id: string;
  user_id: string;
  name: string;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface Expense {
  id: string;
  user_id: string;
  category_id: string | null;
  category_name_snapshot: string;
  amount: number;
  description: string;
  expense_date: string; // YYYY-MM-DD
  payment_method: PaymentMethod;
  receipt_path: string | null;
  receipt_name: string | null;
  created_at: string;
  updated_at: string;
}

export interface UserSettings {
  user_id: string;
  currency_code: string;
  currency_symbol: string;
  default_payment_method: PaymentMethod;
  week_starts_on: 0 | 1;
  confirm_before_delete: boolean;
  categories_initialized: boolean;
  created_at: string;
  updated_at: string;
}

export interface ExpenseFormData {
  amount: number;
  category_id: string | null;
  category_name_snapshot: string;
  description: string;
  expense_date: string;
  payment_method: PaymentMethod;
  receipt_file?: File | null;
  remove_receipt?: boolean;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

export type ReportPreset =
  | 'this_month'
  | 'last_month'
  | 'last_30_days'
  | 'this_year'
  | 'all_time'
  | 'custom';
