import React, { useMemo, useState } from 'react';
import {
  Activity,
  Ban,
  Check,
  CheckCircle2,
  Clock,
  Code2,
  Copy,
  ExternalLink,
  Eye,
  FileText,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import firestoreRulesText from '../../firestore.rules?raw';
import {
  AccountStatus,
  AdminActionType,
  AdminActivityLogRecord,
  LoginActivityRecord,
  LoginPortal,
  LoginResult,
  UserProfile,
} from '../types/finance';
import {
  buildLoginTrend,
  buildStatusDistribution,
  computeAdminStats,
  filterLoginActivity,
  filterManagedUsers,
  formatTimestampLabel,
  getAllowedAdminActions,
} from '../utils/adminCalculations';

interface AdminDashboardViewProps {
  adminProfile: UserProfile;
  users: UserProfile[];
  loginActivity: LoginActivityRecord[];
  adminLogs: AdminActivityLogRecord[];
  loading: boolean;
  isPreviewAdmin: boolean;
  permissionError?: string | null;
  onRetrySync?: () => void;
  onEnterPreviewAdmin?: () => void;
  onPerformUserAction: (
    targetUser: UserProfile,
    action: AdminActionType,
    reason: string
  ) => Promise<void>;
  onAdminLogout: () => void;
}

type AdminTab = 'users' | 'logins' | 'audit';

function StatusLabel({ status }: { status: AccountStatus | 'unknown' }) {
  switch (status) {
    case 'approved':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          Approved
        </span>
      );
    case 'pending':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700">
          <Clock className="w-3.5 h-3.5 shrink-0" />
          Pending
        </span>
      );
    case 'rejected':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700">
          <XCircle className="w-3.5 h-3.5 shrink-0" />
          Rejected
        </span>
      );
    case 'suspended':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700">
          <Ban className="w-3.5 h-3.5 shrink-0" />
          Suspended
        </span>
      );
    default:
      return <span className="text-xs text-slate-500">Unknown</span>;
  }
}

