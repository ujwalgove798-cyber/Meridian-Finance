import React from 'react';
import {
  ArrowLeftRight,
  Home,
  Info,
  LayoutDashboard,
  LogOut,
  PieChart,
  User as UserIcon,
} from 'lucide-react';
import { AppPage } from '../types/finance';

export type WorkspaceTab = 'overview' | 'transactions' | 'budgets' | 'account';

interface SidebarProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  onNavigatePage: (page: AppPage) => void;
  userName: string;
  userEmail: string;
  isPreview: boolean;
  onSignOut: () => void;
}

const NAV_ITEMS: { id: WorkspaceTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'transactions', label: 'Transactions', icon: ArrowLeftRight },
  { id: 'budgets', label: 'Budgets', icon: PieChart },
  { id: 'account', label: 'Account', icon: UserIcon },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  onNavigatePage,
  userName,
  userEmail,
  isPreview,
  onSignOut,
}) => {
  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-white border-r border-slate-200 min-h-screen justify-between">
        <div>
          <div className="px-6 py-5 border-b border-slate-200">
            <button
              type="button"
              onClick={() => onNavigatePage('home')}
              className="text-base font-bold tracking-tight text-slate-900 font-display whitespace-nowrap cursor-pointer text-left"
            >
              Meridian Expense Tracker
            </button>
          </div>

          <nav className="p-4 space-y-1" aria-label="Dashboard navigation">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}

            <div className="pt-4 mt-4 border-t border-slate-200 space-y-1">
              <button
                type="button"
                onClick={() => onNavigatePage('home')}
                className="w-full flex items-center gap-3 px-3.5 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <Home className="w-4 h-4 shrink-0" />
                <span>Home</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigatePage('about')}
                className="w-full flex items-center gap-3 px-3.5 py-2 text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <Info className="w-4 h-4 shrink-0" />
                <span>About Us</span>
              </button>
            </div>
          </nav>
        </div>

        <div className="p-4 border-t border-slate-200 space-y-3">
          <div className="px-2">
            <p className="text-sm font-medium text-slate-900 truncate">{userName}</p>
            <p className="text-xs text-slate-500 truncate">
              {isPreview ? 'Sample Preview Mode' : userEmail}
            </p>
          </div>
          <button
            type="button"
            onClick={onSignOut}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            <span>{isPreview ? 'Exit Preview' : 'Sign out'}</span>
          </button>
        </div>
      </aside>

      {/* Mobile Bottom Navigation (kept compact under 15% mobile height) */}
      <nav
        aria-label="Mobile dashboard navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200 px-2 py-1.5 flex items-center justify-around"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              aria-current={active ? 'page' : undefined}
              className={`flex flex-col items-center justify-center gap-1 px-3 py-1.5 rounded-lg text-[11px] font-medium min-h-[44px] min-w-[64px] transition-colors cursor-pointer ${
                active ? 'text-emerald-700 bg-emerald-50' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="whitespace-nowrap">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
};
