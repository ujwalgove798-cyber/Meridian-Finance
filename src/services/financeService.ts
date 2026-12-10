import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import { db } from '../firebase/firebaseConfig';
import { handleFirestoreError, OperationType } from '../firebase/firestoreErrors';
import {
  BudgetInput,
  BudgetRecord,
  CurrencyCode,
  TransactionInput,
  TransactionRecord,
  UserProfile,
} from '../types/finance';
import {
  sanitizeBudgetInput,
  sanitizeTransactionInput,
  validateBudgetInput,
  validateTransactionInput,
} from '../utils/financeCalculations';

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);

  let snap;
  try {
    snap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (snap.exists()) {
    const data = snap.data() as UserProfile;
    return {
      uid: data.uid,
      displayName: data.displayName,
      email: data.email,
      currency: data.currency,
      monthlySavingsGoal: data.monthlySavingsGoal,
      createdAt: data.createdAt,
      updatedAt: data.updatedAt,
    };
  }

  const fallbackName = user.email ? user.email.split('@')[0] : 'Account Holder';
  const displayName = (user.displayName || fallbackName).trim().slice(0, 80) || 'Account Holder';
  const email = (user.email || 'user@example.com').trim().slice(0, 120);

  const newProfile = {
    uid: user.uid,
    displayName,
    email,
    currency: 'USD' as CurrencyCode,
    monthlySavingsGoal: 1000,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(userRef, newProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  return {
    uid: newProfile.uid,
    displayName: newProfile.displayName,
    email: newProfile.email,
    currency: newProfile.currency,
    monthlySavingsGoal: newProfile.monthlySavingsGoal,
  };
}

export async function updateUserProfileSettings(
  uid: string,
  updates: { displayName: string; currency: CurrencyCode; monthlySavingsGoal: number }
): Promise<void> {
  const path = `users/${uid}`;
  const cleanName = updates.displayName.trim().slice(0, 80);
  const cleanGoal = Math.max(0, Math.min(100000000, Math.round(updates.monthlySavingsGoal * 100) / 100));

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
