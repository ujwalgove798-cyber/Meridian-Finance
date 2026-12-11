import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import { db } from '../firebase/firebaseConfig';
import { handleFirestoreError, OperationType } from '../firebase/firestoreErrors';
import {
  AccountStatus,
  AdminActionType,
  AdminActivityLogRecord,
  BOOTSTRAPPED_ADMIN_EMAIL,
  BudgetInput,
  BudgetRecord,
  CurrencyCode,
  LoginActivityRecord,
  LoginPortal,
  LoginResult,
  TransactionInput,
  TransactionRecord,
  UserProfile,
  UserRole,
} from '../types/finance';
import {
  formatLoginDateTimeParts,
  getNextStatusForAction,
  isBootstrappedAdminEmail,
} from '../utils/adminCalculations';
import {
  sanitizeBudgetInput,
  sanitizeTransactionInput,
  validateBudgetInput,
  validateTransactionInput,
} from '../utils/financeCalculations';

export function isBootstrappedAdminUser(user: User | null | undefined): boolean {
  if (!user || !user.email) return false;
  return isBootstrappedAdminEmail(user.email) && user.emailVerified;
}

function normalizeUserProfile(uid: string, data: Record<string, unknown>): UserProfile {
  const role: UserRole = data.role === 'admin' ? 'admin' : 'user';
  const rawStatus = data.status;
  const status: AccountStatus =
    rawStatus === 'pending' ||
    rawStatus === 'approved' ||
    rawStatus === 'rejected' ||
    rawStatus === 'suspended'
      ? rawStatus
      : 'approved';

  return {
    uid: String(data.uid ?? uid),
    displayName: String(data.displayName ?? 'Account Holder'),
    email: String(data.email ?? ''),
    role,
    status,
    currency: (['USD', 'EUR', 'GBP', 'INR', 'CAD', 'AUD'].includes(String(data.currency))
      ? String(data.currency)
      : 'USD') as CurrencyCode,
    monthlySavingsGoal: Number(data.monthlySavingsGoal ?? 1000),
    statusUpdatedAt: data.statusUpdatedAt,
    statusUpdatedBy: data.statusUpdatedBy ? String(data.statusUpdatedBy) : '',
    statusReason: data.statusReason ? String(data.statusReason) : '',
    createdAt: data.createdAt,
    updatedAt: data.updatedAt,
  };
}

