import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import {
  BudgetInput,
  BudgetRecord,
  CurrencyCode,
  EXPENSE_CATEGORIES,
  TransactionRecord,
} from '../types/finance';
import {
  calculateBudgetProgress,
  formatCurrency,
  formatMonthLabel,
  getCurrentMonthPeriod,
  validateBudgetInput,
} from '../utils/financeCalculations';

interface BudgetsViewProps {
  budgets: BudgetRecord[];
  transactions: TransactionRecord[];
  currency: CurrencyCode;
  loading: boolean;
  compact?: boolean;
  onCreateBudget: (input: BudgetInput) => Promise<void>;
  onUpdateBudget: (budgetId: string, limit: number) => Promise<void>;
  onDeleteBudget: (budgetId: string) => Promise<void>;
  onViewAll?: () => void;
}

export const BudgetsView: React.FC<BudgetsViewProps> = ({
  budgets,
  transactions,
  currency,
  loading,
  compact = false,
  onCreateBudget,
  onUpdateBudget,
  onDeleteBudget,
  onViewAll,
}) => {
  const [showForm, setShowForm] = useState(false);
  const [category, setCategory] = useState<string>(EXPENSE_CATEGORIES[1]);
  const [limit, setLimit] = useState('');
  const [period, setPeriod] = useState(getCurrentMonthPeriod());
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editLimitValue, setEditLimitValue] = useState('');

  const progressItems = useMemo(
    () => calculateBudgetProgress(budgets, transactions),
    [budgets, transactions]
  );

  const displayedItems = compact ? progressItems.slice(0, 4) : progressItems;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const payload: BudgetInput = {
      category,
      limit: Number(limit),
      period,
    };
    const validation = validateBudgetInput(payload);
    if (!validation.valid) {
      setFormError(Object.values(validation.errors)[0] || 'Invalid budget values.');
      return;
    }

    setSubmitting(true);
    try {
      await onCreateBudget(payload);
      setLimit('');
      setShowForm(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save budget.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveEdit = async (budgetId: string) => {
    const val = Number(editLimitValue);
    if (!Number.isFinite(val) || val <= 0 || val > 100000000) {
      setFormError('Enter a valid positive limit up to 100,000,000.');
      return;
    }
    setFormError(null);
    setSubmitting(true);
    try {
      await onUpdateBudget(budgetId, val);
      setEditingId(null);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <section className="bg-white border border-slate-200 rounded-xl p-6" aria-busy="true">
        <div className="h-5 w-36 bg-slate-200 rounded mb-4 animate-pulse" />
        <div className="space-y-3">
          {[1, 2, 3].map((row) => (
            <div key={row} className="h-14 bg-slate-100 rounded animate-pulse" />
          ))}
        </div>
      </section>
    );
  }

  return (
    <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3 mb-5">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-slate-900">
            {compact ? 'Monthly Budgets' : 'Category Spending Limits'}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Category caps compared against actual expenses
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {compact && onViewAll && budgets.length > 0 && (
            <button
              type="button"
              onClick={onViewAll}
              className="text-sm font-medium text-emerald-700 hover:text-emerald-800 whitespace-nowrap cursor-pointer"
            >
              Manage
            </button>
          )}
          {!compact && (
            <button
              type="button"
              onClick={() => {
                setShowForm((prev) => !prev);
                setFormError(null);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {showForm ? 'Close form' : 'New Budget'}
            </button>
          )}
        </div>
      </div>

      {!compact && showForm && (
        <form
          onSubmit={handleCreate}
          className="mb-6 p-5 bg-slate-50 border border-slate-200 rounded-xl space-y-4"
          noValidate
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="budget-cat" className="block text-xs font-medium text-slate-700 mb-1.5">
                Expense category
              </label>
              <select
                id="budget-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              >
                {EXPENSE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="budget-limit" className="block text-xs font-medium text-slate-700 mb-1.5">
                Monthly limit
              </label>
              <input
                id="budget-limit"
                type="number"
                step="1"
                min="1"
                value={limit}
                onChange={(e) => setLimit(e.target.value)}
                placeholder="500"
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              />
            </div>

            <div>
              <label htmlFor="budget-period" className="block text-xs font-medium text-slate-700 mb-1.5">
                Month
              </label>
              <input
                id="budget-period"
                type="month"
                value={period}
                onChange={(e) => setPeriod(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              />
            </div>
          </div>

          {formError && (
            <p role="alert" className="text-xs text-red-600">
              {formError}
            </p>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
            >
              {submitting ? 'Saving...' : 'Save Budget'}
            </button>
          </div>
        </form>
      )}

      {!compact && formError && !showForm && (
        <p role="alert" className="mb-4 text-xs text-red-600">
          {formError}
        </p>
      )}

      {displayedItems.length === 0 ? (
        <div className="py-10 text-center border border-dashed border-slate-200 rounded-lg">
          <p className="text-sm font-medium text-slate-900">No monthly budgets configured</p>
          <p className="text-xs text-slate-500 mt-1 mb-4">
            Set category caps to track how close your spending is to your monthly target.
          </p>
          {!compact && (
            <button
              type="button"
              onClick={() => setShowForm(true)}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Create First Budget
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          {displayedItems.map(({ budget, spent, remaining, utilizationPercent, status }) => {
            const isEditing = editingId === budget.id;
            const barColor =
              status === 'over_budget'
                ? 'bg-red-600'
                : status === 'near_limit'
                  ? 'bg-amber-600'
                  : 'bg-emerald-600';
            const statusText =
              status === 'over_budget'
                ? 'Over budget'
                : status === 'near_limit'
                  ? 'Near limit'
                  : 'On track';
            const statusColor =
              status === 'over_budget'
                ? 'text-red-600'
                : status === 'near_limit'
                  ? 'text-amber-700'
                  : 'text-emerald-700';

            return (
              <div key={budget.id} className="space-y-2 pb-4 border-b border-slate-100 last:border-b-0 last:pb-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm">
                    <span className="font-medium text-slate-900">{budget.category}</span>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span className="text-xs text-slate-500">{formatMonthLabel(budget.period)}</span>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span className={`text-xs font-medium ${statusColor}`}>{statusText}</span>
                  </div>

                  <div className="flex items-center gap-3">
                    {isEditing ? (
                      <div className="flex items-center gap-2">
                        <label htmlFor={`edit-limit-${budget.id}`} className="sr-only">
                          New limit for {budget.category}
                        </label>
                        <input
                          id={`edit-limit-${budget.id}`}
                          type="number"
                          min="1"
                          step="1"
                          value={editLimitValue}
                          onChange={(e) => setEditLimitValue(e.target.value)}
                          className="w-24 px-2 py-1 text-xs font-mono border border-slate-300 rounded-md"
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveEdit(budget.id)}
                          className="px-2.5 py-1 text-xs font-medium text-white bg-slate-900 rounded-md cursor-pointer"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="px-2 py-1 text-xs text-slate-600 hover:text-slate-900 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <>
                        <span className="text-xs font-mono tabular-nums text-slate-700">
                          {formatCurrency(spent, currency)} / {formatCurrency(budget.limit, currency)}
                        </span>
                        {!compact && (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              aria-label={`Edit "${budget.category}" budget`}
                              onClick={() => {
                                setEditingId(budget.id);
                                setEditLimitValue(String(budget.limit));
                              }}
                              className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Delete "${budget.category}" budget`}
                              onClick={() => onDeleteBudget(budget.id)}
                              className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-md cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>

                <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${barColor}`}
                    style={{ width: `${Math.min(100, Math.max(0, utilizationPercent))}%` }}
                  />
                </div>

                <div className="flex items-center justify-between text-xs text-slate-500 font-mono tabular-nums">
                  <span>{utilizationPercent.toFixed(1)}% utilized</span>
                  <span>
                    {remaining >= 0
                      ? `${formatCurrency(remaining, currency)} remaining`
                      : `${formatCurrency(Math.abs(remaining), currency)} over limit`}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
