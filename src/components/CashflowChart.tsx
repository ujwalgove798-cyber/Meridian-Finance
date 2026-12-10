import React, { useState } from 'react';
import { CurrencyCode } from '../types/finance';
import {
  CategorySpendItem,
  formatCurrency,
  MonthlyCashflowPoint,
} from '../utils/financeCalculations';

interface CashflowChartProps {
  cashflow: MonthlyCashflowPoint[];
  categoryBreakdown: CategorySpendItem[];
  currency: CurrencyCode;
}

export const CashflowChart: React.FC<CashflowChartProps> = ({
  cashflow,
  categoryBreakdown,
  currency,
}) => {
  const [hoveredMonth, setHoveredMonth] = useState<string | null>(null);

  const maxVal = Math.max(
    1,
    ...cashflow.flatMap((point) => [point.income, point.expense])
  );

  const activePoint =
    cashflow.find((p) => p.month === hoveredMonth) ??
    cashflow[cashflow.length - 1] ??
    null;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
      {/* Monthly Cashflow Comparison */}
      <section className="xl:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Monthly Cashflow</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Income versus expenses across recent active months
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600 inline-block" aria-hidden="true" />
              Income
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-slate-800 inline-block" aria-hidden="true" />
              Expenses
            </span>
          </div>
        </div>

        {cashflow.length === 0 ? (
          <div className="h-56 flex items-center justify-center border border-dashed border-slate-200 rounded-lg text-sm text-slate-500">
            Add income or expense entries to plot your monthly cashflow.
          </div>
        ) : (
          <>
            <div className="h-52 flex items-end gap-4 sm:gap-6 pt-6 pb-2 border-b border-slate-200">
              {cashflow.map((point) => {
                const incomeHeight = Math.max(4, Math.round((point.income / maxVal) * 100));
                const expenseHeight = Math.max(4, Math.round((point.expense / maxVal) * 100));
                const isSelected = activePoint?.month === point.month;

                return (
                  <button
                    key={point.month}
                    type="button"
                    onMouseEnter={() => setHoveredMonth(point.month)}
                    onFocus={() => setHoveredMonth(point.month)}
                    onClick={() => setHoveredMonth(point.month)}
                    className={`flex-1 h-full flex flex-col justify-end items-center gap-2 group cursor-pointer focus:outline-none rounded-md px-1 ${
                      isSelected ? 'bg-slate-50' : ''
                    }`}
                    aria-label={`${point.label}: Income ${formatCurrency(point.income, currency)}, Expenses ${formatCurrency(point.expense, currency)}`}
                  >
                    <div className="w-full h-full flex items-end justify-center gap-1.5">
                      <div
                        className="w-3 sm:w-4 bg-emerald-600 rounded-t transition-opacity group-hover:opacity-90"
                        style={{ height: `${point.income > 0 ? incomeHeight : 0}%` }}
                      />
                      <div
                        className="w-3 sm:w-4 bg-slate-800 rounded-t transition-opacity group-hover:opacity-90"
                        style={{ height: `${point.expense > 0 ? expenseHeight : 0}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-4 sm:gap-6 pt-2.5">
              {cashflow.map((point) => (
                <div key={point.month} className="flex-1 text-center">
                  <span className="text-[11px] font-mono text-slate-500 whitespace-nowrap">
                    {point.label}
                  </span>
                </div>
              ))}
            </div>

            {activePoint && (
              <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4 text-xs">
                <span className="font-medium text-slate-700">{activePoint.label} summary</span>
                <div className="flex flex-wrap items-center gap-4 font-mono tabular-nums">
                  <span className="text-emerald-700">
                    In: {formatCurrency(activePoint.income, currency)}
                  </span>
                  <span className="text-slate-700">
                    Out: {formatCurrency(activePoint.expense, currency)}
                  </span>
                  <span className={activePoint.net >= 0 ? 'text-slate-900 font-semibold' : 'text-red-600 font-semibold'}>
                    Net: {formatCurrency(activePoint.net, currency)}
                  </span>
                </div>
              </div>
            )}
          </>
        )}
      </section>

      {/* Expense Breakdown by Category */}
      <section className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-6">
        <div className="mb-5">
          <h2 className="text-base font-semibold text-slate-900">Spending Breakdown</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Top expense categories ranked by share
          </p>
        </div>

        {categoryBreakdown.length === 0 ? (
          <div className="h-56 flex items-center justify-center border border-dashed border-slate-200 rounded-lg text-sm text-slate-500">
            No expense categories recorded yet.
          </div>
        ) : (
          <div className="space-y-4">
            {categoryBreakdown.slice(0, 6).map((item) => (
              <div key={item.category} className="space-y-1.5">
                <div className="flex items-center justify-between gap-3 text-sm">
                  <span className="font-medium text-slate-800 truncate">{item.category}</span>
                  <span className="font-mono tabular-nums text-xs text-slate-700 whitespace-nowrap">
                    {formatCurrency(item.amount, currency)} · {item.sharePercent.toFixed(1)}%
                  </span>
                </div>
                <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-slate-900 rounded-full"
                    style={{ width: `${Math.min(100, Math.max(2, item.sharePercent))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
