import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import { Plus } from 'lucide-react';
import { auth } from './firebase/firebaseConfig';
import {
  checkUserIsAdmin,
  createBudget,
  createTransaction,
  deleteBudget,
  deleteTransaction,
  ensureUserProfile,
  fetchBrandingLogo,
  performAdminUserAction,
  saveBrandingLogo,
  subscribeAdminActivityLogs,
  subscribeAllUsers,
  subscribeBudgets,
  subscribeLoginActivity,
  subscribeTransactions,
  subscribeUserProfile,
  updateBudget,
  updateTransaction,
  updateUserProfileSettings,
} from './services/financeService';
import {
  AdminActionType,
  AdminActivityLogRecord,
  AppPage,
  BudgetInput,
  BudgetRecord,
  CurrencyCode,
  LoginActivityRecord,
  TransactionInput,
  TransactionRecord,
  UserProfile,
} from './types/finance';
import {
  buildCategoryBreakdown,
  buildMonthlyCashflow,
  calculateDashboardTotals,
} from './utils/financeCalculations';
import { getNextStatusForAction, isAccountApproved } from './utils/adminCalculations';
import {
  PREVIEW_ADMIN_LOGS,
  PREVIEW_ADMIN_PROFILE,
  PREVIEW_BUDGETS,
  PREVIEW_LOGIN_ACTIVITY,
  PREVIEW_MANAGED_USERS,
  PREVIEW_PROFILE,
  PREVIEW_TRANSACTIONS,
} from './data/demoData';
import { ErrorBoundary } from './components/ErrorBoundary';
import { TopNav } from './components/TopNav';
import { HomeView } from './components/HomeView';
import { AboutView } from './components/AboutView';
import { AuthView } from './components/AuthView';
import { AdminLoginView } from './components/AdminLoginView';
import { AdminDashboardView } from './components/AdminDashboardView';
import { Sidebar, WorkspaceTab } from './components/Sidebar';
import { KpiSummaryGrid } from './components/KpiSummaryGrid';
import { CashflowChart } from './components/CashflowChart';
import { TransactionsView } from './components/TransactionsView';
import { BudgetsView } from './components/BudgetsView';
import { AccountView } from './components/AccountView';
import { TransactionModal } from './components/TransactionModal';

const LOCAL_LOGO_KEY = 'meridian_college_logo';

function hasAutostartFlag(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  return params.get('autostart') === '1';
}

