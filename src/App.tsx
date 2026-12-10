import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, sendEmailVerification, signOut, User } from 'firebase/auth';
import { Plus } from 'lucide-react';
import { auth } from './firebase/firebaseConfig';
import {
  createBudget,
  createTransaction,
  deleteBudget,
  deleteTransaction,
  ensureUserProfile,
  subscribeBudgets,
  subscribeTransactions,
  updateBudget,
  updateTransaction,
  updateUserProfileSettings,
} from './services/financeService';
import {
  BudgetInput,
  BudgetRecord,
  CurrencyCode,
  TransactionInput,
  TransactionRecord,
  UserProfile,
} from './types/finance';
import {
  buildCategoryBreakdown,
  buildMonthlyCashflow,
  calculateDashboardTotals,
} from './utils/financeCalculations';
import { PREVIEW_BUDGETS, PREVIEW_PROFILE, PREVIEW_TRANSACTIONS } from './data/demoData';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthView } from './components/AuthView';
import { Sidebar, WorkspaceTab } from './components/Sidebar';
import { KpiSummaryGrid } from './components/KpiSummaryGrid';
import { CashflowChart } from './components/CashflowChart';
import { TransactionsView } from './components/TransactionsView';
import { BudgetsView } from './components/BudgetsView';
import { AccountView } from './components/AccountView';
import { TransactionModal } from './components/TransactionModal';

function hasAutostartFlag(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  return params.get('autostart') === '1';
}

