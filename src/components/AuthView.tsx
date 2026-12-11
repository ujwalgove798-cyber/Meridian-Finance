import React, { useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  ArrowRight,
  Ban,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Lock,
  LogOut,
  Mail,
  RefreshCw,
  ShieldCheck,
  User as UserIcon,
  XCircle,
} from 'lucide-react';
import { auth, googleProvider } from '../firebase/firebaseConfig';
import { ensureUserProfile, recordLoginActivity } from '../services/financeService';
import { AppPage, UserProfile } from '../types/finance';
import { formatTimestampLabel, isBootstrappedAdminEmail } from '../utils/adminCalculations';

interface AuthViewProps {
  initialMode: 'login' | 'register';
  onModeChange?: (mode: 'login' | 'register') => void;
  onNavigate: (page: AppPage) => void;
  onEnterPreview: () => void;
  accountStatusGate?: {
    profile: UserProfile;
    onRefreshStatus: () => Promise<void>;
    onSignOut: () => Promise<void>;
  } | null;
}

export function mapFirebaseAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code ?? '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Invalid email address or password. Please check your credentials and try again.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Switch to User Login instead.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters long.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in popup was closed before completing authentication.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not yet enabled in Firebase Console (Authentication → Sign-in method → Email/Password). Use Google Sign-In below or enable Email/Password in your Firebase Console.';
    case 'auth/unauthorized-domain': {
      const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
      return `Google Sign-In is blocked because "${host}" is not yet in your Firebase Authorized Domains list. Add "${host}" in Firebase Console → Authentication → Settings → Authorized domains, or use Email & Password instead.`;
    }
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment before trying again.';
    default:
      return err instanceof Error ? err.message : 'Authentication failed. Please try again.';
  }
}

export const UnauthorizedDomainHelper: React.FC<{ host: string }> = ({ host }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(host);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
        return;
      }
    } catch {
      // Fallback to execCommand below
    }
    try {
      const el = document.createElement('textarea');
      el.value = host;
      el.setAttribute('readonly', '');
      el.style.position = 'fixed';
      el.style.opacity = '0';
      document.body.appendChild(el);
      el.select();
      if (document.execCommand('copy')) {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
      }
      document.body.removeChild(el);
    } catch {
      // Ignore if copy unsupported
    }
  };

  return (
    <div className="pt-1 space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-slate-900 text-white font-medium hover:bg-slate-800 transition-colors cursor-pointer"
        >
          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? 'Domain Copied' : `Copy "${host}"`}</span>
        </button>
        <a
          href="https://console.firebase.google.com/project/meridian-finance-7cc71/authentication/settings"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white border border-red-200 text-red-800 font-medium hover:bg-red-100/60 transition-colors"
        >
          <span>Open Firebase Auth Settings</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>
      <p className="text-[11px] text-red-700/90">
        Tip: Email &amp; Password sign-in works immediately on this domain without waiting for domain authorization.
      </p>
    </div>
  );
};