export const AdminDashboardView: React.FC<AdminDashboardViewProps> = ({
  adminProfile,
  users,
  loginActivity,
  adminLogs,
  loading,
  isPreviewAdmin,
  permissionError,
  onRetrySync,
  onEnterPreviewAdmin,
  onPerformUserAction,
  onAdminLogout: _onAdminLogout,
}) => {
  const [activeTab, setActiveTab] = useState<AdminTab>('users');
  const [userSearch, setUserSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | AccountStatus>('all');
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
  const [actionReason, setActionReason] = useState('');
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const [loginSearch, setLoginSearch] = useState('');
  const [loginResultFilter, setLoginResultFilter] = useState<'all' | LoginResult>('all');
  const [loginPortalFilter, setLoginPortalFilter] = useState<'all' | LoginPortal>('all');
  const [copiedRules, setCopiedRules] = useState(false);
  const [showRulesText, setShowRulesText] = useState(false);
  const [clipboardBlocked, setClipboardBlocked] = useState(false);

  const handleCopyRules = async () => {
    setClipboardBlocked(false);
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(firestoreRulesText);
        setCopiedRules(true);
        window.setTimeout(() => setCopiedRules(false), 2500);
        return;
      }
    } catch {
      // Fallback to execCommand below for restricted iframes
    }

    try {
      const el = document.createElement('textarea');
      el.value = firestoreRulesText;
      el.setAttribute('readonly', '');
      el.style.position = 'fixed';
      el.style.opacity = '0';
      document.body.appendChild(el);
      el.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(el);
      if (ok) {
        setCopiedRules(true);
        window.setTimeout(() => setCopiedRules(false), 2500);
        return;
      }
    } catch {
      // Fall through to manual copy panel
    }

    setShowRulesText(true);
    setClipboardBlocked(true);
  };

  const stats = useMemo(() => computeAdminStats(users, loginActivity), [users, loginActivity]);
  const statusDistribution = useMemo(() => buildStatusDistribution(users), [users]);
  const loginTrend = useMemo(() => buildLoginTrend(loginActivity, 7), [loginActivity]);

  const filteredUsers = useMemo(
    () => filterManagedUsers(users, userSearch, statusFilter),
    [users, userSearch, statusFilter]
  );

  const filteredLogins = useMemo(
    () =>
      filterLoginActivity(loginActivity, {
        search: loginSearch,
        result: loginResultFilter,
        portal: loginPortalFilter,
      }),
    [loginActivity, loginSearch, loginResultFilter, loginPortalFilter]
  );

  const selectedUserCurrent = useMemo(
    () => (selectedUser ? users.find((u) => u.uid === selectedUser.uid) ?? selectedUser : null),
    [selectedUser, users]
  );

  const selectedUserLogins = useMemo(
    () =>
      selectedUserCurrent
        ? loginActivity.filter((l) => l.userId === selectedUserCurrent.uid).slice(0, 8)
        : [],
    [loginActivity, selectedUserCurrent]
  );

  const maxTrendVal = Math.max(
    1,
    ...loginTrend.flatMap((point) => [point.success, point.failed])
  );

  const handleAction = async (user: UserProfile, action: AdminActionType, reason: string) => {
    setActionError(null);
    setActionSuccess(null);
    setActionBusyId(user.uid);
    try {
      await onPerformUserAction(user, action, reason);
      const verb =
        action === 'approve'
          ? 'approved'
          : action === 'reject'
            ? 'rejected'
            : action === 'suspend'
              ? 'suspended'
              : 'reactivated';
      setActionSuccess(`Account for ${user.displayName} (${user.email}) has been ${verb}.`);
      setActionReason('');
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to complete admin action.');
    } finally {
      setActionBusyId(null);
    }
  };

  const kpiCards = [
    { label: 'Total Registered Users', value: stats.totalUsers, icon: Users, accent: 'text-slate-900' },
    { label: 'Approved Accounts', value: stats.approvedAccounts, icon: UserCheck, accent: 'text-emerald-700' },
    { label: 'Pending Accounts', value: stats.pendingAccounts, icon: Clock, accent: 'text-amber-700' },
    { label: 'Rejected Accounts', value: stats.rejectedAccounts, icon: XCircle, accent: 'text-red-700' },
    { label: 'Suspended Accounts', value: stats.suspendedAccounts, icon: Ban, accent: 'text-red-700' },
    {
      label: 'Total Successful Logins',
      value: stats.totalSuccessfulLogins,
      icon: Activity,
      accent: 'text-emerald-700',
    },
  ];

  return (
    <main className="flex-1 bg-slate-50">
      {/* Admin Subheader */}
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-medium text-emerald-700">
              <ShieldCheck className="w-4 h-4" />
              <span>
                {isPreviewAdmin
                  ? 'Admin Demo Workspace · Sample Governance Data'
                  : `Signed in as ${adminProfile.email}`}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Administrator Control Center
            </h1>
          </div>

          <p className="text-xs text-slate-500">
            Account validation, role-based access governance, and login audit trail
          </p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {permissionError && (
          <div
            role="alert"
            className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 space-y-3"
          >
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-semibold text-sm text-amber-950">
                  Firestore Security Rules Update Required for Admin Dashboard
                </p>
                <p className="text-amber-900 leading-relaxed">
                  {permissionError} — Your live Firebase project (<span className="font-mono">meridian-finance-7cc71</span>) still needs the updated <span className="font-mono">firestore.rules</span> file published so verified administrators can list <span className="font-mono">users</span>, <span className="font-mono">loginActivity</span>, and <span className="font-mono">adminActivityLogs</span>.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 pl-6">
              <button
                type="button"
                onClick={() => void handleCopyRules()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-slate-900 text-white font-medium hover:bg-slate-800 transition-colors cursor-pointer"
              >
                {copiedRules ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedRules ? 'Copied firestore.rules' : 'Copy Updated firestore.rules'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowRulesText((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white border border-amber-300 text-amber-950 font-medium hover:bg-amber-100/70 transition-colors cursor-pointer"
              >
                <Code2 className="w-3.5 h-3.5" />
                <span>{showRulesText ? 'Hide Rules Code' : 'View Rules Code'}</span>
              </button>
              <a
                href="https://console.firebase.google.com/project/meridian-finance-7cc71/firestore/rules"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white border border-amber-300 text-amber-950 font-medium hover:bg-amber-100/70 transition-colors"
              >
                <span>Open Firestore Rules in Firebase Console</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              {onRetrySync && (
                <button
                  type="button"
                  onClick={onRetrySync}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white border border-amber-300 text-amber-950 font-medium hover:bg-amber-100/70 transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Retry Live Sync</span>
                </button>
              )}
              {onEnterPreviewAdmin && (
                <button
                  type="button"
                  onClick={onEnterPreviewAdmin}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white border border-amber-300 text-amber-950 font-medium hover:bg-amber-100/70 transition-colors cursor-pointer"
                >
                  <span>Preview Admin Demo Data</span>
                </button>
              )}
            </div>
            {showRulesText && (
              <div className="pl-6 space-y-2 pt-1">
                {clipboardBlocked && (
                  <p className="text-[11px] font-medium text-amber-900">
                    Automatic clipboard copy was blocked in this browser frame. Click inside the box below, press Ctrl+A / Cmd+A then Ctrl+C / Cmd+C, and paste into Firebase Console → Firestore Database → Rules.
                  </p>
                )}
                <textarea
                  readOnly
                  aria-label="Updated firestore.rules code"
                  value={firestoreRulesText}
                  onFocus={(e) => e.currentTarget.select()}
                  rows={10}
                  className="w-full p-3 rounded-lg bg-slate-900 text-slate-100 font-mono text-[11px] leading-relaxed border border-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            )}
          </div>
        )}
        {actionError && (
          <div
            role="alert"
            className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700"
          >
            {actionError}
          </div>
        )}
        {actionSuccess && (
          <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{actionSuccess}</span>
          </div>
        )}

        {/* 6 Admin KPI Cards */}
        <section
          aria-label="Administrator dashboard statistics"
          className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4"
        >
          {kpiCards.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.label}
                className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-500 leading-snug">
                    {card.label}
                  </span>
                  <Icon className={`w-4 h-4 shrink-0 ${card.accent}`} />
                </div>
                {loading ? (
                  <div className="h-8 w-14 bg-slate-100 rounded animate-pulse" />
                ) : (
                  <p className={`text-2xl font-bold font-mono tabular-nums ${card.accent}`}>
                    {card.value}
                  </p>
                )}
              </div>
            );
          })}
        </section>

        {/* Interactive Analytics Charts */}
        <section className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <div className="xl:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex flex-wrap items-start justify-between gap-4 mb-5">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Login Activity Trend</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Daily successful versus failed authentication events
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600 inline-block" />
                  Success
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-red-600 inline-block" />
                  Failed
                </span>
              </div>
            </div>

            {loginTrend.length === 0 ? (
              <div className="h-44 flex items-center justify-center border border-dashed border-slate-200 rounded-lg text-sm text-slate-500">
                No login activity recorded yet.
              </div>
            ) : (
              <>
                <div className="h-44 flex items-end gap-4 pt-4 pb-2 border-b border-slate-200">
                  {loginTrend.map((point) => {
                    const sHeight =
                      point.success > 0
                        ? Math.max(8, Math.round((point.success / maxTrendVal) * 100))
                        : 0;
                    const fHeight =
                      point.failed > 0
                        ? Math.max(8, Math.round((point.failed / maxTrendVal) * 100))
                        : 0;

                    return (
                      <div
                        key={point.date}
                        className="flex-1 h-full flex flex-col justify-end items-center gap-1"
                        title={`${point.label}: ${point.success} success, ${point.failed} failed`}
                      >
                        <div className="w-full h-full flex items-end justify-center gap-1.5">
                          <div
                            className="w-3 sm:w-4 bg-emerald-600 rounded-t"
                            style={{ height: `${sHeight}%` }}
                          />
                          <div
                            className="w-3 sm:w-4 bg-red-600 rounded-t"
                            style={{ height: `${fHeight}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="flex items-center gap-4 pt-2.5">
                  {loginTrend.map((point) => (
                    <div key={point.date} className="flex-1 text-center">
                      <span className="text-[11px] font-mono text-slate-500 whitespace-nowrap">
                        {point.label}
                      </span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>

          <div className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-6">
            <div className="mb-5">
              <h2 className="text-base font-semibold text-slate-900">Account Validation Mix</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Distribution across approval lifecycle statuses
              </p>
            </div>
            <div className="space-y-4">
              {statusDistribution.map((item) => {
                const barColor =
                  item.status === 'approved'
                    ? 'bg-emerald-600'
                    : item.status === 'pending'
                      ? 'bg-amber-500'
                      : 'bg-red-600';
                return (
                  <div key={item.status} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-800">{item.label}</span>
                      <span className="font-mono tabular-nums text-slate-600">
                        {item.count} ({item.sharePercent.toFixed(1)}%)
                      </span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${barColor}`}
                        style={{
                          width: `${item.count > 0 ? Math.max(4, item.sharePercent) : 0}%`,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Admin Navigation Tabs */}
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
            <div
              role="tablist"
              aria-label="Admin management sections"
              className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'users'}
                onClick={() => setActiveTab('users')}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  activeTab === 'users'
                    ? 'bg-white text-slate-900 shadow-xs border border-slate-200'
                    : 'text-slate-600 hover:text-slate-900 border border-transparent'
                }`}
              >
                User Management ({users.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'logins'}
                onClick={() => setActiveTab('logins')}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  activeTab === 'logins'
                    ? 'bg-white text-slate-900 shadow-xs border border-slate-200'
                    : 'text-slate-600 hover:text-slate-900 border border-transparent'
                }`}
              >
                Login Activity ({loginActivity.length})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'audit'}
                onClick={() => setActiveTab('audit')}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  activeTab === 'audit'
                    ? 'bg-white text-slate-900 shadow-xs border border-slate-200'
                    : 'text-slate-600 hover:text-slate-900 border border-transparent'
                }`}
              >
                Admin Activity Logs ({adminLogs.length})
              </button>
            </div>
          </div>

          {/* Tab 1: User Management */}
          {activeTab === 'users' && (
            <div>
              <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 bg-slate-50/50">
                <div className="relative flex-1 min-w-[220px] max-w-sm">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Search users by name or email..."
                    aria-label="Search users by name or email"
                    className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {(['all', 'pending', 'approved', 'rejected', 'suspended'] as const).map(
                    (statusOption) => (
                      <button
                        key={statusOption}
                        type="button"
                        onClick={() => setStatusFilter(statusOption)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors capitalize whitespace-nowrap cursor-pointer ${
                          statusFilter === statusOption
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-600 border-slate-200 hover:text-slate-900'
                        }`}
                      >
                        {statusOption}
                      </button>
                    )
                  )}
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500 bg-slate-50">
                      <th className="py-3 px-6">User</th>
                      <th className="py-3 px-4">Role</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Last Status Update</th>
                      <th className="py-3 px-6 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredUsers.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-10 text-center text-sm text-slate-500">
                          No matching user accounts found.
                        </td>
                      </tr>
                    ) : (
                      filteredUsers.map((user) => {
                        const allowedActions =
                          user.role === 'admin' ? [] : getAllowedAdminActions(user.status);
                        const busy = actionBusyId === user.uid;

                        return (
                          <tr key={user.uid} className="hover:bg-slate-50/70 transition-colors">
                            <td className="py-3.5 px-6">
                              <p className="font-medium text-slate-900">{user.displayName}</p>
                              <p className="text-xs text-slate-500">{user.email}</p>
                            </td>
                            <td className="py-3.5 px-4 text-xs font-medium text-slate-700 capitalize">
                              {user.role}
                            </td>
                            <td className="py-3.5 px-4">
                              <StatusLabel status={user.status} />
                            </td>
                            <td className="py-3.5 px-4 text-xs font-mono tabular-nums text-slate-500">
                              {formatTimestampLabel(user.statusUpdatedAt)}
                            </td>
                            <td className="py-3.5 px-6">
                              <div className="flex items-center justify-end gap-2">
                                {allowedActions.includes('approve') && (
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() =>
                                      handleAction(
                                        user,
                                        'approve',
                                        'Approved by administrator review'
                                      )
                                    }
                                    className="px-2.5 py-1.5 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-md transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
                                  >
                                    Approve
                                  </button>
                                )}
                                {allowedActions.includes('reject') && (
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() =>
                                      handleAction(
                                        user,
                                        'reject',
                                        'Rejected by administrator review'
                                      )
                                    }
                                    className="px-2.5 py-1.5 text-xs font-medium text-red-700 bg-white border border-red-200 hover:bg-red-50 rounded-md transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
                                  >
                                    Reject
                                  </button>
                                )}
                                {allowedActions.includes('suspend') && (
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() =>
                                      handleAction(
                                        user,
                                        'suspend',
                                        'Suspended by administrator'
                                      )
                                    }
                                    className="px-2.5 py-1.5 text-xs font-medium text-red-700 bg-white border border-red-200 hover:bg-red-50 rounded-md transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
                                  >
                                    Suspend
                                  </button>
                                )}
                                {allowedActions.includes('reactivate') && (
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() =>
                                      handleAction(
                                        user,
                                        'reactivate',
                                        'Reactivated by administrator'
                                      )
                                    }
                                    className="px-2.5 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
                                  >
                                    Reactivate
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedUser(user);
                                    setActionReason('');
                                  }}
                                  aria-label={`View details for ${user.displayName}`}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  <span>Details</span>
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Tab 2: Login Activity */}
          {activeTab === 'logins' && (
            <div>
              <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 bg-slate-50/50">
                <div className="relative flex-1 min-w-[220px] max-w-sm">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={loginSearch}
                    onChange={(e) => setLoginSearch(e.target.value)}
                    placeholder="Search by user ID, name, email, or reason..."
                    aria-label="Search login history"
                    className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Filter by login result"
                    value={loginResultFilter}
                    onChange={(e) => setLoginResultFilter(e.target.value as 'all' | LoginResult)}
                    className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-700"
                  >
                    <option value="all">All results</option>
                    <option value="success">Success</option>
                    <option value="failed">Failed</option>
                  </select>

                  <select
                    aria-label="Filter by login portal"
                    value={loginPortalFilter}
                    onChange={(e) => setLoginPortalFilter(e.target.value as 'all' | LoginPortal)}
                    className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-700"
                  >
                    <option value="all">All portals</option>
                    <option value="user">User Portal</option>
                    <option value="admin">Admin Portal</option>
                  </select>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500 bg-slate-50">
                      <th className="py-3 px-4">User ID</th>
                      <th className="py-3 px-4">Username</th>
                      <th className="py-3 px-4">Email</th>
                      <th className="py-3 px-4">Login Date</th>
                      <th className="py-3 px-4">Login Time</th>
                      <th className="py-3 px-4">Login Result</th>
                      <th className="py-3 px-4">Account Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {filteredLogins.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-10 text-center text-sm text-slate-500">
                          No login history records match your filters.
                        </td>
                      </tr>
                    ) : (
                      filteredLogins.map((record) => (
                        <tr key={record.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-3 px-4 font-mono text-[11px] text-slate-600 max-w-[140px] truncate">
                            {record.userId}
                          </td>
                          <td className="py-3 px-4 font-medium text-slate-900">
                            {record.username}
                          </td>
                          <td className="py-3 px-4 text-slate-600">{record.email}</td>
                          <td className="py-3 px-4 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                            {record.loginDate}
                          </td>
                          <td className="py-3 px-4 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                            {record.loginTime}
                          </td>
                          <td className="py-3 px-4">
                            {record.loginResult === 'success' ? (
                              <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                Success ({record.portal})
                              </span>
                            ) : (
                              <div>
                                <span className="inline-flex items-center gap-1 text-red-700 font-medium">
                                  <XCircle className="w-3.5 h-3.5 shrink-0" />
                                  Failed ({record.portal})
                                </span>
                                {record.failureReason && (
                                  <p className="text-[11px] text-slate-500 mt-0.5 max-w-[220px] truncate">
                                    {record.failureReason}
                                  </p>
                                )}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <StatusLabel status={record.accountStatus} />
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Tab 3: Admin Activity Audit Logs */}
          {activeTab === 'audit' && (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500 bg-slate-50">
                    <th className="py-3 px-6">Timestamp</th>
                    <th className="py-3 px-4">Administrator</th>
                    <th className="py-3 px-4">Action</th>
                    <th className="py-3 px-4">Target User</th>
                    <th className="py-3 px-4">Status Transition</th>
                    <th className="py-3 px-6">Reason</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {adminLogs.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-sm text-slate-500">
                        No administrator account actions logged yet.
                      </td>
                    </tr>
                  ) : (
                    adminLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3.5 px-6 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                          {formatTimestampLabel(log.createdAt)}
                        </td>
                        <td className="py-3.5 px-4 text-slate-800 font-medium">
                          {log.adminEmail}
                        </td>
                        <td className="py-3.5 px-4 capitalize font-semibold text-slate-900">
                          {log.action}
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="font-medium text-slate-900">{log.targetUserName}</p>
                          <p className="text-slate-500">{log.targetUserEmail}</p>
                        </td>
                        <td className="py-3.5 px-4 font-mono text-slate-700 whitespace-nowrap">
                          {log.previousStatus} → {log.newStatus}
                        </td>
                        <td className="py-3.5 px-6 text-slate-600 max-w-xs">
                          {log.reason || 'No note provided'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {/* User Details Modal */}
      {selectedUserCurrent && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="user-details-title"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-6">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <h2 id="user-details-title" className="text-lg font-bold text-slate-900">
                  {selectedUserCurrent.displayName}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">{selectedUserCurrent.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedUser(null)}
                aria-label="Close user details"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-4 text-xs bg-slate-50 border border-slate-200 rounded-lg p-4">
              <div>
                <span className="text-slate-500 block">User ID</span>
                <span className="font-mono text-slate-900 break-all">{selectedUserCurrent.uid}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Account Status</span>
                <div className="mt-0.5">
                  <StatusLabel status={selectedUserCurrent.status} />
                </div>
              </div>
              <div>
                <span className="text-slate-500 block">Role</span>
                <span className="font-medium text-slate-900 capitalize">
                  {selectedUserCurrent.role}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Preferred Currency</span>
                <span className="font-mono text-slate-900">{selectedUserCurrent.currency}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Registered</span>
                <span className="font-mono tabular-nums text-slate-700">
                  {formatTimestampLabel(selectedUserCurrent.createdAt)}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Last Status Update</span>
                <span className="font-mono tabular-nums text-slate-700">
                  {formatTimestampLabel(selectedUserCurrent.statusUpdatedAt)}
                </span>
              </div>
              {selectedUserCurrent.statusUpdatedBy && (
                <div className="col-span-2">
                  <span className="text-slate-500 block">Updated By Admin ID</span>
                  <span className="font-mono text-slate-700">
                    {selectedUserCurrent.statusUpdatedBy}
                  </span>
                </div>
              )}
              {selectedUserCurrent.statusReason && (
                <div className="col-span-2">
                  <span className="text-slate-500 block">Latest Status Note</span>
                  <span className="text-slate-800">{selectedUserCurrent.statusReason}</span>
                </div>
              )}
            </div>

            {selectedUserCurrent.role !== 'admin' && (
              <div className="space-y-3 border-t border-slate-200 pt-4">
                <label
                  htmlFor="admin-action-reason"
                  className="block text-xs font-medium text-slate-700"
                >
                  Administrator validation note (optional)
                </label>
                <input
                  id="admin-action-reason"
                  type="text"
                  value={actionReason}
                  onChange={(e) => setActionReason(e.target.value)}
                  maxLength={300}
                  placeholder="Add reason for approval, rejection, suspension, or reactivation"
                  className="w-full px-3.5 py-2 text-xs bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                />

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {getAllowedAdminActions(selectedUserCurrent.status).map((act) => {
                    const label =
                      act === 'approve'
                        ? 'Approve Account'
                        : act === 'reject'
                          ? 'Reject Account'
                          : act === 'suspend'
                            ? 'Suspend Account'
                            : 'Reactivate Account';
                    const cls =
                      act === 'approve' || act === 'reactivate'
                        ? 'bg-emerald-700 hover:bg-emerald-800 text-white'
                        : 'bg-white border border-red-200 text-red-700 hover:bg-red-50';
                    return (
                      <button
                        key={act}
                        type="button"
                        disabled={actionBusyId === selectedUserCurrent.uid}
                        onClick={() =>
                          handleAction(
                            selectedUserCurrent,
                            act,
                            actionReason || `Account ${act} via admin detail panel`
                          )
                        }
                        className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer disabled:opacity-50 ${cls}`}
                      >
                        {act === 'reactivate' && <RotateCcw className="w-3.5 h-3.5" />}
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="border-t border-slate-200 pt-4 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                <FileText className="w-4 h-4 text-slate-500" />
                <span>Recent Login Events</span>
              </div>
              {selectedUserLogins.length === 0 ? (
                <p className="text-xs text-slate-500">No login events recorded for this user.</p>
              ) : (
                <div className="space-y-1.5">
                  {selectedUserLogins.map((ev) => (
                    <div
                      key={ev.id}
                      className="flex items-center justify-between gap-3 text-xs py-1.5 border-b border-slate-100 last:border-0"
                    >
                      <span className="font-mono tabular-nums text-slate-600">
                        {ev.loginDate} {ev.loginTime}
                      </span>
                      <span
                        className={
                          ev.loginResult === 'success'
                            ? 'text-emerald-700 font-medium'
                            : 'text-red-700 font-medium'
                        }
                      >
                        {ev.loginResult} ({ev.portal})
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
};
