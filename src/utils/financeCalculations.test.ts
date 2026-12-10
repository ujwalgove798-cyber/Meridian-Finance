import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCategoryBreakdown,
  buildMonthlyCashflow,
  calculateBudgetProgress,
  calculateDashboardTotals,
  filterTransactions,
  sanitizeTransactionInput,
  validateBudgetInput,
  validateTransactionInput,
} from './financeCalculations';
import { BudgetRecord, TransactionRecord } from '../types/finance';

const SAMPLE_TRANSACTIONS: TransactionRecord[] = [
  {
    id: 'tx-1',
    userId: 'user-1',
    type: 'income',
    title: 'Monthly Salary',
    amount: 5400,
    category: 'Salary',
    date: '2026-12-01',
    notes: 'Direct deposit',
  },
  {
    id: 'tx-2',
    userId: 'user-1',
    type: 'expense',
    title: 'Apartment Rent',
    amount: 1850,
    category: 'Housing',
    date: '2026-12-02',
    notes: 'December rent',
  },
  {
    id: 'tx-3',
    userId: 'user-1',
    type: 'expense',
    title: 'Fresh Market Groceries',
    amount: 320.5,
    category: 'Groceries',
    date: '2026-12-04',
    notes: 'Weekly groceries',
  },
  {
    id: 'tx-4',
    userId: 'user-1',
    type: 'income',
    title: 'Design Advisory',
    amount: 950,
    category: 'Freelance',
    date: '2026-11-18',
    notes: 'Client retainer',
  },
  {
    id: 'tx-5',
    userId: 'user-1',
    type: 'expense',
    title: 'Trader Joe Market',
    amount: 210,
    category: 'Groceries',
    date: '2026-11-22',
    notes: '',
  },
];

test('calculateDashboardTotals computes income, expenses, net balance, and savings rate', () => {
  const totals = calculateDashboardTotals(SAMPLE_TRANSACTIONS);
  assert.equal(totals.totalIncome, 6350);
  assert.equal(totals.totalExpenses, 2380.5);
  assert.equal(totals.netBalance, 3969.5);
  assert.equal(totals.savingsRate, 62.5);
  assert.equal(totals.transactionCount, 5);
});

test('calculateDashboardTotals handles empty ledger safely', () => {
  const totals = calculateDashboardTotals([]);
  assert.deepEqual(totals, {
    totalIncome: 0,
    totalExpenses: 0,
    netBalance: 0,
    savingsRate: 0,
    transactionCount: 0,
  });
});

test('buildMonthlyCashflow aggregates income and expenses chronologically', () => {
  const cashflow = buildMonthlyCashflow(SAMPLE_TRANSACTIONS, 6);
  assert.equal(cashflow.length, 2);
  assert.equal(cashflow[0].month, '2026-11');
  assert.equal(cashflow[0].income, 950);
  assert.equal(cashflow[0].expense, 210);
  assert.equal(cashflow[0].net, 740);

  assert.equal(cashflow[1].month, '2026-12');
  assert.equal(cashflow[1].income, 5400);
  assert.equal(cashflow[1].expense, 2170.5);
});

test('buildCategoryBreakdown ranks expense categories by amount and share', () => {
  const breakdown = buildCategoryBreakdown(SAMPLE_TRANSACTIONS, 'expense');
  assert.equal(breakdown.length, 2);
  assert.equal(breakdown[0].category, 'Housing');
  assert.equal(breakdown[0].amount, 1850);
  assert.equal(breakdown[1].category, 'Groceries');
  assert.equal(breakdown[1].amount, 530.5);
});

test('calculateBudgetProgress matches expenses in matching category and period', () => {
  const budgets: BudgetRecord[] = [
    { id: 'b-1', userId: 'user-1', category: 'Groceries', limit: 300, period: '2026-12' },
    { id: 'b-2', userId: 'user-1', category: 'Housing', limit: 2000, period: '2026-12' },
  ];
  const progress = calculateBudgetProgress(budgets, SAMPLE_TRANSACTIONS);
  assert.equal(progress[0].budget.category, 'Groceries');
  assert.equal(progress[0].spent, 320.5);
  assert.equal(progress[0].remaining, -20.5);
  assert.equal(progress[0].status, 'over_budget');

  assert.equal(progress[1].budget.category, 'Housing');
  assert.equal(progress[1].spent, 1850);
  assert.equal(progress[1].status, 'near_limit');
});

test('filterTransactions filters by type, category, month, and search text', () => {
  const filtered = filterTransactions(SAMPLE_TRANSACTIONS, {
    type: 'expense',
    category: 'Groceries',
    month: '2026-12',
    search: 'fresh',
  });
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].id, 'tx-3');
});

test('validateTransactionInput rejects invalid amounts, empty title, and malformed dates', () => {
  const bad = validateTransactionInput({
    type: 'expense',
    title: '   ',
    amount: -20,
    category: '',
    date: '12/08/2026',
    notes: 'ok',
  });
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.title);
  assert.ok(bad.errors.amount);
  assert.ok(bad.errors.category);
  assert.ok(bad.errors.date);
});

test('sanitizeTransactionInput trims whitespace and rounds to cents', () => {
  const clean = sanitizeTransactionInput({
    type: 'income',
    title: '  Consulting Fee  ',
    amount: 125.456,
    category: ' Freelance ',
    date: '2026-12-08',
    notes: '  Q4 invoice  ',
  });
  assert.equal(clean.title, 'Consulting Fee');
  assert.equal(clean.amount, 125.46);
  assert.equal(clean.category, 'Freelance');
  assert.equal(clean.notes, 'Q4 invoice');
});

test('validateBudgetInput enforces positive limits and YYYY-MM period', () => {
  const bad = validateBudgetInput({ category: 'Dining', limit: 0, period: '2026-12-01' });
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.limit);
  assert.ok(bad.errors.period);

  const good = validateBudgetInput({ category: 'Dining', limit: 450, period: '2026-12' });
  assert.equal(good.valid, true);
});