export const AuthView: React.FC<AuthViewProps> = ({
  initialMode,
  onModeChange,
  onNavigate,
  onEnterPreview,
  accountStatusGate,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [forgotMode, setForgotMode] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [refreshingStatus, setRefreshingStatus] = useState(false);
  const [suggestAdminPortal, setSuggestAdminPortal] = useState(false);
  const [unauthorizedHost, setUnauthorizedHost] = useState<string | null>(null);

  useEffect(() => {
    setMode(initialMode);
    setForgotMode(false);
    setError(null);
    setInfoMessage(null);
    setSuggestAdminPortal(false);
    setUnauthorizedHost(null);
  }, [initialMode]);

  const switchMode = (nextMode: 'login' | 'register') => {
    setMode(nextMode);
    setForgotMode(false);
    setError(null);
    setInfoMessage(null);
    setSuggestAdminPortal(false);
    setUnauthorizedHost(null);
    onModeChange?.(nextMode);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);
    setSuggestAdminPortal(false);
    setUnauthorizedHost(null);

    const trimmedEmail = email.trim();
    const trimmedName = fullName.trim();

    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }

    if (forgotMode) {
      setSubmitting(true);
      try {
        await sendPasswordResetEmail(auth, trimmedEmail);
        setInfoMessage('Password reset instructions sent to your email address.');
      } catch (err) {
        setError(mapFirebaseAuthError(err));
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (mode === 'register' && trimmedName.length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'register') {
        const cred = await createUserWithEmailAndPassword(auth, trimmedEmail, password);
        await updateProfile(cred.user, { displayName: trimmedName.slice(0, 80) });
        const profile = await ensureUserProfile(cred.user, trimmedName);
        void sendEmailVerification(cred.user).catch(() => {});
        await recordLoginActivity({
          userId: cred.user.uid,
          username: profile.displayName,
          email: profile.email,
          loginResult: profile.status === 'approved' ? 'success' : 'failed',
          failureReason:
            profile.status === 'approved' ? '' : 'Account created — pending administrator approval',
          accountStatus: profile.status,
          portal: 'user',
        });
        if (profile.status === 'pending') {
          setInfoMessage(
            'Account registered with Pending status. An administrator must approve your account before dashboard access is enabled.'
          );
        }
      } else {
        const cred = await signInWithEmailAndPassword(auth, trimmedEmail, password);
        const profile = await ensureUserProfile(cred.user);
        const approved = profile.status === 'approved';
        await recordLoginActivity({
          userId: cred.user.uid,
          username: profile.displayName,
          email: profile.email,
          loginResult: approved ? 'success' : 'failed',
          failureReason: approved ? '' : `Account status is ${profile.status}`,
          accountStatus: profile.status,
          portal: 'user',
        });
      }
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      const isMismatch =
        code === 'auth/invalid-credential' ||
        code === 'auth/wrong-password' ||
        code === 'auth/user-not-found';
      let msg = mapFirebaseAuthError(err);

      if (mode === 'login' && isMismatch) {
        if (isBootstrappedAdminEmail(trimmedEmail)) {
          setSuggestAdminPortal(true);
          msg = `No active password login matched ${trimmedEmail}. If you are setting up or signing into an authorized administrator account, open Admin Login to activate your account or reset your password.`;
        } else {
          setSuggestAdminPortal(false);
          msg =
            'Invalid email address or password. If you have not created an account yet, switch to Register—or click Forgot password? if you previously signed in with Google or forgot your password.';
        }
      } else {
        setSuggestAdminPortal(false);
      }

      if (mode === 'login') {
        await recordLoginActivity({
          userId: 'unauthenticated',
          username: trimmedEmail.split('@')[0] || 'Unknown',
          email: trimmedEmail,
          loginResult: 'failed',
          failureReason: msg.slice(0, 160),
          accountStatus: 'unknown',
          portal: 'user',
        });
      }
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError(null);
    setInfoMessage(null);
    setSuggestAdminPortal(false);
    setUnauthorizedHost(null);
    setSubmitting(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const profile = await ensureUserProfile(cred.user);
      const approved = profile.status === 'approved';
      await recordLoginActivity({
        userId: cred.user.uid,
        username: profile.displayName,
        email: profile.email,
        loginResult: approved ? 'success' : 'failed',
        failureReason: approved ? '' : `Account status is ${profile.status}`,
        accountStatus: profile.status,
        portal: 'user',
      });
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/unauthorized-domain' && typeof window !== 'undefined') {
        setUnauthorizedHost(window.location.hostname);
      }
      const msg = mapFirebaseAuthError(err);
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (accountStatusGate) {
    const { profile } = accountStatusGate;
    const isRejected = profile.status === 'rejected';
    const isSuspended = profile.status === 'suspended';

    const statusConfig = isRejected
      ? {
          icon: XCircle,
          color: 'text-red-700',
          boxBg: 'bg-red-50 border-red-200 text-red-800',
          title: 'Account Registration Rejected',
          description:
            'Your registration was declined by an administrator. Contact your project administrator for clarification or review details below.',
        }
      : isSuspended
        ? {
            icon: Ban,
            color: 'text-red-700',
            boxBg: 'bg-red-50 border-red-200 text-red-800',
            title: 'Account Currently Suspended',
            description:
              'Your access to Meridian Expense Tracker has been temporarily suspended by an administrator. Financial records remain preserved until reactivation.',
          }
        : {
            icon: Clock,
            color: 'text-amber-700',
            boxBg: 'bg-amber-50 border-amber-200 text-amber-900',
            title: 'Account Pending Administrator Approval',
            description:
              'Your account has been registered and is awaiting administrator validation. Only approved accounts can access transactions, budgets, and analytics.',
          };

    const StatusIcon = statusConfig.icon;

    return (
      <div className="flex-1 bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-lg w-full bg-white border border-slate-200 rounded-xl p-8 space-y-6">
          <div className={`flex items-center gap-2.5 ${statusConfig.color}`}>
            <StatusIcon className="w-5 h-5 shrink-0" />
            <span className="text-sm font-semibold uppercase tracking-wide">
              Status: {profile.status}
            </span>
          </div>

          <div className="space-y-2">
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              {statusConfig.title}
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">{statusConfig.description}</p>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-2 text-xs">
            <div className="flex items-center justify-between gap-4">
              <span className="text-slate-500">Account holder</span>
              <span className="font-medium text-slate-900">{profile.displayName}</span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-slate-500">Email</span>
              <span className="font-medium text-slate-900">{profile.email}</span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-slate-500">Last status update</span>
              <span className="font-mono tabular-nums text-slate-700">
                {formatTimestampLabel(profile.statusUpdatedAt)}
              </span>
            </div>
            {profile.statusReason && (
              <div className="pt-2 border-t border-slate-200">
                <span className="text-slate-500 block mb-0.5">Administrator note</span>
                <span className="text-slate-800">{profile.statusReason}</span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={refreshingStatus}
              onClick={async () => {
                setRefreshingStatus(true);
                try {
                  await accountStatusGate.onRefreshStatus();
                } finally {
                  setRefreshingStatus(false);
                }
              }}
              className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${refreshingStatus ? 'animate-spin' : ''}`} />
              <span>Check Approval Status</span>
            </button>
            <button
              type="button"
              onClick={async () => {
                await accountStatusGate.onSignOut();
              }}
              className="inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 bg-slate-50 flex flex-col">
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-10 lg:py-14 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
        <section className="lg:col-span-6 space-y-8">
          <div className="space-y-4">
            <p className="text-sm font-medium text-emerald-700">
              User Portal · Verified Account Access
            </p>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-slate-900 tracking-tight leading-[1.12] [text-wrap:balance]">
              Clarity over every transaction in and out.
            </h1>
            <p className="text-base text-slate-600 leading-relaxed max-w-lg">
              Register for a personal Meridian Expense Tracker account or sign in to manage your
              daily income, expenses, budgets, and reports. Newly registered accounts start in
              Pending status until approved by an administrator.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-4 border-t border-slate-200">
            <div>
              <p className="text-sm font-semibold text-slate-900">Approval Workflow</p>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                New accounts await admin approval before accessing protected ledger tools.
              </p>
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900">Isolated Ownership</p>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                Each user can read and write only their own authenticated document tree.
              </p>
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900">Category Budgets</p>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                Monthly spending limits flag near-limit and over-budget categories early.
              </p>
            </div>
          </div>
        </section>

        <section className="lg:col-span-6 flex justify-center lg:justify-end">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
            <div
              className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg mb-6"
              role="tablist"
              aria-label="User authentication mode"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login'}
                onClick={() => switchMode('login')}
                className={`flex-1 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  mode === 'login'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                User Login
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'register'}
                onClick={() => switchMode('register')}
                className={`flex-1 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  mode === 'register'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Register
              </button>
            </div>

            <h2 className="text-xl font-semibold text-slate-900 mb-1">
              {forgotMode
                ? 'Reset user password'
                : mode === 'login'
                  ? 'Welcome back'
                  : 'Create your account'}
            </h2>
            <p className="text-sm text-slate-500 mb-6">
              {forgotMode
                ? 'Enter your registered email to receive a password reset link.'
                : mode === 'login'
                  ? 'Sign in to access your approved expense and budget workspace.'
                  : 'Register for review. Accounts unlock once approved by an administrator.'}
            </p>

            {error && (
              <div
                role="alert"
                className="mb-5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 leading-relaxed space-y-2.5"
              >
                <p>{error}</p>
                {unauthorizedHost && <UnauthorizedDomainHelper host={unauthorizedHost} />}
                {suggestAdminPortal && (
                  <button
                    type="button"
                    onClick={() => onNavigate('admin-login')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-slate-900 text-white font-medium hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <span>Go to Admin Login &amp; First-Time Setup</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}

            {infoMessage && (
              <div className="mb-5 p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 leading-relaxed flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{infoMessage}</span>
              </div>
            )}

            {!forgotMode && (
              <>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleGoogleLogin}
                  className="w-full py-2.5 px-4 border border-slate-200 rounded-lg bg-white hover:bg-slate-50 text-sm font-medium text-slate-800 flex items-center justify-center gap-2.5 transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                    />
                  </svg>
                  Continue with Google
                </button>

                <div className="relative my-6 flex items-center">
                  <div className="flex-1 border-t border-slate-200" />
                  <span className="px-3 text-xs text-slate-400">or with email</span>
                  <div className="flex-1 border-t border-slate-200" />
                </div>
              </>
            )}

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {!forgotMode && mode === 'register' && (
                <div>
                  <label htmlFor="auth-name" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Full name
                  </label>
                  <div className="relative">
                    <UserIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="auth-name"
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Alex Rivera"
                      maxLength={80}
                      required
                      className="w-full pl-9 pr-3 py-2.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                    />
                  </div>
                </div>
              )}

              <div>
                <label htmlFor="auth-email" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Email address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="auth-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    maxLength={120}
                    required
                    className="w-full pl-9 pr-3 py-2.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                  />
                </div>
              </div>

              {!forgotMode && (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="auth-password" className="block text-xs font-medium text-slate-700">
                      Password
                    </label>
                    {mode === 'login' && (
                      <button
                        type="button"
                        onClick={() => {
                          setForgotMode(true);
                          setError(null);
                          setInfoMessage(null);
                        }}
                        className="text-xs font-medium text-emerald-700 hover:text-emerald-800 cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="auth-password"
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="At least 6 characters"
                      minLength={6}
                      required
                      className="w-full pl-9 pr-3 py-2.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium rounded-lg transition-colors flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                <span>
                  {forgotMode
                    ? 'Send reset link'
                    : mode === 'login'
                      ? 'Sign in to ledger'
                      : 'Create account'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>

              {forgotMode && (
                <button
                  type="button"
                  onClick={() => {
                    setForgotMode(false);
                    setError(null);
                    setInfoMessage(null);
                  }}
                  className="w-full py-2 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  Back to User Login
                </button>
              )}
            </form>

            <div className="mt-6 pt-5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                Admin-validated access
              </span>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate('admin-login')}
                  className="font-medium text-slate-700 hover:text-slate-900 transition-colors cursor-pointer"
                >
                  Admin Login
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={onEnterPreview}
                  className="font-medium text-emerald-700 hover:text-emerald-800 transition-colors cursor-pointer"
                >
                  Demo Ledger
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};