export async function ensureAdminMarker(user: User): Promise<void> {
  if (!isBootstrappedAdminUser(user)) return;
  const adminRef = doc(db, 'admins', user.uid);
  try {
    const existing = await getDoc(adminRef);
    if (!existing.exists()) {
      await setDoc(adminRef, {
        uid: user.uid,
        email: (user.email || BOOTSTRAPPED_ADMIN_EMAIL).trim().slice(0, 120),
        displayName: (user.displayName || 'Administrator').trim().slice(0, 80),
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    console.warn('Unable to sync admin marker:', error);
  }
}

export async function checkUserIsAdmin(user: User): Promise<boolean> {
  if (isBootstrappedAdminUser(user)) {
    await ensureAdminMarker(user);
    return true;
  }

  try {
    const adminSnap = await getDoc(doc(db, 'admins', user.uid));
    if (adminSnap.exists()) {
      return true;
    }
  } catch {
    // Fallback to checking user profile role
  }

  try {
    const userSnap = await getDoc(doc(db, 'users', user.uid));
    if (userSnap.exists()) {
      const data = userSnap.data();
      return data.role === 'admin' && data.status === 'approved';
    }
  } catch {
    return false;
  }

  return false;
}

const inFlightProfiles = new Map<string, Promise<UserProfile>>();

export function ensureUserProfile(user: User, preferredName?: string): Promise<UserProfile> {
  const inFlight = inFlightProfiles.get(user.uid);
  if (inFlight) {
    return inFlight;
  }
  const promise = ensureUserProfileImpl(user, preferredName).finally(() => {
    inFlightProfiles.delete(user.uid);
  });
  inFlightProfiles.set(user.uid, promise);
  return promise;
}

async function ensureUserProfileImpl(user: User, preferredName?: string): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);
  const isBootstrapped = isBootstrappedAdminUser(user);

  let snap;
  try {
    snap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (snap.exists()) {
    const raw = snap.data() as Record<string, unknown>;

    // Backfill legacy pre-upgrade profiles so existing users retain access
    if (!('status' in raw) || !('role' in raw)) {
      try {
        await updateDoc(userRef, {
          role: isBootstrapped ? 'admin' : 'user',
          status: 'approved',
          statusUpdatedAt: serverTimestamp(),
          statusUpdatedBy: isBootstrapped ? user.uid : 'legacy-migration',
          statusReason: '',
          updatedAt: serverTimestamp(),
        });
      } catch (migrationError) {
        console.warn('Legacy profile migration skipped:', migrationError);
      }
      return normalizeUserProfile(user.uid, {
        ...raw,
        role: isBootstrapped ? 'admin' : 'user',
        status: 'approved',
        statusUpdatedBy: isBootstrapped ? user.uid : 'legacy-migration',
        statusReason: '',
      });
    }

    // Ensure bootstrapped admin retains admin role and approved status
    if (isBootstrapped && (raw.role !== 'admin' || raw.status !== 'approved')) {
      try {
        await updateDoc(userRef, {
          role: 'admin',
          status: 'approved',
          statusUpdatedAt: serverTimestamp(),
          statusUpdatedBy: user.uid,
          statusReason: 'Primary administrator',
          updatedAt: serverTimestamp(),
        });
        await ensureAdminMarker(user);
        return normalizeUserProfile(user.uid, {
          ...raw,
          role: 'admin',
          status: 'approved',
          statusUpdatedBy: user.uid,
          statusReason: 'Primary administrator',
        });
      } catch (adminSyncErr) {
        console.warn('Admin profile sync skipped:', adminSyncErr);
      }
    }

    return normalizeUserProfile(user.uid, raw);
  }

  const fallbackName = user.email ? user.email.split('@')[0] : 'Account Holder';
  const displayName =
    (preferredName || user.displayName || fallbackName).trim().slice(0, 80) || 'Account Holder';
  const email = (user.email || 'user@example.com').trim().slice(0, 120);

  const initialRole: UserRole = isBootstrapped ? 'admin' : 'user';
  const initialStatus: AccountStatus = isBootstrapped ? 'approved' : 'pending';

  const newProfile = {
    uid: user.uid,
    displayName,
    email,
    role: initialRole,
    status: initialStatus,
    currency: 'USD' as CurrencyCode,
    monthlySavingsGoal: 1000,
    statusUpdatedAt: serverTimestamp(),
    statusUpdatedBy: isBootstrapped ? user.uid : '',
    statusReason: isBootstrapped ? 'Primary administrator' : '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(userRef, newProfile);
    if (isBootstrapped) {
      await ensureAdminMarker(user);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  return {
    uid: newProfile.uid,
    displayName: newProfile.displayName,
    email: newProfile.email,
    role: newProfile.role,
    status: newProfile.status,
    currency: newProfile.currency,
    monthlySavingsGoal: newProfile.monthlySavingsGoal,
    statusUpdatedBy: newProfile.statusUpdatedBy,
    statusReason: newProfile.statusReason,
  };
}

export async function updateUserProfileSettings(
  uid: string,
  updates: { displayName: string; currency: CurrencyCode; monthlySavingsGoal: number }
): Promise<void> {
  const path = `users/${uid}`;
  const cleanName = updates.displayName.trim().slice(0, 80);
  const cleanGoal = Math.max(
    0,
    Math.min(100000000, Math.round(updates.monthlySavingsGoal * 100) / 100)
  );

  if (!cleanName) {
    throw new Error('Display name cannot be empty.');
  }

  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: cleanName,
      currency: updates.currency,
      monthlySavingsGoal: Number.isFinite(cleanGoal) ? cleanGoal : 0,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeUserProfile(
  uid: string,
  onData: (profile: UserProfile | null) => void,
  onFatalError: (error: Error) => void
): () => void {
  const path = `users/${uid}`;
  return onSnapshot(
    doc(db, 'users', uid),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData(normalizeUserProfile(uid, snap.data() as Record<string, unknown>));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        onFatalError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeAllUsers(
  onData: (users: UserProfile[]) => void,
  onFatalError: (error: Error) => void
): () => void {
  const path = 'users';
  const q = query(collection(db, 'users'), limit(250));
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((docSnap) =>
        normalizeUserProfile(docSnap.id, docSnap.data() as Record<string, unknown>)
      );
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onFatalError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeLoginActivity(
  onData: (records: LoginActivityRecord[]) => void,
  onFatalError: (error: Error) => void
): () => void {
  const path = 'loginActivity';
  const q = query(collection(db, 'loginActivity'), orderBy('createdAt', 'desc'), limit(250));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: LoginActivityRecord[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        const rawStatus = d.accountStatus;
        const accountStatus: AccountStatus | 'unknown' =
          rawStatus === 'pending' ||
          rawStatus === 'approved' ||
          rawStatus === 'rejected' ||
          rawStatus === 'suspended'
            ? rawStatus
            : 'unknown';

        return {
          id: docSnap.id,
          userId: String(d.userId ?? 'unknown'),
          username: String(d.username ?? 'Unknown'),
          email: String(d.email ?? ''),
          loginDate: String(d.loginDate ?? ''),
          loginTime: String(d.loginTime ?? ''),
          loginResult: d.loginResult === 'success' ? 'success' : 'failed',
          failureReason: String(d.failureReason ?? ''),
          accountStatus,
          portal: d.portal === 'admin' ? 'admin' : 'user',
          createdAt: d.createdAt,
        };
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onFatalError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeAdminActivityLogs(
  onData: (logs: AdminActivityLogRecord[]) => void,
  onFatalError: (error: Error) => void
): () => void {
  const path = 'adminActivityLogs';
  const q = query(collection(db, 'adminActivityLogs'), orderBy('createdAt', 'desc'), limit(250));
  return onSnapshot(
    q,
    (snapshot) => {
      const items: AdminActivityLogRecord[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          adminId: String(d.adminId ?? ''),
          adminEmail: String(d.adminEmail ?? ''),
          targetUserId: String(d.targetUserId ?? ''),
          targetUserEmail: String(d.targetUserEmail ?? ''),
          targetUserName: String(d.targetUserName ?? ''),
          action: (['approve', 'reject', 'suspend', 'reactivate'].includes(String(d.action))
            ? String(d.action)
            : 'approve') as AdminActionType,
          previousStatus: (['pending', 'approved', 'rejected', 'suspended'].includes(
            String(d.previousStatus)
          )
            ? String(d.previousStatus)
            : 'pending') as AccountStatus,
          newStatus: (['pending', 'approved', 'rejected', 'suspended'].includes(String(d.newStatus))
            ? String(d.newStatus)
            : 'approved') as AccountStatus,
          reason: String(d.reason ?? ''),
          createdAt: d.createdAt,
        };
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onFatalError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function recordLoginActivity(params: {
  userId: string;
  username: string;
  email: string;
  loginResult: LoginResult;
  failureReason?: string;
  accountStatus: AccountStatus | 'unknown';
  portal: LoginPortal;
}): Promise<void> {
  const { loginDate, loginTime } = formatLoginDateTimeParts(new Date());
  const cleanEmail = (params.email || 'unknown@user').trim().slice(0, 120) || 'unknown@user';
  const fallbackName = cleanEmail.includes('@') ? cleanEmail.split('@')[0] : 'Account Holder';
  const cleanUsername = (params.username || fallbackName).trim().slice(0, 80) || 'Account Holder';

  try {
    await addDoc(collection(db, 'loginActivity'), {
      userId: (params.userId || 'unauthenticated').trim().slice(0, 128),
      username: cleanUsername,
      email: cleanEmail.length >= 3 ? cleanEmail : 'unknown@user',
      loginDate,
      loginTime,
      loginResult: params.loginResult,
      failureReason: (params.failureReason ?? '').trim().slice(0, 160),
      accountStatus: params.accountStatus,
      portal: params.portal,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    console.warn('Login activity logging skipped:', error);
  }
}

export async function performAdminUserAction(params: {
  adminUid: string;
  adminEmail: string;
  targetUser: UserProfile;
  action: AdminActionType;
  reason?: string;
}): Promise<void> {
  const nextStatus = getNextStatusForAction(params.action);
  const cleanReason = (params.reason ?? '').trim().slice(0, 300);

  const batch = writeBatch(db);
  const targetRef = doc(db, 'users', params.targetUser.uid);
  const logRef = doc(collection(db, 'adminActivityLogs'));

  batch.update(targetRef, {
    status: nextStatus,
    statusUpdatedAt: serverTimestamp(),
    statusUpdatedBy: params.adminUid,
    statusReason: cleanReason,
    updatedAt: serverTimestamp(),
  });

  batch.set(logRef, {
    adminId: params.adminUid,
    adminEmail: (params.adminEmail || BOOTSTRAPPED_ADMIN_EMAIL).trim().slice(0, 120),
    targetUserId: params.targetUser.uid,
    targetUserEmail: params.targetUser.email.trim().slice(0, 120),
    targetUserName: params.targetUser.displayName.trim().slice(0, 80),
    action: params.action,
    previousStatus: params.targetUser.status,
    newStatus: nextStatus,
    reason: cleanReason,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${params.targetUser.uid}`);
  }
}

export async function fetchBrandingLogo(): Promise<string | null> {
  try {
    const snap = await getDoc(doc(db, 'siteConfig', 'branding'));
    if (snap.exists()) {
      const url = snap.data().collegeLogoUrl;
      return typeof url === 'string' && url.length > 0 ? url : null;
    }
    return null;
  } catch {
    return null;
  }
}

export async function saveBrandingLogo(adminUid: string, collegeLogoUrl: string): Promise<void> {
  if (collegeLogoUrl.length > 600000) {
    throw new Error('Logo image is too large. Please choose an image under 400 KB.');
  }
  const path = 'siteConfig/branding';
  try {
    await setDoc(doc(db, 'siteConfig', 'branding'), {
      collegeLogoUrl,
      updatedBy: adminUid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeTransactions(
  uid: string,
  onData: (transactions: TransactionRecord[]) => void,
  onFatalError: (error: Error) => void
): () => void {
  const path = `users/${uid}/transactions`;
  const q = query(collection(db, 'users', uid, 'transactions'), where('userId', '==', uid), limit(250));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: TransactionRecord[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          userId: String(d.userId ?? uid),
          type: d.type === 'income' ? 'income' : 'expense',
          title: String(d.title ?? ''),
          amount: Number(d.amount ?? 0),
          category: String(d.category ?? 'Other Expense'),
          date: String(d.date ?? ''),
          notes: String(d.notes ?? ''),
          createdAt: d.createdAt,
          updatedAt: d.updatedAt,
        };
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onFatalError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function createTransaction(uid: string, input: TransactionInput): Promise<void> {
  const validation = validateTransactionInput(input);
  if (!validation.valid) {
    throw new Error(Object.values(validation.errors)[0] || 'Invalid transaction input.');
  }
  const clean = sanitizeTransactionInput(input);
  const path = `users/${uid}/transactions`;

  try {
    await addDoc(collection(db, 'users', uid, 'transactions'), {
      userId: uid,
      type: clean.type,
      title: clean.title,
      amount: clean.amount,
      category: clean.category,
      date: clean.date,
      notes: clean.notes,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateTransaction(
  uid: string,
  transactionId: string,
  input: TransactionInput
): Promise<void> {
  const validation = validateTransactionInput(input);
  if (!validation.valid) {
    throw new Error(Object.values(validation.errors)[0] || 'Invalid transaction input.');
  }
  const clean = sanitizeTransactionInput(input);
  const path = `users/${uid}/transactions/${transactionId}`;

  try {
    await updateDoc(doc(db, 'users', uid, 'transactions', transactionId), {
      type: clean.type,
      title: clean.title,
      amount: clean.amount,
      category: clean.category,
      date: clean.date,
      notes: clean.notes,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTransaction(uid: string, transactionId: string): Promise<void> {
  const path = `users/${uid}/transactions/${transactionId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'transactions', transactionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeBudgets(
  uid: string,
  onData: (budgets: BudgetRecord[]) => void,
  onFatalError: (error: Error) => void
): () => void {
  const path = `users/${uid}/budgets`;
  const q = query(collection(db, 'users', uid, 'budgets'), where('userId', '==', uid), limit(100));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: BudgetRecord[] = snapshot.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          userId: String(d.userId ?? uid),
          category: String(d.category ?? ''),
          limit: Number(d.limit ?? 0),
          period: String(d.period ?? ''),
          createdAt: d.createdAt,
          updatedAt: d.updatedAt,
        };
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onFatalError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function createBudget(uid: string, input: BudgetInput): Promise<void> {
  const validation = validateBudgetInput(input);
  if (!validation.valid) {
    throw new Error(Object.values(validation.errors)[0] || 'Invalid budget input.');
  }
  const clean = sanitizeBudgetInput(input);
  const path = `users/${uid}/budgets`;

  try {
    await addDoc(collection(db, 'users', uid, 'budgets'), {
      userId: uid,
      category: clean.category,
      limit: clean.limit,
      period: clean.period,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateBudget(uid: string, budgetId: string, limitValue: number): Promise<void> {
  const cleanLimit = Math.round(Number(limitValue) * 100) / 100;
  if (!Number.isFinite(cleanLimit) || cleanLimit <= 0 || cleanLimit > 100000000) {
    throw new Error('Enter a positive monthly limit up to 100,000,000.');
  }
  const path = `users/${uid}/budgets/${budgetId}`;

  try {
    await updateDoc(doc(db, 'users', uid, 'budgets', budgetId), {
      limit: cleanLimit,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteBudget(uid: string, budgetId: string): Promise<void> {
  const path = `users/${uid}/budgets/${budgetId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'budgets', budgetId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