function FinanceWorkspace() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [verificationTick, setVerificationTick] = useState(0);
  const [isPreview, setIsPreview] = useState<boolean>(() => hasAutostartFlag());

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [budgets, setBudgets] = useState<BudgetRecord[]>([]);
  const [dataLoading, setDataLoading] = useState(false);
  const [fatalError, setFatalError] = useState<Error | null>(null);

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('overview');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState<TransactionRecord | null>(null);

  if (fatalError) {
    throw fatalError;
  }

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (user) {
        setIsPreview(false);
      }
    });
    return unsubscribe;
  }, []);

  // Load Firestore data only when authenticated and email-verified
  useEffect(() => {
    if (!authReady) return;

    if (isPreview) {
      setProfile(PREVIEW_PROFILE);
      setTransactions(PREVIEW_TRANSACTIONS);
      setBudgets(PREVIEW_BUDGETS);
      setDataLoading(false);
      return;
    }

    if (!firebaseUser || !firebaseUser.emailVerified) {
      setProfile(null);
      setTransactions([]);
      setBudgets([]);
      setDataLoading(false);
      return;
    }

    let cancelled = false;
    let unsubTx: (() => void) | undefined;
    let unsubBudgets: (() => void) | undefined;

    setDataLoading(true);

    ensureUserProfile(firebaseUser)
      .then((loadedProfile) => {
        if (cancelled) return;
        setProfile(loadedProfile);

        unsubTx = subscribeTransactions(
          firebaseUser.uid,
          (items) => {
            setTransactions(items);
            setDataLoading(false);
          },
          (err) => setFatalError(err)
        );

        unsubBudgets = subscribeBudgets(
          firebaseUser.uid,
          (items) => {
            setBudgets(items);
          },
          (err) => setFatalError(err)
        );
      })
      .catch((err) => {
        if (!cancelled) {
          setFatalError(err instanceof Error ? err : new Error(String(err)));
        }
      });

    return () => {
      cancelled = true;
      unsubTx?.();
      unsubBudgets?.();
    };
  }, [authReady, firebaseUser, firebaseUser?.emailVerified, verificationTick, isPreview]);

  const totals = useMemo(() => calculateDashboardTotals(transactions), [transactions]);
  const cashflow = useMemo(() => buildMonthlyCashflow(transactions, 6), [transactions]);
  const categoryBreakdown = useMemo(
    () => buildCategoryBreakdown(transactions, 'expense'),
    [transactions]
  );

  const handleSaveTransaction = async (input: TransactionInput, existingId?: string) => {
    if (isPreview) {
      if (existingId) {
        setTransactions((prev) =>
          prev.map((tx) => (tx.id === existingId ? { ...tx, ...input } : tx))
        );
      } else {
        const newTx: TransactionRecord = {
          id: `demo-tx-${Date.now()}`,
          userId: 'preview-user',
          ...input,
        };
        setTransactions((prev) => [newTx, ...prev]);
      }
      return;
    }

    if (!firebaseUser) return;
    if (existingId) {
      await updateTransaction(firebaseUser.uid, existingId, input);
    } else {
      await createTransaction(firebaseUser.uid, input);
    }
  };

  const handleDeleteTransaction = async (transactionId: string) => {
    if (isPreview) {
      setTransactions((prev) => prev.filter((tx) => tx.id !== transactionId));
      return;
    }
    if (!firebaseUser) return;
    await deleteTransaction(firebaseUser.uid, transactionId);
  };

  const handleCreateBudget = async (input: BudgetInput) => {
    if (isPreview) {
      const newBudget: BudgetRecord = {
        id: `demo-b-${Date.now()}`,
        userId: 'preview-user',
        ...input,
      };
      setBudgets((prev) => [newBudget, ...prev]);
      return;
    }
    if (!firebaseUser) return;
    await createBudget(firebaseUser.uid, input);
  };

  const handleUpdateBudget = async (budgetId: string, limitValue: number) => {
    if (isPreview) {
      setBudgets((prev) =>
        prev.map((b) => (b.id === budgetId ? { ...b, limit: limitValue } : b))
      );
      return;
    }
    if (!firebaseUser) return;
    await updateBudget(firebaseUser.uid, budgetId, limitValue);
  };

  const handleDeleteBudget = async (budgetId: string) => {
    if (isPreview) {
      setBudgets((prev) => prev.filter((b) => b.id !== budgetId));
      return;
    }
    if (!firebaseUser) return;
    await deleteBudget(firebaseUser.uid, budgetId);
  };

  const handleSaveProfileSettings = async (updates: {
    displayName: string;
    currency: CurrencyCode;
    monthlySavingsGoal: number;
  }) => {
    if (isPreview) {
      setProfile((prev) => (prev ? { ...prev, ...updates } : prev));
      return;
    }
    if (!firebaseUser) return;
    await updateUserProfileSettings(firebaseUser.uid, updates);
    setProfile((prev) => (prev ? { ...prev, ...updates } : prev));
  };

  const handleSignOut = async () => {
    if (isPreview) {
      setIsPreview(false);
      setActiveTab('overview');
      return;
    }
    await signOut(auth);
    setActiveTab('overview');
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-sm text-slate-500">Initializing session...</div>
      </div>
    );
  }

  if (!isPreview && (!firebaseUser || !firebaseUser.emailVerified)) {
    return (
      <AuthView
        onEnterPreview={() => setIsPreview(true)}
        verificationNotice={
          firebaseUser && !firebaseUser.emailVerified
            ? {
                email: firebaseUser.email ?? 'your email',
                onResend: async () => {
                  await sendEmailVerification(firebaseUser);
                },
                onRefresh: async () => {
                  await firebaseUser.reload();
                  await firebaseUser.getIdToken(true);
                  setFirebaseUser(auth.currentUser);
                  setVerificationTick((tick) => tick + 1);
                },
                onSignOut: async () => {
                  await signOut(auth);
                },
              }
            : null
        }
      />
    );
  }

  const activeProfile = profile ?? PREVIEW_PROFILE;
  const currency = activeProfile.currency;

  const tabTitles: Record<WorkspaceTab, { title: string; subtitle: string }> = {
    overview: {
      title: 'Financial Overview',
      subtitle: isPreview
        ? 'Interactive sample ledger — sign in with Firebase to persist your private data'
        : 'Live balances, cashflow trends, and budget progress',
    },
    transactions: {
      title: 'Transactions',
      subtitle: 'Add, search, edit, and delete income or expense records',
    },
    budgets: {
      title: 'Monthly Budgets',
      subtitle: 'Track category spending limits against actual expenses',
    },
    account: {
      title: 'Account Settings',
      subtitle: 'Currency display preferences and savings target',
    },
  };

  return (
    <div className="min-h-screen bg-slate-50 flex">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        userName={activeProfile.displayName}
        userEmail={activeProfile.email}
        isPreview={isPreview}
        onSignOut={handleSignOut}
      />

      <div className="flex-1 min-w-0 flex flex-col pb-20 lg:pb-0">
        <header className="bg-white border-b border-slate-200 px-4 sm:px-6 py-4 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-semibold text-slate-900 truncate">
              {tabTitles[activeTab].title}
            </h1>
            <p className="hidden sm:block text-xs text-slate-500 truncate mt-0.5">
              {tabTitles[activeTab].subtitle}
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setEditingTransaction(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>Add Transaction</span>
          </button>
        </header>

        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
          {activeTab === 'overview' && (
            <>
              <KpiSummaryGrid totals={totals} currency={currency} loading={dataLoading} />
              <CashflowChart
                cashflow={cashflow}
                categoryBreakdown={categoryBreakdown}
                currency={currency}
              />
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                <div className="xl:col-span-7">
                  <TransactionsView
                    transactions={transactions}
                    currency={currency}
                    loading={dataLoading}
                    compact
                    onAddNew={() => {
                      setEditingTransaction(null);
                      setModalOpen(true);
                    }}
                    onEdit={(tx) => {
                      setEditingTransaction(tx);
                      setModalOpen(true);
                    }}
                    onDelete={handleDeleteTransaction}
                    onViewAll={() => setActiveTab('transactions')}
                  />
                </div>
                <div className="xl:col-span-5">
                  <BudgetsView
                    budgets={budgets}
                    transactions={transactions}
                    currency={currency}
                    loading={dataLoading}
                    compact
                    onCreateBudget={handleCreateBudget}
                    onUpdateBudget={handleUpdateBudget}
                    onDeleteBudget={handleDeleteBudget}
                    onViewAll={() => setActiveTab('budgets')}
                  />
                </div>
              </div>
            </>
          )}

          {activeTab === 'transactions' && (
            <TransactionsView
              transactions={transactions}
              currency={currency}
              loading={dataLoading}
              onAddNew={() => {
                setEditingTransaction(null);
                setModalOpen(true);
              }}
              onEdit={(tx) => {
                setEditingTransaction(tx);
                setModalOpen(true);
              }}
              onDelete={handleDeleteTransaction}
            />
          )}

          {activeTab === 'budgets' && (
            <BudgetsView
              budgets={budgets}
              transactions={transactions}
              currency={currency}
              loading={dataLoading}
              onCreateBudget={handleCreateBudget}
              onUpdateBudget={handleUpdateBudget}
              onDeleteBudget={handleDeleteBudget}
            />
          )}

          {activeTab === 'account' && (
            <AccountView
              profile={activeProfile}
              isPreview={isPreview}
              onSaveSettings={handleSaveProfileSettings}
              onSignOut={handleSignOut}
            />
          )}
        </main>
      </div>

      <TransactionModal
        open={modalOpen}
        initialTransaction={editingTransaction}
        onClose={() => {
          setModalOpen(false);
          setEditingTransaction(null);
        }}
        onSave={handleSaveTransaction}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <FinanceWorkspace />
    </ErrorBoundary>
  );
}
