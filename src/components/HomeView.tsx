import React from 'react';
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Lock,
  PieChart,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { AppPage } from '../types/finance';

interface HomeViewProps {
  onNavigate: (page: AppPage) => void;
  onEnterUserPreview: () => void;
  onEnterAdminPreview: () => void;
  isApprovedUser: boolean;
  isAdmin: boolean;
}

export const HomeView: React.FC<HomeViewProps> = ({
  onNavigate,
  onEnterUserPreview,
  onEnterAdminPreview,
  isApprovedUser,
  isAdmin,
}) => {
  return (
    <main className="flex-1 bg-slate-50">
      {/* Hero Section */}
      <section className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <p className="text-xs sm:text-sm font-medium text-emerald-700">
              Meridian Expense Tracker · Cloud Firestore Ledger &amp; Governance
            </p>
            <h1 className="text-3xl sm:text-5xl font-bold text-slate-900 tracking-tight leading-[1.12] [text-wrap:balance]">
              Complete clarity over expenses, budgets, and verified account access.
            </h1>
            <p className="text-base text-slate-600 leading-relaxed max-w-2xl">
              Meridian Expense Tracker helps individuals record daily income and expenses, enforce
              monthly category budgets, and review real-time financial analytics—backed by
              administrator account approval and full login audit visibility.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              {isAdmin ? (
                <button
                  type="button"
                  onClick={() => onNavigate('admin-dashboard')}
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Open Admin Dashboard</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : isApprovedUser ? (
                <button
                  type="button"
                  onClick={() => onNavigate('dashboard')}
                  className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Open Your Dashboard</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => onNavigate('register')}
                    className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Create Account</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('login')}
                    className="px-5 py-3 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    User Login
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={onEnterUserPreview}
                className="px-4 py-3 text-sm font-medium text-emerald-700 hover:text-emerald-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Preview Demo Workspace
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 bg-slate-50 border border-slate-200 rounded-xl p-6 sm:p-8 space-y-6">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Controlled Access Lifecycle
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Every registration moves through a verified approval gate before financial data
                access begins.
              </p>
            </div>

            <div className="space-y-4">
              <div className="flex items-start gap-3 pb-4 border-b border-slate-200">
                <span className="text-xs font-mono font-semibold text-slate-500 pt-0.5">01</span>
                <div>
                  <p className="text-sm font-semibold text-slate-900">User Registration</p>
                  <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                    New accounts are created in Firebase Authentication and initialized with Pending
                    status in Cloud Firestore.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 pb-4 border-b border-slate-200">
                <span className="text-xs font-mono font-semibold text-slate-500 pt-0.5">02</span>
                <div>
                  <p className="text-sm font-semibold text-slate-900">Administrator Review</p>
                  <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                    Authorized admins inspect registrations in the Admin Portal and approve, reject,
                    suspend, or reactivate accounts with full audit logging.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <span className="text-xs font-mono font-semibold text-emerald-700 pt-0.5">03</span>
                <div>
                  <p className="text-sm font-semibold text-slate-900">Isolated Personal Ledger</p>
                  <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                    Approved users manage transactions, category budgets, and analytics isolated
                    strictly under their own user document tree.
                  </p>
                </div>
              </div>
            </div>

            <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => onNavigate('admin-login')}
                className="text-xs font-medium text-slate-700 hover:text-slate-900 transition-colors cursor-pointer"
              >
                Administrator Portal →
              </button>
              <button
                type="button"
                onClick={onEnterAdminPreview}
                className="text-xs font-medium text-emerald-700 hover:text-emerald-800 transition-colors cursor-pointer"
              >
                Preview Admin Dashboard
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Core Capabilities */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-16 space-y-8">
        <div className="max-w-2xl">
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
            Built for daily clarity and institutional-grade governance
          </h2>
          <p className="text-sm text-slate-600 mt-2">
            Designed by the AMC Engineering College team to unify personal expense management with
            role-based security and auditability.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-2.5">
            <BarChart3 className="w-5 h-5 text-emerald-700" />
            <h3 className="text-base font-semibold text-slate-900">Real-Time Cashflow Analytics</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Net balance, savings rate, monthly cashflow comparisons, and top category breakdowns
              update live from Firestore records.
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-2.5">
            <PieChart className="w-5 h-5 text-emerald-700" />
            <h3 className="text-base font-semibold text-slate-900">Category Budget Enforcement</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Assign monthly caps per category and monitor on-track, near-limit, and over-budget
              indicators with zero manual spreadsheet work.
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-2.5">
            <ShieldCheck className="w-5 h-5 text-emerald-700" />
            <h3 className="text-base font-semibold text-slate-900">Role-Based Admin Oversight</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Dedicated Admin authentication, approval workflow, user status controls, and
              database-backed login activity tracking.
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-2.5">
            <Lock className="w-5 h-5 text-emerald-700" />
            <h3 className="text-base font-semibold text-slate-900">Strict Data Isolation</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Firestore Security Rules ensure financial transactions and budgets remain accessible
              only to their authenticated, approved owner.
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-2.5">
            <CheckCircle2 className="w-5 h-5 text-emerald-700" />
            <h3 className="text-base font-semibold text-slate-900">Audit Trail &amp; Login Logs</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Every successful and failed sign-in attempt as well as every admin status decision is
              recorded with timestamps and never exposes passwords.
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-2.5">
            <Users className="w-5 h-5 text-emerald-700" />
            <h3 className="text-base font-semibold text-slate-900">Academic Project Showcase</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Developed at AMC Engineering College, Bengaluru under Prof. Parthasarathy PV.{' '}
              <button
                type="button"
                onClick={() => onNavigate('about')}
                className="font-medium text-emerald-700 hover:text-emerald-800 underline underline-offset-2 cursor-pointer"
              >
                Meet the team
              </button>
              .
            </p>
          </div>
        </div>
      </section>
    </main>
  );
};
