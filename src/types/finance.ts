export type TransactionType = 'income' | 'expense';

export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'INR' | 'CAD' | 'AUD';

export type UserRole = 'user' | 'admin';

export type AccountStatus = 'pending' | 'approved' | 'rejected' | 'suspended';

export type LoginResult = 'success' | 'failed';

export type LoginPortal = 'user' | 'admin';

export type AdminActionType = 'approve' | 'reject' | 'suspend' | 'reactivate';

export type AppPage =
  | 'home'
  | 'dashboard'
  | 'about'
  | 'admin-login'
  | 'login'
  | 'register'
  | 'admin-dashboard';

export const BOOTSTRAPPED_ADMIN_EMAILS = [
  'ujwalgove798@gmail.com',
  'vishwasvreddy04@gmail.com',
] as const;

export const BOOTSTRAPPED_ADMIN_EMAIL = BOOTSTRAPPED_ADMIN_EMAILS[0];

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  role: UserRole;
  status: AccountStatus;
  currency: CurrencyCode;
  monthlySavingsGoal: number;
  statusUpdatedAt?: unknown;
  statusUpdatedBy?: string;
  statusReason?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TransactionRecord {
  id: string;
  userId: string;
  type: TransactionType;
  title: string;
  amount: number;
  category: string;
  date: string; // YYYY-MM-DD
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TransactionInput {
  type: TransactionType;
  title: string;
  amount: number;
  category: string;
  date: string;
  notes: string;
}

export interface BudgetRecord {
  id: string;
  userId: string;
  category: string;
  limit: number;
  period: string; // YYYY-MM
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BudgetInput {
  category: string;
  limit: number;
  period: string;
}

export interface LoginActivityRecord {
  id: string;
  userId: string;
  username: string;
  email: string;
  loginDate: string; // YYYY-MM-DD
  loginTime: string; // HH:mm:ss
  loginResult: LoginResult;
  failureReason: string;
  accountStatus: AccountStatus | 'unknown';
  portal: LoginPortal;
  createdAt?: unknown;
}

export interface AdminActivityLogRecord {
  id: string;
  adminId: string;
  adminEmail: string;
  targetUserId: string;
  targetUserEmail: string;
  targetUserName: string;
  action: AdminActionType;
  previousStatus: AccountStatus;
  newStatus: AccountStatus;
  reason: string;
  createdAt?: unknown;
}

export const INCOME_CATEGORIES = [
  'Salary',
  'Freelance',
  'Investments',
  'Dividends',
  'Rental Income',
  'Bonus',
  'Other Income',
] as const;

export const EXPENSE_CATEGORIES = [
  'Housing',
  'Groceries',
  'Dining',
  'Transport',
  'Utilities',
  'Healthcare',
  'Software',
  'Travel',
  'Entertainment',
  'Shopping',
  'Other Expense',
] as const;

export const CURRENCY_OPTIONS: { code: CurrencyCode; label: string; locale: string }[] = [
  { code: 'USD', label: 'USD ($)', locale: 'en-US' },
  { code: 'EUR', label: 'EUR (€)', locale: 'de-DE' },
  { code: 'GBP', label: 'GBP (£)', locale: 'en-GB' },
  { code: 'INR', label: 'INR (₹)', locale: 'en-IN' },
  { code: 'CAD', label: 'CAD ($)', locale: 'en-CA' },
  { code: 'AUD', label: 'AUD ($)', locale: 'en-AU' },
];
