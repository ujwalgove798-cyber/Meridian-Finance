import React, { useState } from 'react';
import { LogOut, Menu, Shield, X } from 'lucide-react';
import { AppPage } from '../types/finance';

interface TopNavProps {
  currentPage: AppPage;
  onNavigate: (page: AppPage) => void;
  isAuthenticatedUser: boolean;
  isAuthenticatedAdmin: boolean;
  isPreviewUser: boolean;
  isPreviewAdmin: boolean;
  userLabel?: string;
  onSignOut: () => void;
}

export const TopNav: React.FC<TopNavProps> = ({
  currentPage,
  onNavigate,
  isAuthenticatedUser,
  isAuthenticatedAdmin,
  isPreviewUser,
  isPreviewAdmin,
  userLabel,
  onSignOut,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isUserSession = isAuthenticatedUser || isPreviewUser;
  const isAdminSession = isAuthenticatedAdmin || isPreviewAdmin;

  const handleNav = (page: AppPage) => {
    setMobileMenuOpen(false);
    onNavigate(page);
  };

  const navItems: { page: AppPage; label: string }[] = [
    { page: 'home', label: 'Home' },
    {
      page: isAdminSession ? 'admin-dashboard' : 'dashboard',
      label: isAdminSession ? 'Admin Dashboard' : 'Dashboard',
    },
    { page: 'about', label: 'About Us' },
    ...(!isAdminSession ? [{ page: 'admin-login' as AppPage, label: 'Admin Login' }] : []),
    ...(!isUserSession && !isAdminSession
      ? [
          { page: 'login' as AppPage, label: 'User Login' },
          { page: 'register' as AppPage, label: 'Register' },
        ]
      : []),
  ];

  return (
    <header className="sticky top-0 z-40 w-full bg-white border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="text-base sm:text-lg font-bold tracking-tight text-slate-900 font-display whitespace-nowrap shrink-0 cursor-pointer text-left"
        >
          Meridian Expense Tracker
        </button>

        <nav className="hidden lg:flex items-center gap-6" aria-label="Site navigation">
          {navItems.map((item) => {
            const active =
              currentPage === item.page ||
              (item.page === 'dashboard' && currentPage === 'dashboard') ||
              (item.page === 'admin-dashboard' && currentPage === 'admin-dashboard');
            return (
              <button
                key={item.page}
                type="button"
                onClick={() => handleNav(item.page)}
                aria-current={active ? 'page' : undefined}
                className={`text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer py-1 border-b-2 ${
                  active
                    ? 'text-slate-900 border-emerald-600'
                    : 'text-slate-600 border-transparent hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="hidden lg:flex items-center gap-3 shrink-0">
          {isAdminSession ? (
            <>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 whitespace-nowrap">
                <Shield className="w-3.5 h-3.5 text-emerald-700" />
                {isPreviewAdmin ? 'Admin Demo' : userLabel || 'Administrator'}
              </span>
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Admin Logout</span>
              </button>
            </>
          ) : isUserSession ? (
            <>
              <span className="text-xs font-medium text-slate-600 max-w-[160px] truncate">
                {isPreviewUser ? 'Demo Ledger' : userLabel}
              </span>
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{isPreviewUser ? 'Exit Preview' : 'Sign out'}</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => handleNav('register')}
              className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Get Started
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          aria-expanded={mobileMenuOpen}
          aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          className="lg:hidden p-2 rounded-lg text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
        >
          {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1">
          {navItems.map((item) => {
            const active = currentPage === item.page;
            return (
              <button
                key={item.page}
                type="button"
                onClick={() => handleNav(item.page)}
                className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                  active ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          {(isAdminSession || isUserSession) && (
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onSignOut();
              }}
              className="w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
            >
              {isAdminSession ? 'Admin Logout' : isPreviewUser ? 'Exit Preview' : 'Sign out'}
            </button>
          )}
        </div>
      )}
    </header>
  );
};