function parsePageFromHash(): AppPage | null {
  if (typeof window === 'undefined') return null;
  const hash = window.location.hash.replace(/^#\/?/, '').trim().toLowerCase();
  switch (hash) {
    case 'home':
      return 'home';
    case 'dashboard':
      return 'dashboard';
    case 'about':
    case 'about-us':
      return 'about';
    case 'admin-login':
      return 'admin-login';
    case 'login':
    case 'user-login':
      return 'login';
    case 'register':
      return 'register';
    case 'admin':
    case 'admin-dashboard':
      return 'admin-dashboard';
    default:
      return null;
  }
}

function pageToHash(page: AppPage): string {
  switch (page) {
    case 'admin-dashboard':
      return '#admin';
    default:
      return `#${page}`;
  }
}

function formatReadableFirestoreError(error: Error): string {
  const raw = error.message || 'Missing or insufficient permissions.';
  try {
    const parsed = JSON.parse(raw) as { error?: string; operationType?: string; path?: string };
    if (parsed && parsed.error) {
      return `Database ${parsed.operationType ?? 'operation'} blocked (${parsed.path ?? 'unknown path'}): ${parsed.error}`;
    }
  } catch {
    // Keep original message
  }
  return raw;
}

function FinanceWorkspace() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState(false);

  const [isPreviewUser, setIsPreviewUser] = useState<boolean>(() => hasAutostartFlag());
  const [isPreviewAdmin, setIsPreviewAdmin] = useState(false);

  const [currentPage, setCurrentPage] = useState<AppPage>(() => {
    if (hasAutostartFlag()) return 'dashboard';
    return parsePageFromHash() ?? 'home';
  });

  // User Ledger State
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [budgets, setBudgets] = useState<BudgetRecord[]>([]);
  const [dataLoading, setDataLoading] = useState(false);

  // Admin Governance State
  const [managedUsers, setManagedUsers] = useState<UserProfile[]>([]);
  const [loginActivity, setLoginActivity] = useState<LoginActivityRecord[]>([]);
  const [adminLogs, setAdminLogs] = useState<AdminActivityLogRecord[]>([]);
  const [adminLoading, setAdminLoading] = useState(false);
  const [adminPermissionError, setAdminPermissionError] = useState<string | null>(null);
  const [adminSyncNonce, setAdminSyncNonce] = useState(0);

  // Shared UI & Branding State
  const [collegeLogoUrl, setCollegeLogoUrl] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      return window.localStorage.getItem(LOCAL_LOGO_KEY);
    } catch {
      return null;
    }
  });
  const [fatalError, setFatalError] = useState<Error | null>(null);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('overview');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState<TransactionRecord | null>(null);

  if (fatalError) {
    throw fatalError;
  }

  const navigate = useCallback((page: AppPage) => {
    setCurrentPage(page);
    if (typeof window !== 'undefined') {
      const targetHash = pageToHash(page);
      if (window.location.hash !== targetHash) {
        window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}${targetHash}`);
      }
    }
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      const parsed = parsePageFromHash();
      if (parsed) {
        setCurrentPage(parsed);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    void fetchBrandingLogo().then((url) => {
      if (url) {
        setCollegeLogoUrl(url);
      }
    });
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (user) {
        setIsPreviewUser(false);
        setIsPreviewAdmin(false);
      } else {
        setIsAdminAuthenticated(false);
        setProfile(null);
        setProfileLoaded(false);
      }
    });
    return unsubscribe;
  }, []);

  // Load user profile & verify admin role whenever Firebase Auth state changes
  useEffect(() => {
    if (!authReady) return;

    if (isPreviewUser) {
      setProfile(PREVIEW_PROFILE);
      setProfileLoaded(true);
      setTransactions(PREVIEW_TRANSACTIONS);
      setBudgets(PREVIEW_BUDGETS);
      setDataLoading(false);
      return;
    }

    if (isPreviewAdmin) {
      setManagedUsers(PREVIEW_MANAGED_USERS);
      setLoginActivity(PREVIEW_LOGIN_ACTIVITY);
      setAdminLogs(PREVIEW_ADMIN_LOGS);
      setAdminLoading(false);
      return;
    }

    if (!firebaseUser) {
      setProfile(null);
      setProfileLoaded(false);
      setTransactions([]);
      setBudgets([]);
      setManagedUsers([]);
      setLoginActivity([]);
      setAdminLogs([]);
      setDataLoading(false);
      setAdminLoading(false);
      return;
    }

    let cancelled = false;
    let unsubProfile: (() => void) | undefined;

    setDataLoading(true);

    Promise.all([ensureUserProfile(firebaseUser), checkUserIsAdmin(firebaseUser)])
      .then(([initialProfile, isAdmin]) => {
        if (cancelled) return;
        setProfile(initialProfile);
        setProfileLoaded(true);
        setIsAdminAuthenticated(isAdmin);

        unsubProfile = subscribeUserProfile(
          firebaseUser.uid,
          (liveProfile) => {
            if (!cancelled && liveProfile) {
              setProfile(liveProfile);
              if (liveProfile.role === 'admin' && liveProfile.status === 'approved') {
                setIsAdminAuthenticated(true);
              }
            }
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
      unsubProfile?.();
    };
  }, [authReady, firebaseUser, isPreviewUser, isPreviewAdmin]);

  // Redirect newly authenticated approved users or admins from login/register pages
  useEffect(() => {
    if (!firebaseUser || !profileLoaded || !profile) return;
    if (isAdminAuthenticated && currentPage === 'admin-login') {
      navigate('admin-dashboard');
    } else if (
      isAccountApproved(profile) &&
      (currentPage === 'login' || currentPage === 'register')
    ) {
      navigate('dashboard');
    }
  }, [firebaseUser, profileLoaded, profile, isAdminAuthenticated, currentPage, navigate]);

  // Subscribe to financial transactions & budgets ONLY for approved users
  useEffect(() => {
    if (isPreviewUser || !firebaseUser || !profile || !isAccountApproved(profile)) {
      if (!isPreviewUser) {
        setTransactions([]);
        setBudgets([]);
        setDataLoading(false);
      }
      return;
    }

    setDataLoading(true);
    const unsubTx = subscribeTransactions(
      firebaseUser.uid,
      (items) => {
        setTransactions(items);
        setDataLoading(false);
      },
      (err) => setFatalError(err)
    );

    const unsubBudgets = subscribeBudgets(
      firebaseUser.uid,
      (items) => {
        setBudgets(items);
      },
      (err) => setFatalError(err)
    );

    return () => {
      unsubTx();
      unsubBudgets();
    };
  }, [firebaseUser, profile, isPreviewUser]);

  // Subscribe to admin collections ONLY on admin-dashboard when authenticated as verified administrator
  useEffect(() => {
    if (
      isPreviewAdmin ||
      !firebaseUser ||
      !isAdminAuthenticated ||
      currentPage !== 'admin-dashboard'
    ) {
      return;
    }

    setAdminLoading(true);
    setAdminPermissionError(null);

    const handleAdminListenerError = (err: Error) => {
      setAdminPermissionError(formatReadableFirestoreError(err));
      setAdminLoading(false);
    };

    const unsubUsers = subscribeAllUsers(
      (items) => {
        setManagedUsers(items);
        setAdminPermissionError(null);
        setAdminLoading(false);
      },
      handleAdminListenerError
    );

    const unsubLogins = subscribeLoginActivity(
      (items) => setLoginActivity(items),
      handleAdminListenerError
    );

    const unsubAudit = subscribeAdminActivityLogs(
      (items) => setAdminLogs(items),
      handleAdminListenerError
    );

    return () => {
      unsubUsers();
      unsubLogins();
      unsubAudit();
    };
  }, [firebaseUser, isAdminAuthenticated, isPreviewAdmin, currentPage, adminSyncNonce]);

  const totals = useMemo(() => calculateDashboardTotals(transactions), [transactions]);
  const cashflow = useMemo(() => buildMonthlyCashflow(transactions, 6), [transactions]);
  const categoryBreakdown = useMemo(
    () => buildCategoryBreakdown(transactions, 'expense'),
    [transactions]
  );

  const handleSaveTransaction = async (input: TransactionInput, existingId?: string) => {
    if (isPreviewUser) {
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
    if (isPreviewUser) {
      setTransactions((prev) => prev.filter((tx) => tx.id !== transactionId));
      return;
    }
    if (!firebaseUser) return;
    await deleteTransaction(firebaseUser.uid, transactionId);
  };

  const handleCreateBudget = async (input: BudgetInput) => {
    if (isPreviewUser) {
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
    if (isPreviewUser) {
      setBudgets((prev) =>
        prev.map((b) => (b.id === budgetId ? { ...b, limit: limitValue } : b))
      );
      return;
    }
    if (!firebaseUser) return;
    await updateBudget(firebaseUser.uid, budgetId, limitValue);
  };

  const handleDeleteBudget = async (budgetId: string) => {
    if (isPreviewUser) {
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
    if (isPreviewUser) {
      setProfile((prev) => (prev ? { ...prev, ...updates } : prev));
      return;
    }
    if (!firebaseUser) return;
    await updateUserProfileSettings(firebaseUser.uid, updates);
    setProfile((prev) => (prev ? { ...prev, ...updates } : prev));
  };

  const handleAdminAction = async (
    targetUser: UserProfile,
    action: AdminActionType,
    reason: string
  ) => {
    const nextStatus = getNextStatusForAction(action);

    if (isPreviewAdmin) {
      const nowIso = new Date().toISOString();
      setManagedUsers((prev) =>
        prev.map((u) =>
          u.uid === targetUser.uid
            ? {
                ...u,
                status: nextStatus,
                statusUpdatedAt: nowIso,
                statusUpdatedBy: PREVIEW_ADMIN_PROFILE.uid,
                statusReason: reason,
              }
            : u
        )
      );
      setAdminLogs((prev) => [
        {
          id: `audit-${Date.now()}`,
          adminId: PREVIEW_ADMIN_PROFILE.uid,
          adminEmail: PREVIEW_ADMIN_PROFILE.email,
          targetUserId: targetUser.uid,
          targetUserEmail: targetUser.email,
          targetUserName: targetUser.displayName,
          action,
          previousStatus: targetUser.status,
          newStatus: nextStatus,
          reason,
          createdAt: nowIso,
        },
        ...prev,
      ]);
      return;
    }

    if (!firebaseUser || !isAdminAuthenticated) {
      throw new Error('Administrator authorization required.');
    }

    await performAdminUserAction({
      adminUid: firebaseUser.uid,
      adminEmail: firebaseUser.email || profile?.email || '',
      targetUser,
      action,
      reason,
    });
  };

  const handleSaveCollegeLogo = async (dataUrl: string) => {
    if (firebaseUser && isAdminAuthenticated) {
      await saveBrandingLogo(firebaseUser.uid, dataUrl);
    }
    try {
      window.localStorage.setItem(LOCAL_LOGO_KEY, dataUrl);
    } catch {
      // Ignore quota errors on local cache
    }
    setCollegeLogoUrl(dataUrl);
  };

  const handleClearCollegeLogo = async () => {
    if (firebaseUser && isAdminAuthenticated) {
      await saveBrandingLogo(firebaseUser.uid, '');
    }
    try {
      window.localStorage.removeItem(LOCAL_LOGO_KEY);
    } catch {
      // Ignore storage errors
    }
    setCollegeLogoUrl(null);
  };

  const handleEnterUserPreview = () => {
    setIsPreviewAdmin(false);
    setIsPreviewUser(true);
    setActiveTab('overview');
    navigate('dashboard');
  };

  const handleEnterAdminPreview = () => {
    setIsPreviewUser(false);
    setIsPreviewAdmin(true);
    navigate('admin-dashboard');
  };

  const handleSignOut = async () => {
    if (isPreviewUser || isPreviewAdmin) {
      setIsPreviewUser(false);
      setIsPreviewAdmin(false);
      setActiveTab('overview');
      navigate('home');
      return;
    }
    const wasAdmin = isAdminAuthenticated;
    await signOut(auth);
    setIsAdminAuthenticated(false);
    setProfile(null);
    setProfileLoaded(false);
    setActiveTab('overview');
    navigate(wasAdmin ? 'admin-login' : 'home');
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-sm text-slate-500">Initializing session...</div>
      </div>
    );
  }

  const userApproved = isPreviewUser || (Boolean(firebaseUser) && isAccountApproved(profile));
  const adminAuthorized = isPreviewAdmin || (Boolean(firebaseUser) && isAdminAuthenticated);

  // Authenticated User Dashboard View (Approved users or Demo Preview)
  if (currentPage === 'dashboard' && userApproved) {
    const activeProfile = profile ?? PREVIEW_PROFILE;
    const currency = activeProfile.currency;

    const tabTitles: Record<WorkspaceTab, { title: string; subtitle: string }> = {
      overview: {
        title: 'Financial Overview',
        subtitle: isPreviewUser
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
          onNavigatePage={navigate}
          userName={activeProfile.displayName}
          userEmail={activeProfile.email}
          isPreview={isPreviewUser}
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
                isPreview={isPreviewUser}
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

  // Site Layout with Persistent Top Navigation (Home, About Us, Login, Register, Admin Login, Admin Dashboard, Status Gate)
  const pendingOrBlockedGate =
    firebaseUser && profile && !isAccountApproved(profile) && !isAdminAuthenticated
      ? {
          profile,
          onRefreshStatus: async () => {
            const refreshed = await ensureUserProfile(firebaseUser);
            setProfile(refreshed);
            if (isAccountApproved(refreshed)) {
              navigate('dashboard');
            }
          },
          onSignOut: handleSignOut,
        }
      : null;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <TopNav
        currentPage={currentPage}
        onNavigate={navigate}
        isAuthenticatedUser={Boolean(firebaseUser) && !isAdminAuthenticated}
        isAuthenticatedAdmin={Boolean(firebaseUser) && isAdminAuthenticated}
        isPreviewUser={isPreviewUser}
        isPreviewAdmin={isPreviewAdmin}
        userLabel={profile?.displayName || firebaseUser?.email || undefined}
        onSignOut={handleSignOut}
      />

      {currentPage === 'home' && (
        <HomeView
          onNavigate={navigate}
          onEnterUserPreview={handleEnterUserPreview}
          onEnterAdminPreview={handleEnterAdminPreview}
          isApprovedUser={userApproved}
          isAdmin={adminAuthorized}
        />
      )}

      {currentPage === 'about' && (
        <AboutView
          collegeLogoUrl={collegeLogoUrl}
          canManageLogo={adminAuthorized || isPreviewUser}
          onSaveCollegeLogo={handleSaveCollegeLogo}
          onClearCollegeLogo={handleClearCollegeLogo}
        />
      )}

      {currentPage === 'admin-login' && (
        <AdminLoginView
          onNavigate={navigate}
          onAdminAuthenticated={() => {
            setIsAdminAuthenticated(true);
            navigate('admin-dashboard');
          }}
          onEnterAdminPreview={handleEnterAdminPreview}
        />
      )}

      {currentPage === 'admin-dashboard' &&
        (adminAuthorized ? (
          <AdminDashboardView
            adminProfile={isPreviewAdmin ? PREVIEW_ADMIN_PROFILE : profile ?? PREVIEW_ADMIN_PROFILE}
            users={managedUsers}
            loginActivity={loginActivity}
            adminLogs={adminLogs}
            loading={adminLoading}
            isPreviewAdmin={isPreviewAdmin}
            permissionError={isPreviewAdmin ? null : adminPermissionError}
            onRetrySync={() => setAdminSyncNonce((n) => n + 1)}
            onEnterPreviewAdmin={handleEnterAdminPreview}
            onPerformUserAction={handleAdminAction}
            onAdminLogout={handleSignOut}
          />
        ) : (
          <AdminLoginView
            onNavigate={navigate}
            onAdminAuthenticated={() => {
              setIsAdminAuthenticated(true);
              navigate('admin-dashboard');
            }}
            onEnterAdminPreview={handleEnterAdminPreview}
          />
        ))}

      {(currentPage === 'login' ||
        currentPage === 'register' ||
        (currentPage === 'dashboard' && !userApproved)) && (
        <AuthView
          initialMode={currentPage === 'register' ? 'register' : 'login'}
          onModeChange={(nextMode) => navigate(nextMode)}
          onNavigate={navigate}
          onEnterPreview={handleEnterUserPreview}
          accountStatusGate={pendingOrBlockedGate}
        />
      )}

      <footer className="bg-white border-t border-slate-200 py-5 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <span>Meridian Expense Tracker · AMC Engineering College, Bengaluru</span>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => navigate('home')}
              className="hover:text-slate-900 transition-colors cursor-pointer"
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => navigate('about')}
              className="hover:text-slate-900 transition-colors cursor-pointer"
            >
              About Us
            </button>
            <button
              type="button"
              onClick={() => navigate('admin-login')}
              className="hover:text-slate-900 transition-colors cursor-pointer"
            >
              Admin Portal
            </button>
          </div>
        </div>
      </footer>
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
