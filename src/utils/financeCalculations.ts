import {
  BudgetInput,
  BudgetRecord,
  CurrencyCode,
  CURRENCY_OPTIONS,
  TransactionInput,
  TransactionRecord,
} from '../types/finance';

export const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
export const PERIOD_PATTERN = /^\d{4}-\d{2}$/;

export interface DashboardTotals {
  totalIncome: number;
  totalExpenses: number;
  netBalance: number;
  savingsRate: number;
  transactionCount: number;
}

export interface MonthlyCashflowPoint {
  month: string; // YYYY-MM
  label: string;
  income: number;
  expense: number;
  net: number;
}

export interface CategorySpendItem {
  category: string;
  amount: number;
  sharePercent: number;
}

export interface BudgetProgressItem {
  budget: BudgetRecord;
  spent: number;
  remaining: number;
  utilizationPercent: number;
  status: 'on_track' | 'near_limit' | 'over_budget';
}

export interface ValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

export function formatCurrency(amount: number, currency: CurrencyCode = 'USD'): string {
  const option = CURRENCY_OPTIONS.find((item) => item.code === currency) ?? CURRENCY_OPTIONS[0];
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat(option.locale, {
    style: 'currency',
    currency: option.code,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safeAmount);
}

export function getCurrentMonthPeriod(referenceDate: Date = new Date()): string {
  const year = referenceDate.getFullYear();
  const month = String(referenceDate.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function getTodayIsoDate(referenceDate: Date = new Date()): string {
  const year = referenceDate.getFullYear();
  const month = String(referenceDate.getMonth() + 1).padStart(2, '0');
  const day = String(referenceDate.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatMonthLabel(period: string): string {
  if (!PERIOD_PATTERN.test(period)) return period;
  const [yearStr, monthStr] = period.split('-');
  const date = new Date(Number(yearStr), Number(monthStr) - 1, 1);
  return date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

export function calculateDashboardTotals(transactions: TransactionRecord[]): DashboardTotals {
  let totalIncome = 0;
  let totalExpenses = 0;

  for (const tx of transactions) {
    const amount = Number.isFinite(tx.amount) && tx.amount > 0 ? tx.amount : 0;
    if (tx.type === 'income') {
      totalIncome += amount;
    } else if (tx.type === 'expense') {
      totalExpenses += amount;
    }
  }

  const netBalance = totalIncome - totalExpenses;
  const savingsRate =
    totalIncome > 0 ? Math.round(((totalIncome - totalExpenses) / totalIncome) * 1000) / 10 : 0;

  return {
    totalIncome: Math.round(totalIncome * 100) / 100,
    totalExpenses: Math.round(totalExpenses * 100) / 100,
    netBalance: Math.round(netBalance * 100) / 100,
    savingsRate,
    transactionCount: transactions.length,
  };
}

export function buildMonthlyCashflow(
  transactions: TransactionRecord[],
  maxMonths: number = 6
): MonthlyCashflowPoint[] {
  const map = new Map<string, { income: number; expense: number }>();

  for (const tx of transactions) {
    if (!DATE_PATTERN.test(tx.date)) continue;
    const month = tx.date.slice(0, 7);
    const entry = map.get(month) ?? { income: 0, expense: 0 };
    if (tx.type === 'income') {
      entry.income += tx.amount;
    } else {
      entry.expense += tx.amount;
    }
    map.set(month, entry);
  }

  const sortedMonths = Array.from(map.keys()).sort();
  const slicedMonths = sortedMonths.slice(-Math.max(1, maxMonths));

  return slicedMonths.map((month) => {
    const entry = map.get(month)!;
    const income = Math.round(entry.income * 100) / 100;
    const expense = Math.round(entry.expense * 100) / 100;
    return {
      month,
      label: formatMonthLabel(month),
      income,
      expense,
      net: Math.round((income - expense) * 100) / 100,
    };
  });
}

export function buildCategoryBreakdown(
  transactions: TransactionRecord[],
  type: 'expense' | 'income' = 'expense'
): CategorySpendItem[] {
  const totals = new Map<string, number>();
  let grandTotal = 0;

  for (const tx of transactions) {
    if (tx.type !== type) continue;
    const amount = Number.isFinite(tx.amount) && tx.amount > 0 ? tx.amount : 0;
    totals.set(tx.category, (totals.get(tx.category) ?? 0) + amount);
    grandTotal += amount;
  }

  return Array.from(totals.entries())
    .map(([category, amount]) => ({
      category,
      amount: Math.round(amount * 100) / 100,
      sharePercent: grandTotal > 0 ? Math.round((amount / grandTotal) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.amount - a.amount);
}

export function calculateBudgetProgress(
  budgets: BudgetRecord[],
  transactions: TransactionRecord[]
): BudgetProgressItem[] {
  return budgets
    .map((budget) => {
      const spent = transactions
        .filter(
          (tx) =>
            tx.type === 'expense' &&
            tx.category === budget.category &&
            tx.date.startsWith(budget.period)
        )
        .reduce((sum, tx) => sum + tx.amount, 0);

      const roundedSpent = Math.round(spent * 100) / 100;
      const remaining = Math.round((budget.limit - roundedSpent) * 100) / 100;
      const utilizationPercent =
        budget.limit > 0 ? Math.round((roundedSpent / budget.limit) * 1000) / 10 : 0;

      let status: BudgetProgressItem['status'] = 'on_track';
      if (roundedSpent > budget.limit) {
        status = 'over_budget';
      } else if (utilizationPercent >= 80) {
        status = 'near_limit';
      }

      return {
        budget,
        spent: roundedSpent,
        remaining,
        utilizationPercent,
        status,
      };
    })
    .sort((a, b) => b.utilizationPercent - a.utilizationPercent);
}

export function filterTransactions(
  transactions: TransactionRecord[],
  filters: {
    search?: string;
    type?: 'all' | 'income' | 'expense';
    category?: string;
    month?: string;
  }
): TransactionRecord[] {
  const searchLower = (filters.search ?? '').trim().toLowerCase();

  return transactions
    .filter((tx) => {
      if (filters.type && filters.type !== 'all' && tx.type !== filters.type) {
        return false;
      }
      if (filters.category && filters.category !== 'all' && tx.category !== filters.category) {
        return false;
      }
      if (filters.month && filters.month !== 'all' && !tx.date.startsWith(filters.month)) {
        return false;
      }
      if (searchLower) {
        const haystack = `${tx.title} ${tx.category} ${tx.notes}`.toLowerCase();
        if (!haystack.includes(searchLower)) {
          return false;
        }
      }
      return true;
    })
    .sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return b.title.localeCompare(a.title);
    });
}

export function validateTransactionInput(input: TransactionInput): ValidationResult {
  const errors: Record<string, string> = {};
  const title = input.title.trim();
  const category = input.category.trim();
  const notes = input.notes.trim();

  if (input.type !== 'income' && input.type !== 'expense') {
    errors.type = 'Select income or expense.';
  }
  if (title.length < 1 || title.length > 100) {
    errors.title = 'Enter a description between 1 and 100 characters.';
  }
  if (!Number.isFinite(input.amount) || input.amount <= 0 || input.amount > 100000000) {
    errors.amount = 'Enter a positive amount up to 100,000,000.';
  }
  if (category.length < 1 || category.length > 40) {
    errors.category = 'Select a category (1–40 characters).';
  }
  if (!DATE_PATTERN.test(input.date)) {
    errors.date = 'Choose a valid date (YYYY-MM-DD).';
  }
  if (notes.length > 300) {
    errors.notes = 'Notes cannot exceed 300 characters.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function sanitizeTransactionInput(input: TransactionInput): TransactionInput {
  return {
    type: input.type,
    title: input.title.trim().slice(0, 100),
    amount: Math.round(Number(input.amount) * 100) / 100,
    category: input.category.trim().slice(0, 40),
    date: input.date.trim(),
    notes: input.notes.trim().slice(0, 300),
  };
}

export function validateBudgetInput(input: BudgetInput): ValidationResult {
  const errors: Record<string, string> = {};
  const category = input.category.trim();

  if (category.length < 1 || category.length > 40) {
    errors.category = 'Select an expense category.';
  }
  if (!Number.isFinite(input.limit) || input.limit <= 0 || input.limit > 100000000) {
    errors.limit = 'Enter a positive monthly limit up to 100,000,000.';
  }
  if (!PERIOD_PATTERN.test(input.period)) {
    errors.period = 'Select a valid month (YYYY-MM).';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function sanitizeBudgetInput(input: BudgetInput): BudgetInput {
  return {
    category: input.category.trim().slice(0, 40),
    limit: Math.round(Number(input.limit) * 100) / 100,
    period: input.period.trim(),
  };
}
