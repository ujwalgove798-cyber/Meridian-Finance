import {
  AccountStatus,
  AdminActionType,
  BOOTSTRAPPED_ADMIN_EMAILS,
  LoginActivityRecord,
  LoginPortal,
  LoginResult,
  UserProfile,
} from '../types/finance';

export function isBootstrappedAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  return (BOOTSTRAPPED_ADMIN_EMAILS as readonly string[]).includes(normalized);
}

export interface AdminDashboardStats {
  totalUsers: number;
  approvedAccounts: number;
  pendingAccounts: number;
  rejectedAccounts: number;
  suspendedAccounts: number;
  totalSuccessfulLogins: number;
  totalFailedLogins: number;
}

export interface LoginTrendPoint {
  date: string;
  label: string;
  success: number;
  failed: number;
}

export interface StatusDistributionItem {
  status: AccountStatus;
  label: string;
  count: number;
  sharePercent: number;
}

export function isAccountApproved(profile: Pick<UserProfile, 'status'> | null | undefined): boolean {
  if (!profile) return false;
  return profile.status === 'approved';
}

export function computeAdminStats(
  users: UserProfile[],
  loginActivity: LoginActivityRecord[]
): AdminDashboardStats {
  let approvedAccounts = 0;
  let pendingAccounts = 0;
  let rejectedAccounts = 0;
  let suspendedAccounts = 0;

  for (const user of users) {
    switch (user.status) {
      case 'approved':
        approvedAccounts += 1;
        break;
      case 'pending':
        pendingAccounts += 1;
        break;
      case 'rejected':
        rejectedAccounts += 1;
        break;
      case 'suspended':
        suspendedAccounts += 1;
        break;
    }
  }

  let totalSuccessfulLogins = 0;
  let totalFailedLogins = 0;
  for (const event of loginActivity) {
    if (event.loginResult === 'success') {
      totalSuccessfulLogins += 1;
    } else {
      totalFailedLogins += 1;
    }
  }

  return {
    totalUsers: users.length,
    approvedAccounts,
    pendingAccounts,
    rejectedAccounts,
    suspendedAccounts,
    totalSuccessfulLogins,
    totalFailedLogins,
  };
}

export function buildStatusDistribution(users: UserProfile[]): StatusDistributionItem[] {
  const total = users.length;
  const counts: Record<AccountStatus, number> = {
    approved: 0,
    pending: 0,
    suspended: 0,
    rejected: 0,
  };

  for (const user of users) {
    counts[user.status] = (counts[user.status] ?? 0) + 1;
  }

  const ordered: { status: AccountStatus; label: string }[] = [
    { status: 'approved', label: 'Approved' },
    { status: 'pending', label: 'Pending' },
    { status: 'suspended', label: 'Suspended' },
    { status: 'rejected', label: 'Rejected' },
  ];

  return ordered.map((item) => {
    const count = counts[item.status];
    return {
      status: item.status,
      label: item.label,
      count,
      sharePercent: total > 0 ? Math.round((count / total) * 1000) / 10 : 0,
    };
  });
}

export function buildLoginTrend(
  loginActivity: LoginActivityRecord[],
  maxDays: number = 7
): LoginTrendPoint[] {
  const map = new Map<string, { success: number; failed: number }>();

  for (const event of loginActivity) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(event.loginDate)) continue;
    const entry = map.get(event.loginDate) ?? { success: 0, failed: 0 };
    if (event.loginResult === 'success') {
      entry.success += 1;
    } else {
      entry.failed += 1;
    }
    map.set(event.loginDate, entry);
  }

  const sortedDates = Array.from(map.keys()).sort();
  const sliced = sortedDates.slice(-Math.max(1, maxDays));

  return sliced.map((date) => {
    const entry = map.get(date)!;
    const [y, m, d] = date.split('-').map(Number);
    const parsed = new Date(y, m - 1, d);
    const label = parsed.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    return {
      date,
      label,
      success: entry.success,
      failed: entry.failed,
    };
  });
}

export function filterManagedUsers(
  users: UserProfile[],
  search: string = '',
  statusFilter: 'all' | AccountStatus = 'all'
): UserProfile[] {
  const query = search.trim().toLowerCase();

  return users
    .filter((user) => {
      if (statusFilter !== 'all' && user.status !== statusFilter) {
        return false;
      }
      if (query) {
        const haystack = `${user.displayName} ${user.email} ${user.uid}`.toLowerCase();
        if (!haystack.includes(query)) {
          return false;
        }
      }
      return true;
    })
    .sort((a, b) => {
      const rank: Record<AccountStatus, number> = {
        pending: 0,
        suspended: 1,
        approved: 2,
        rejected: 3,
      };
      if (rank[a.status] !== rank[b.status]) {
        return rank[a.status] - rank[b.status];
      }
      return a.displayName.localeCompare(b.displayName);
    });
}

export function filterLoginActivity(
  records: LoginActivityRecord[],
  filters: {
    search?: string;
    result?: 'all' | LoginResult;
    portal?: 'all' | LoginPortal;
  }
): LoginActivityRecord[] {
  const query = (filters.search ?? '').trim().toLowerCase();

  return records
    .filter((rec) => {
      if (filters.result && filters.result !== 'all' && rec.loginResult !== filters.result) {
        return false;
      }
      if (filters.portal && filters.portal !== 'all' && rec.portal !== filters.portal) {
        return false;
      }
      if (query) {
        const haystack = `${rec.userId} ${rec.username} ${rec.email} ${rec.failureReason}`.toLowerCase();
        if (!haystack.includes(query)) {
          return false;
        }
      }
      return true;
    })
    .sort((a, b) => {
      const stampA = `${a.loginDate} ${a.loginTime}`;
      const stampB = `${b.loginDate} ${b.loginTime}`;
      return stampB.localeCompare(stampA);
    });
}

export function getAllowedAdminActions(status: AccountStatus): AdminActionType[] {
  switch (status) {
    case 'pending':
      return ['approve', 'reject'];
    case 'approved':
      return ['suspend'];
    case 'suspended':
      return ['reactivate'];
    case 'rejected':
      return ['approve'];
    default:
      return [];
  }
}

export function getNextStatusForAction(action: AdminActionType): AccountStatus {
  switch (action) {
    case 'approve':
    case 'reactivate':
      return 'approved';
    case 'reject':
      return 'rejected';
    case 'suspend':
      return 'suspended';
  }
}

export function formatLoginDateTimeParts(date: Date = new Date()): {
  loginDate: string;
  loginTime: string;
} {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const seconds = String(date.getSeconds()).padStart(2, '0');

  return {
    loginDate: `${year}-${month}-${day}`,
    loginTime: `${hours}:${minutes}:${seconds}`,
  };
}

export function formatTimestampLabel(value: unknown): string {
  if (!value) return 'Not recorded';
  if (value instanceof Date) {
    return value.toLocaleString('en-US', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  }
  if (typeof value === 'string') {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toLocaleString('en-US', {
        dateStyle: 'medium',
        timeStyle: 'short',
      });
    }
    return value;
  }
  if (typeof value === 'object' && value !== null && 'toDate' in value) {
    const fn = (value as { toDate?: unknown }).toDate;
    if (typeof fn === 'function') {
      const d = (value as { toDate: () => Date }).toDate();
      return d.toLocaleString('en-US', {
        dateStyle: 'medium',
        timeStyle: 'short',
      });
    }
  }
  return 'Recorded';
}
