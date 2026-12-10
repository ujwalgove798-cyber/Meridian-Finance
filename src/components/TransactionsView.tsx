import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { CurrencyCode, TransactionRecord } from '../types/finance';
import { filterTransactions, formatCurrency } from '../utils/financeCalculations';

interface TransactionsViewProps {
  transactions: TransactionRecord[];
  currency: CurrencyCode;
  loading: boolean;
  compact?: boolean;
  onAddNew: () => void;
  onEdit: (tx: TransactionRecord) => void;
  onDelete: (id: string) => Promise<void>;
  onViewAll?: () => void;
}

export const TransactionsView: React.FC<TransactionsViewProps> = ({
  transactions,
  currency,
  loading,
  compact = false,
  onAddNew,
  onEdit,
  onDelete,
  onViewAll,
}) => {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const uniqueCategories = useMemo(() => {
    const set = new Set(transactions.map((tx) => tx.category));
    return Array.from(set).sort();
  }, [transactions]);

  const filtered = useMemo(() => {
    const list = filterTransactions(transactions, {
      search,
      type: typeFilter,
      category: categoryFilter,
    });
    return compact ? list.slice(0, 6) : list;
  }, [transactions, search, typeFilter, categoryFilter, compact]);

  const handleConfirmDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await onDelete(id);
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  };

  if (loading) {
    return (
      <section className="bg-white border border-slate-200 rounded-xl p-6" aria-busy="true">
        <div className="h-5 w-44 bg-slate-200 rounded mb-4 animate-pulse" />
        <div className="space-y-3">
          {[1, 2, 3, 4].map((row) => (
            <div key={row} className="h-11 bg-slate-100 rounded animate-pulse" />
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
            {compact ? 'Recent Transactions' : 'All Entries'}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {compact
              ? 'Latest income and expense entries'
              : `${filtered.length} ${filtered.length === 1 ? 'entry' : 'entries'} shown`}
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {compact && onViewAll && transactions.length > 0 && (
            <button
              type="button"
              onClick={onViewAll}
              className="text-sm font-medium text-emerald-700 hover:text-emerald-800 whitespace-nowrap cursor-pointer"
            >
              View all
            </button>
          )}
          {!compact && (
            <button
              type="button"
              onClick={onAddNew}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add Transaction
            </button>
          )}
        </div>
      </div>

      {!compact && (
        <div className="flex flex-col md:flex-row md:items-center gap-3 mb-5 pb-5 border-b border-slate-200">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <label htmlFor="tx-search" className="sr-only">
              Search transactions
            </label>
            <input
              id="tx-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search description, category, or notes..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg shrink-0" role="group" aria-label="Filter by type">
            {(['all', 'income', 'expense'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTypeFilter(t)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap cursor-pointer ${
                  typeFilter === t
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="shrink-0">
            <label htmlFor="tx-cat-filter" className="sr-only">
              Filter by category
            </label>
            <select
              id="tx-cat-filter"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full md:w-44 px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
            >
              <option value="all">All categories</option>
              {uniqueCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="py-12 text-center border border-dashed border-slate-200 rounded-lg">
          <p className="text-sm font-medium text-slate-900">
            {transactions.length === 0
              ? 'No transactions recorded yet'
              : 'No matching transactions found'}
          </p>
          <p className="text-xs text-slate-500 mt-1 mb-5">
            {transactions.length === 0
              ? 'Add your first income or expense entry to see real-time dashboard totals.'
              : 'Try adjusting your search query or clearing active filters.'}
          </p>
          {transactions.length === 0 && (
            <button
              type="button"
              onClick={onAddNew}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Log First Entry
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Desktop Data Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                  <th className="py-2.5 pr-3">Date</th>
                  <th className="py-2.5 px-3">Description</th>
                  {!compact && <th className="py-2.5 px-3">Category</th>}
                  <th className="py-2.5 px-3 text-right">Amount</th>
                  <th className="py-2.5 pl-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((tx) => {
                  const isIncome = tx.type === 'income';
                  const confirming = confirmDeleteId === tx.id;
                  return (
                    <tr key={tx.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 pr-3 font-mono tabular-nums text-xs text-slate-500 whitespace-nowrap">
                        {tx.date}
                      </td>
                      <td className="py-3 px-3 min-w-0">
                        <p className="font-medium text-slate-900 truncate max-w-[220px]">
                          {tx.title}
                        </p>
                        {compact ? (
                          <p className="text-xs text-slate-500 truncate max-w-[220px]">
                            {tx.category} ·{' '}
                            <span className={isIncome ? 'text-emerald-700' : 'text-slate-500'}>
                              {isIncome ? 'Income' : 'Expense'}
                            </span>
                          </p>
                        ) : (
                          tx.notes && (
                            <p className="text-xs text-slate-500 truncate max-w-xs">{tx.notes}</p>
                          )
                        )}
                      </td>
                      {!compact && (
                        <td className="py-3 px-3 text-xs text-slate-600 whitespace-nowrap">
                          <span>{tx.category}</span>
                          <span aria-hidden="true" className="mx-1.5 text-slate-300">
                            ·
                          </span>
                          <span className={isIncome ? 'text-emerald-700' : 'text-slate-500'}>
                            {isIncome ? 'Income' : 'Expense'}
                          </span>
                        </td>
                      )}
                      <td
                        className={`py-3 px-3 text-right font-mono tabular-nums font-medium whitespace-nowrap ${
                          isIncome ? 'text-emerald-700' : 'text-slate-900'
                        }`}
                      >
                        {isIncome ? '+' : '−'}
                        {formatCurrency(tx.amount, currency)}
                      </td>
                      <td className="py-3 pl-3 text-right whitespace-nowrap">
                        {confirming ? (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              disabled={deletingId === tx.id}
                              onClick={() => handleConfirmDelete(tx.id)}
                              className="px-2.5 py-1 text-xs font-medium text-white bg-red-600 rounded-md hover:bg-red-700 transition-colors cursor-pointer"
                            >
                              Confirm delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onEdit(tx)}
                              aria-label={`Edit "${tx.title}"`}
                              className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(tx.id)}
                              aria-label={`Delete "${tx.title}"`}
                              className="p-2 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Card Rows */}
          <div className="md:hidden divide-y divide-slate-100">
            {filtered.map((tx) => {
              const isIncome = tx.type === 'income';
              const confirming = confirmDeleteId === tx.id;
              return (
                <div key={tx.id} className="py-3.5 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">{tx.title}</p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {tx.category} · <span className="font-mono">{tx.date}</span>
                      </p>
                    </div>
                    <p
                      className={`text-sm font-mono tabular-nums font-semibold whitespace-nowrap ${
                        isIncome ? 'text-emerald-700' : 'text-slate-900'
                      }`}
                    >
                      {isIncome ? '+' : '−'}
                      {formatCurrency(tx.amount, currency)}
                    </p>
                  </div>

                  {tx.notes && <p className="text-xs text-slate-500">{tx.notes}</p>}

                  <div className="flex items-center justify-end gap-2 pt-1">
                    {confirming ? (
                      <>
                        <button
                          type="button"
                          disabled={deletingId === tx.id}
                          onClick={() => handleConfirmDelete(tx.id)}
                          className="px-3 py-1.5 text-xs font-medium text-white bg-red-600 rounded-md cursor-pointer"
                        >
                          Confirm delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-3 py-1.5 text-xs font-medium text-slate-600 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => onEdit(tx)}
                          aria-label={`Edit "${tx.title}"`}
                          className="px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-50 cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(tx.id)}
                          aria-label={`Delete "${tx.title}"`}
                          className="px-3 py-1.5 text-xs font-medium text-red-600 border border-red-200 rounded-md hover:bg-red-50 cursor-pointer"
                        >
                          Delete
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
};
