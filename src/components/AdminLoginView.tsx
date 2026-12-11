import React, { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import { ArrowRight, CheckCircle2, Eye, EyeOff, Lock, Mail, ShieldAlert, ShieldCheck, UserPlus } from 'lucide-react';
import { auth, googleProvider } from '../firebase/firebaseConfig';
import {
  checkUserIsAdmin,
  ensureUserProfile,
  recordLoginActivity,
} from '../services/financeService';
import { AppPage } from '../types/finance';
import { isBootstrappedAdminEmail } from '../utils/adminCalculations';
import { mapFirebaseAuthError, UnauthorizedDomainHelper } from './AuthView';

interface AdminLoginViewProps {
  onNavigate: (page: AppPage) => void;
  onAdminAuthenticated: () => void;
  onEnterAdminPreview: () => void;
}

type AdminPanelMode = 'signin' | 'activate' | 'forgot';

function isCredentialMismatchError(err: unknown): boolean {
  const code = (err as { code?: string })?.code ?? '';
  return (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found'
  );
}

export const AdminLoginView: React.FC<AdminLoginViewProps> = ({
  onNavigate,
  onAdminAuthenticated,
  onEnterAdminPreview,
}) => {
  const [adminEmail, setAdminEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [panelMode, setPanelMode] = useState<AdminPanelMode>('signin');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [offerCredentialRecovery, setOfferCredentialRecovery] = useState(false);
  const [unauthorizedHost, setUnauthorizedHost] = useState<string | null>(null);

  const verifyAdminAndEnter = async (userEmail: string) => {
    const currentUser = auth.currentUser;
    if (!currentUser) {
      throw new Error('Authentication session not established.');
    }

    if (isBootstrappedAdminEmail(currentUser.email) && !currentUser.emailVerified) {
      let verificationSent = false;
      try {
        await sendEmailVerification(currentUser);
        verificationSent = true;
      } catch {
        verificationSent = false;
      }
      await recordLoginActivity({
        userId: currentUser.uid,
        username: currentUser.displayName || userEmail.split('@')[0] || 'Admin',
        email: currentUser.email || userEmail,
        loginResult: 'failed',
        failureReason: 'Admin email verification pending',
        accountStatus: 'pending',
        portal: 'admin',
      });
      await signOut(auth);
      throw new Error(
        verificationSent
          ? `Email verification required for administrator access. A verification link was sent to ${currentUser.email}. Verify your email (or sign in with Google) and try again.`
          : `Email verification required for ${currentUser.email}. Check your inbox for the verification link (or sign in with Authorized Google Account) and try again.`
      );
    }

    const isAdmin = await checkUserIsAdmin(currentUser);
    if (!isAdmin) {
      await recordLoginActivity({
        userId: currentUser.uid,
        username: currentUser.displayName || userEmail.split('@')[0] || 'User',
        email: currentUser.email || userEmail,
        loginResult: 'failed',
        failureReason: 'Unauthorized admin portal access attempt',
        accountStatus: 'approved',
        portal: 'admin',
      });
      await signOut(auth);
      throw new Error(
        'Access denied: This account does not have administrator privileges. Use User Login instead.'
      );
    }

    const profile = await ensureUserProfile(currentUser);
    await recordLoginActivity({
      userId: currentUser.uid,
      username: profile.displayName,
      email: profile.email,
      loginResult: 'success',
      failureReason: '',
      accountStatus: profile.status,
      portal: 'admin',
    });

    onAdminAuthenticated();
  };

  const activateAdminAccount = async (trimmedEmail: string, rawPassword: string) => {
    if (!isBootstrappedAdminEmail(trimmedEmail)) {
      setError(
        'Only authorized administrator email addresses can be activated from this portal. Regular users should use Register.'
      );
      return;
    }

    if (rawPassword.length < 6) {
      setError('Administrator password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    setError(null);
    setInfoMessage(null);
    setOfferCredentialRecovery(false);

    try {
      const cred = await createUserWithEmailAndPassword(auth, trimmedEmail, rawPassword);
      await ensureUserProfile(cred.user, trimmedEmail.split('@')[0] || 'Administrator');
      let verificationSent = false;
      try {
        await sendEmailVerification(cred.user);
        verificationSent = true;
      } catch {
        verificationSent = false;
      }
      await recordLoginActivity({
        userId: cred.user.uid,
        username: cred.user.displayName || trimmedEmail.split('@')[0] || 'Admin',
        email: trimmedEmail,
        loginResult: 'failed',
        failureReason: 'Admin account created — awaiting email verification',
        accountStatus: 'pending',
        portal: 'admin',
      });
      await signOut(auth);
      setPanelMode('signin');
      setInfoMessage(
        verificationSent
          ? `Administrator account created for ${trimmedEmail}. A verification email has been sent to your inbox—click the verification link once, then sign in with your password (or use "Sign in with Authorized Google Account" for immediate verified access).`
          : `Administrator account created for ${trimmedEmail}. Verify your email address or use "Sign in with Authorized Google Account" to complete verification and enter the Admin Dashboard.`
      );
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/email-already-in-use') {
        setPanelMode('signin');
        setOfferCredentialRecovery(true);
        setError(
          `${trimmedEmail} already exists in Firebase Authentication (either via Google Sign-In or with a different password). Click "Send Password Reset Link" to set a new password, or use "Sign in with Authorized Google Account".`
        );
      } else {
        setError(mapFirebaseAuthError(err));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const sendAdminReset = async (trimmedEmail: string) => {
    setSubmitting(true);
    setError(null);
    setInfoMessage(null);
    try {
      await sendPasswordResetEmail(auth, trimmedEmail);
      setOfferCredentialRecovery(false);
      setPanelMode('signin');
      setInfoMessage(
        `Password reset link sent to ${trimmedEmail}. Check your administrator inbox (and Spam folder) to set or reset your password.`
      );
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);
    setOfferCredentialRecovery(false);
    setUnauthorizedHost(null);

    const trimmedEmail = adminEmail.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError('Please enter a valid administrator email address.');
      return;
    }

    if (panelMode === 'forgot') {
      await sendAdminReset(trimmedEmail);
      return;
    }

    if (panelMode === 'activate') {
      await activateAdminAccount(trimmedEmail, password);
      return;
    }

    if (password.length < 6) {
      setError('Administrator password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    try {
      await signInWithEmailAndPassword(auth, trimmedEmail, password);
      await verifyAdminAndEnter(trimmedEmail);
    } catch (err) {
      const isAllowlistedAdmin = isBootstrappedAdminEmail(trimmedEmail);
      const isMismatch = isCredentialMismatchError(err);
      const message =
        isAllowlistedAdmin && isMismatch
          ? `Could not sign in as ${trimmedEmail}. This authorized admin account either has not been created in Firebase Authentication yet or currently uses a different password / Google Sign-In.`
          : mapFirebaseAuthError(err);

      if (isAllowlistedAdmin && isMismatch) {
        setOfferCredentialRecovery(true);
      }

      if (!message.startsWith('Access denied:')) {
        await recordLoginActivity({
          userId: 'unauthenticated',
          username: trimmedEmail.split('@')[0] || 'Admin Attempt',
          email: trimmedEmail,
          loginResult: 'failed',
          failureReason: message.slice(0, 160),
          accountStatus: 'unknown',
          portal: 'admin',
        });
      }
      setError(message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdminGoogleSignIn = async () => {
    setError(null);
    setInfoMessage(null);
    setOfferCredentialRecovery(false);
    setUnauthorizedHost(null);
    setSubmitting(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      await verifyAdminAndEnter(cred.user.email || '');
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/unauthorized-domain' && typeof window !== 'undefined') {
        setUnauthorizedHost(window.location.hostname);
      }
      setError(mapFirebaseAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="flex-1 bg-slate-50 py-12 lg:py-16 px-4 sm:px-6 flex items-center justify-center">
      <div className="max-w-4xl w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Security Notice Side Panel */}
        <section className="lg:col-span-5 bg-slate-900 text-white rounded-xl p-8 flex flex-col justify-between space-y-8">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 text-emerald-400 text-xs font-semibold uppercase tracking-wider">
              <ShieldCheck className="w-4 h-4" />
              <span>Restricted Administrator Portal</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight [text-wrap:balance]">
              Meridian Governance &amp; Account Validation
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              Separate authentication gateway for authorized system administrators. Manage user
              approvals, account suspensions, and database-backed login audits.
            </p>
          </div>

          <div className="space-y-3 pt-6 border-t border-slate-800 text-xs text-slate-300">
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>
                Role-based Firestore security rules restrict admin dashboards and audit logs to
                verified administrator accounts only.
              </span>
            </div>
            <div className="pt-2 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onNavigate('login')}
                className="text-slate-300 hover:text-white underline underline-offset-2 cursor-pointer"
              >
                Switch to User Login
              </button>
              <button
                type="button"
                onClick={onEnterAdminPreview}
                className="text-emerald-400 hover:text-emerald-300 font-medium cursor-pointer"
              >
                Preview Admin Dashboard
              </button>
            </div>
          </div>
        </section>

        {/* Admin Auth Form */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col justify-center">
          <div className="mb-6">
            <h2 className="text-xl font-bold text-slate-900">
              {panelMode === 'forgot'
                ? 'Reset Administrator Password'
                : panelMode === 'activate'
                  ? 'First-Time Admin Account Setup'
                  : 'Administrator Sign In'}
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              {panelMode === 'forgot'
                ? 'Enter your administrator email address to receive a password reset link.'
                : panelMode === 'activate'
                  ? 'Create Firebase Authentication credentials for an authorized administrator email and send a one-time verification link.'
                  : 'Authenticate with an authorized administrator email and password.'}
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 leading-relaxed space-y-3"
            >
              <p>{error}</p>
              {unauthorizedHost && <UnauthorizedDomainHelper host={unauthorizedHost} />}
              {offerCredentialRecovery && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void activateAdminAccount(adminEmail.trim(), password)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-slate-900 text-white font-medium hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Activate Admin Account Now</span>
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void sendAdminReset(adminEmail.trim())}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white border border-red-200 text-red-800 font-medium hover:bg-red-100/60 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <span>Send Password Reset Link</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {infoMessage && (
            <div className="mb-5 p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 leading-relaxed flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{infoMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div>
              <label
                htmlFor="admin-email"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Admin email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="admin-email"
                  type="email"
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(e.target.value)}
                  placeholder="admin@meridian-finance.org"
                  maxLength={120}
                  required
                  className="w-full pl-9 pr-3 py-2.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                />
              </div>
            </div>

            {panelMode !== 'forgot' && (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="admin-password"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Password
                  </label>
                  {panelMode === 'signin' && (
                    <button
                      type="button"
                      onClick={() => {
                        setPanelMode('forgot');
                        setError(null);
                        setInfoMessage(null);
                        setOfferCredentialRecovery(false);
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
                    id="admin-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={
                      panelMode === 'activate'
                        ? 'Create password (min 6 characters)'
                        : 'Enter administrator password'
                    }
                    minLength={6}
                    required
                    className="w-full pl-9 pr-10 py-2.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium rounded-lg transition-colors flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              <span>
                {panelMode === 'forgot'
                  ? 'Send Admin Reset Link'
                  : panelMode === 'activate'
                    ? 'Create & Verify Admin Account'
                    : 'Sign in to Admin Portal'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>

            {panelMode !== 'signin' ? (
              <button
                type="button"
                onClick={() => {
                  setPanelMode('signin');
                  setError(null);
                  setInfoMessage(null);
                  setOfferCredentialRecovery(false);
                }}
                className="w-full py-2 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                Back to Admin Login
              </button>
            ) : (
              <>
                <div className="relative my-4 flex items-center">
                  <div className="flex-1 border-t border-slate-200" />
                  <span className="px-3 text-xs text-slate-400">or verify with Google</span>
                  <div className="flex-1 border-t border-slate-200" />
                </div>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleAdminGoogleSignIn}
                  className="w-full py-2.5 px-4 border border-slate-200 rounded-lg bg-white hover:bg-slate-50 text-sm font-medium text-slate-800 flex items-center justify-center gap-2.5 transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <span>Sign in with Authorized Google Account</span>
                </button>

                <div className="pt-3 border-t border-slate-100 text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setPanelMode('activate');
                      setError(null);
                      setInfoMessage(null);
                      setOfferCredentialRecovery(false);
                    }}
                    className="text-xs font-medium text-slate-600 hover:text-slate-900 underline underline-offset-2 cursor-pointer"
                  >
                    First-time admin setup? Activate authorized admin account
                  </button>
                </div>
              </>
            )}
          </form>
        </section>
      </div>
    </main>
  );
};
