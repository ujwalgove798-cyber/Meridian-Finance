export type TransactionType = 'income' | 'expense';

export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'INR' | 'CAD' | 'AUD';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  currency: CurrencyCode;
  monthlySavingsGoal: number;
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
