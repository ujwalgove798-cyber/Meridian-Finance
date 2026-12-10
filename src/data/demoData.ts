import { BudgetRecord, TransactionRecord, UserProfile } from '../types/finance';
import { getCurrentMonthPeriod } from '../utils/financeCalculations';

const currentMonth = getCurrentMonthPeriod();

function shiftMonth(period: string, offset: number): string {
  const [y, m] = period.split('-').map(Number);
  const date = new Date(y, m - 1 + offset, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

const prevMonth1 = shiftMonth(currentMonth, -1);
const prevMonth2 = shiftMonth(currentMonth, -2);
const prevMonth3 = shiftMonth(currentMonth, -3);

export const PREVIEW_PROFILE: UserProfile = {
  uid: 'preview-user',
  displayName: 'Alex Rivera',
  email: 'alex.rivera@example.com',
  currency: 'USD',
  monthlySavingsGoal: 1800,
};

export const PREVIEW_TRANSACTIONS: TransactionRecord[] = [
  {
    id: 'demo-tx-1',
    userId: 'preview-user',
    type: 'income',
    title: 'Northstar Systems Payroll',
    amount: 5850,
    category: 'Salary',
    date: `${currentMonth}-01`,
    notes: 'Monthly primary salary deposit',
  },
  {
    id: 'demo-tx-2',
    userId: 'preview-user',
    type: 'expense',
    title: 'Parkview Residences Rent',
    amount: 1950,
    category: 'Housing',
    date: `${currentMonth}-02`,
    notes: 'Monthly lease payment',
  },
  {
    id: 'demo-tx-3',
    userId: 'preview-user',
    type: 'expense',
    title: 'Whole Foods Market',
    amount: 248.4,
    category: 'Groceries',
    date: `${currentMonth}-04`,
    notes: 'Weekly pantry & produce',
  },
  {
    id: 'demo-tx-4',
    userId: 'preview-user',
    type: 'income',
    title: 'Product Architecture Retainer',
    amount: 1200,
    category: 'Freelance',
    date: `${currentMonth}-05`,
    notes: 'Q4 advisory milestone',
  },
  {
    id: 'demo-tx-5',
    userId: 'preview-user',
    type: 'expense',
    title: 'ConEdison & Fiber Internet',
    amount: 184.25,
    category: 'Utilities',
    date: `${currentMonth}-06`,
    notes: 'Electric + gigabit internet',
  },
  {
    id: 'demo-tx-6',
    userId: 'preview-user',
    type: 'expense',
    title: 'Osteria Mozza Dinner',
    amount: 118.5,
    category: 'Dining',
    date: `${currentMonth}-07`,
    notes: 'Client dinner',
  },
  {
    id: 'demo-tx-7',
    userId: 'preview-user',
    type: 'expense',
    title: 'Metro Transit Pass',
    amount: 132,
    category: 'Transport',
    date: `${currentMonth}-08`,
    notes: 'Monthly commuter pass',
  },
  {
    id: 'demo-tx-8',
    userId: 'preview-user',
    type: 'income',
    title: 'Northstar Systems Payroll',
    amount: 5850,
    category: 'Salary',
    date: `${prevMonth1}-01`,
    notes: 'Monthly payroll',
  },
  {
    id: 'demo-tx-9',
    userId: 'preview-user',
    type: 'expense',
    title: 'Parkview Residences Rent',
    amount: 1950,
    category: 'Housing',
    date: `${prevMonth1}-02`,
    notes: 'Monthly lease payment',
  },
  {
    id: 'demo-tx-10',
    userId: 'preview-user',
    type: 'expense',
    title: 'Trader Joe Market',
    amount: 392.15,
    category: 'Groceries',
    date: `${prevMonth1}-14`,
    notes: 'Monthly groceries',
  },
  {
    id: 'demo-tx-11',
    userId: 'preview-user',
    type: 'income',
    title: 'Northstar Systems Payroll',
    amount: 5850,
    category: 'Salary',
    date: `${prevMonth2}-01`,
    notes: 'Monthly payroll',
  },
  {
    id: 'demo-tx-12',
    userId: 'preview-user',
    type: 'expense',
    title: 'Parkview Residences Rent',
    amount: 1950,
    category: 'Housing',
    date: `${prevMonth2}-02`,
    notes: 'Monthly lease payment',
  },
  {
    id: 'demo-tx-13',
    userId: 'preview-user',
    type: 'expense',
    title: 'Annual Flight Booking',
    amount: 640,
    category: 'Travel',
    date: `${prevMonth2}-19`,
    notes: 'Round-trip airfare',
  },
  {
    id: 'demo-tx-14',
    userId: 'preview-user',
    type: 'income',
    title: 'Northstar Systems Payroll',
    amount: 5600,
    category: 'Salary',
    date: `${prevMonth3}-01`,
    notes: 'Monthly payroll',
  },
  {
    id: 'demo-tx-15',
    userId: 'preview-user',
    type: 'expense',
    title: 'Parkview Residences Rent',
    amount: 1950,
    category: 'Housing',
    date: `${prevMonth3}-02`,
    notes: 'Monthly lease payment',
  },
];

export const PREVIEW_BUDGETS: BudgetRecord[] = [
  {
    id: 'demo-b-1',
    userId: 'preview-user',
    category: 'Housing',
    limit: 2000,
    period: currentMonth,
  },
  {
    id: 'demo-b-2',
    userId: 'preview-user',
    category: 'Groceries',
    limit: 450,
    period: currentMonth,
  },
  {
    id: 'demo-b-3',
    userId: 'preview-user',
    category: 'Dining',
    limit: 200,
    period: currentMonth,
  },
  {
    id: 'demo-b-4',
    userId: 'preview-user',
    category: 'Utilities',
    limit: 220,
    period: currentMonth,
  },
];
