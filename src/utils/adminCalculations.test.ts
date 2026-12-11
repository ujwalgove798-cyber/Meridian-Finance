import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildLoginTrend,
  buildStatusDistribution,
  computeAdminStats,
  filterLoginActivity,
  filterManagedUsers,
  formatLoginDateTimeParts,
  getAllowedAdminActions,
  getNextStatusForAction,
  isAccountApproved,
  isBootstrappedAdminEmail,
} from './adminCalculations';
import { LoginActivityRecord, UserProfile } from '../types/finance';

test('isBootstrappedAdminEmail recognizes authorized admin emails and rejects others', () => {
  assert.equal(isBootstrappedAdminEmail('ujwalgove798@gmail.com'), true);
  assert.equal(isBootstrappedAdminEmail('vishwasvreddy04@gmail.com'), true);
  assert.equal(isBootstrappedAdminEmail('  VISHWASVREDDY04@GMAIL.COM '), true);
  assert.equal(isBootstrappedAdminEmail('user@example.com'), false);
  assert.equal(isBootstrappedAdminEmail(null), false);
});

const SAMPLE_USERS: UserProfile[] = [
  {
    uid: 'u-1',
    displayName: 'Alex Rivera',
    email: 'alex@example.com',
    role: 'user',
    status: 'approved',
    currency: 'USD',
    monthlySavingsGoal: 1500,
  },
  {
    uid: 'u-2',
    displayName: 'Priya Nair',
    email: 'priya@example.com',
    role: 'user',
    status: 'pending',
    currency: 'INR',
    monthlySavingsGoal: 20000,
  },
  {
    uid: 'u-3',
    displayName: 'Marcus Chen',
    email: 'marcus@example.com',
    role: 'user',
    status: 'suspended',
    currency: 'USD',
    monthlySavingsGoal: 800,
  },
  {
    uid: 'u-4',
    displayName: 'Nadia Patel',
    email: 'nadia@example.com',
    role: 'user',
    status: 'rejected',
    currency: 'GBP',
    monthlySavingsGoal: 500,
  },
];

const SAMPLE_LOGINS: LoginActivityRecord[] = [
  {
    id: 'l-1',
    userId: 'u-1',
    username: 'Alex Rivera',
    email: 'alex@example.com',
    loginDate: '2026-12-09',
    loginTime: '09:15:00',
    loginResult: 'success',
    failureReason: '',
    accountStatus: 'approved',
    portal: 'user',
  },
  {
    id: 'l-2',
    userId: 'u-2',
    username: 'Priya Nair',
    email: 'priya@example.com',
    loginDate: '2026-12-09',
    loginTime: '11:45:12',
    loginResult: 'failed',
    failureReason: 'Account pending approval',
    accountStatus: 'pending',
    portal: 'user',
  },
  {
    id: 'l-3',
    userId: 'admin-1',
    username: 'Ujwal G',
    email: 'ujwalgove798@gmail.com',
    loginDate: '2026-12-10',
    loginTime: '08:00:05',
    loginResult: 'success',
    failureReason: '',
    accountStatus: 'approved',
    portal: 'admin',
  },
];

test('computeAdminStats totals account statuses and login outcomes accurately', () => {
  const stats = computeAdminStats(SAMPLE_USERS, SAMPLE_LOGINS);
  assert.equal(stats.totalUsers, 4);
  assert.equal(stats.approvedAccounts, 1);
  assert.equal(stats.pendingAccounts, 1);
  assert.equal(stats.suspendedAccounts, 1);
  assert.equal(stats.rejectedAccounts, 1);
  assert.equal(stats.totalSuccessfulLogins, 2);
  assert.equal(stats.totalFailedLogins, 1);
});

test('buildStatusDistribution and buildLoginTrend aggregate charts cleanly', () => {
  const dist = buildStatusDistribution(SAMPLE_USERS);
  assert.equal(dist.length, 4);
  assert.equal(dist[0].sharePercent, 25);

  const trend = buildLoginTrend(SAMPLE_LOGINS, 7);
  assert.equal(trend.length, 2);
  assert.equal(trend[0].date, '2026-12-09');
  assert.equal(trend[0].success, 1);
  assert.equal(trend[0].failed, 1);
  assert.equal(trend[1].date, '2026-12-10');
  assert.equal(trend[1].success, 1);
});

test('filterManagedUsers filters by search query and account status', () => {
  const pendingOnly = filterManagedUsers(SAMPLE_USERS, '', 'pending');
  assert.equal(pendingOnly.length, 1);
  assert.equal(pendingOnly[0].uid, 'u-2');

  const emailSearch = filterManagedUsers(SAMPLE_USERS, 'marcus@', 'all');
  assert.equal(emailSearch.length, 1);
  assert.equal(emailSearch[0].displayName, 'Marcus Chen');
});

test('filterLoginActivity sorts newest first and filters by result and portal', () => {
  const adminLogins = filterLoginActivity(SAMPLE_LOGINS, { portal: 'admin' });
  assert.equal(adminLogins.length, 1);
  assert.equal(adminLogins[0].id, 'l-3');

  const failedLogins = filterLoginActivity(SAMPLE_LOGINS, { result: 'failed' });
  assert.equal(failedLogins.length, 1);
  assert.equal(failedLogins[0].accountStatus, 'pending');
});

test('account lifecycle helpers enforce valid status transitions and approval gate', () => {
  assert.equal(isAccountApproved(SAMPLE_USERS[0]), true);
  assert.equal(isAccountApproved(SAMPLE_USERS[1]), false);
  assert.equal(isAccountApproved(SAMPLE_USERS[2]), false);
  assert.equal(isAccountApproved(SAMPLE_USERS[3]), false);

  assert.deepEqual(getAllowedAdminActions('pending'), ['approve', 'reject']);
  assert.deepEqual(getAllowedAdminActions('approved'), ['suspend']);
  assert.deepEqual(getAllowedAdminActions('suspended'), ['reactivate']);
  assert.deepEqual(getAllowedAdminActions('rejected'), ['approve']);

  assert.equal(getNextStatusForAction('approve'), 'approved');
  assert.equal(getNextStatusForAction('reactivate'), 'approved');
  assert.equal(getNextStatusForAction('reject'), 'rejected');
  assert.equal(getNextStatusForAction('suspend'), 'suspended');
});

test('formatLoginDateTimeParts outputs ISO date and HH:mm:ss time', () => {
  const parts = formatLoginDateTimeParts(new Date(2026, 11, 10, 9, 5, 7));
  assert.equal(parts.loginDate, '2026-12-10');
  assert.equal(parts.loginTime, '09:05:07');
});
