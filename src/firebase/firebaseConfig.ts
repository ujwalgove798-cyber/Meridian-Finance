import { initializeApp } from 'firebase/app';
import { Analytics, getAnalytics, isSupported } from 'firebase/analytics';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: 'AIzaSyBxS7CvgVgdUR-UhHKjl9h9MjZKQwOxhF8',
  authDomain: 'meridian-finance-7cc71.firebaseapp.com',
  projectId: 'meridian-finance-7cc71',
  storageBucket: 'meridian-finance-7cc71.firebasestorage.app',
  messagingSenderId: '934489872072',
  appId: '1:934489872072:web:1d5bfa98f67934646b77fd',
  measurementId: 'G-V8C647J004',
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const db = getFirestore(app);

export let analytics: Analytics | null = null;
if (typeof window !== 'undefined') {
  void isSupported().then((supported) => {
    if (supported) {
      analytics = getAnalytics(app);
    }
  });
}

let connectionTested = false;

export async function testConnection(): Promise<void> {
  if (connectionTested) return;
  connectionTested = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Firestore connection failed: the client is offline. Check Firebase configuration.');
    }
  }
}

void testConnection();
