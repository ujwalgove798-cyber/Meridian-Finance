import React, { useState } from 'react';
import {
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import { ArrowRight, CheckCircle2, Eye, EyeOff, Lock, Mail, ShieldAlert, ShieldCheck } from 'lucide-react';
import { auth, googleProvider } from '../firebase/firebaseConfig';
import {
  checkUserIsAdmin,
  ensureUserProfile,
  recordLoginActivity,
} from '../services/financeService';
import { AppPage } from '../types/finance';
import { mapFirebaseAuthError } from './AuthView';

interface AdminLoginViewProps {
  onNavigate: (page: AppPage) => void;
  onAdminAuthenticated: () => void;
  onEnterAdminPreview: () => void;
}

export const AdminLoginView: React.FC<AdminLoginViewProps> = ({
  onNavigate,
  onAdminAuthenticated,
  onEnterAdminPreview,
}) => {
  const [adminEmail, setAdminEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [forgotMode, setForgotMode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const verifyAdminAndEnter = async (userEmail: string) => {
    const currentUser = auth.currentUser;
    if (!currentUser) {
      throw new Error('Authentication session not established.');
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);

    const trimmedEmail = adminEmail.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError('Please enter a valid administrator email address.');
      return;
    }

    if (forgotMode) {
      setSubmitting(true);
      try {
        await sendPasswordResetEmail(auth, trimmedEmail);
        setInfoMessage(
          'Password reset link sent. Check your administrator inbox to reset your password.'
        );
      } catch (err) {
        setError(mapFirebaseAuthError(err));
      } finally {
        setSubmitting(false);
      }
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
      const message = mapFirebaseAuthError(err);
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
    setSubmitting(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      await verifyAdminAndEnter(cred.user.email || '');
    } catch (err) {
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
              {forgotMode ? 'Reset Administrator Password' : 'Administrator Sign In'}
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              {forgotMode
                ? 'Enter your administrator email address to receive a password reset link.'
                : 'Authenticate with an authorized administrator email and password.'}
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 leading-relaxed"
            >
              {error}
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

            {!forgotMode && (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="admin-password"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Password
                  </label>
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
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="admin-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter administrator password"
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
              <span>{forgotMode ? 'Send Admin Reset Link' : 'Sign in to Admin Portal'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            {forgotMode ? (
              <button
                type="button"
                onClick={() => {
                  setForgotMode(false);
                  setError(null);
                  setInfoMessage(null);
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
              </>
            )}
          </form>
        </section>
      </div>
    </main>
  );
};
