import React from 'react';
import { CurrencyCode } from '../types/finance';
import { DashboardTotals, formatCurrency } from '../utils/financeCalculations';

interface KpiSummaryGridProps {
  totals: DashboardTotals;
  currency: CurrencyCode;
  loading?: boolean;
}

export const KpiSummaryGrid: React.FC<KpiSummaryGridProps> = ({ totals, currency, loading }) => {
  if (loading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4" aria-busy="true">
        {[1, 2, 3, 4].map((idx) => (
          <div
            key={idx}
            className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 animate-pulse"
          >
            <div className="h-3.5 w-24 bg-slate-200 rounded" />
            <div className="h-8 w-36 bg-slate-200 rounded" />
            <div className="h-3 w-28 bg-slate-100 rounded" />
          </div>
        ))}
      </div>
    );
  }

  const netPositive = totals.netBalance >= 0;

  return (
    <section aria-label="Financial summary" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <p className="text-xs font-medium text-slate-500">Net Balance</p>
        <p
          className={`mt-2 text-2xl sm:text-3xl font-semibold tracking-tight font-mono tabular-nums ${
            netPositive ? 'text-slate-900' : 'text-red-600'
          }`}
          data-testid="kpi-net-balance"
        >
          {formatCurrency(totals.netBalance, currency)}
        </p>
        <p className="mt-2 text-xs text-slate-500">
          {totals.transactionCount} {totals.transactionCount === 1 ? 'recorded entry' : 'recorded entries'}
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <p className="text-xs font-medium text-slate-500">Total Income</p>
        <p
          className="mt-2 text-2xl sm:text-3xl font-semibold tracking-tight text-emerald-700 font-mono tabular-nums"
          data-testid="kpi-total-income"
        >
          +{formatCurrency(totals.totalIncome, currency)}
        </p>
        <p className="mt-2 text-xs text-slate-500">Cumulative inflows</p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <p className="text-xs font-medium text-slate-500">Total Expenses</p>
        <p
          className="mt-2 text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 font-mono tabular-nums"
          data-testid="kpi-total-expenses"
        >
          −{formatCurrency(totals.totalExpenses, currency)}
        </p>
        <p className="mt-2 text-xs text-slate-500">Cumulative outflows</p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <p className="text-xs font-medium text-slate-500">Savings Rate</p>
        <p
          className={`mt-2 text-2xl sm:text-3xl font-semibold tracking-tight font-mono tabular-nums ${
            totals.savingsRate >= 20
              ? 'text-emerald-700'
              : totals.savingsRate >= 0
                ? 'text-slate-900'
                : 'text-red-600'
          }`}
          data-testid="kpi-savings-rate"
        >
          {totals.savingsRate.toFixed(1)}%
        </p>
        <p className="mt-2 text-xs text-slate-500">
          {totals.savingsRate >= 20
            ? 'Healthy surplus'
            : totals.savingsRate >= 0
              ? 'Positive margin'
              : 'Spending exceeds income'}
        </p>
      </div>
    </section>
  );
};
