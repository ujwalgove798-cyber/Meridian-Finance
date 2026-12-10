import React, { useEffect, useState } from 'react';
import { CheckCircle2, LogOut, ShieldCheck } from 'lucide-react';
import { CURRENCY_OPTIONS, CurrencyCode, UserProfile } from '../types/finance';

interface AccountViewProps {
  profile: UserProfile;
  isPreview: boolean;
  onSaveSettings: (updates: {
    displayName: string;
    currency: CurrencyCode;
    monthlySavingsGoal: number;
  }) => Promise<void>;
  onSignOut: () => void;
}

export const AccountView: React.FC<AccountViewProps> = ({
  profile,
  isPreview,
  onSaveSettings,
  onSignOut,
}) => {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [currency, setCurrency] = useState<CurrencyCode>(profile.currency);
  const [monthlySavingsGoal, setMonthlySavingsGoal] = useState(String(profile.monthlySavingsGoal));
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setDisplayName(profile.displayName);
    setCurrency(profile.currency);
    setMonthlySavingsGoal(String(profile.monthlySavingsGoal));
  }, [profile]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedNotice(false);

    const trimmedName = displayName.trim();
    const goalNum = Number(monthlySavingsGoal);

    if (!trimmedName || trimmedName.length > 80) {
      setError('Display name must be between 1 and 80 characters.');
      return;
    }
    if (!Number.isFinite(goalNum) || goalNum < 0 || goalNum > 100000000) {
      setError('Monthly savings goal must be 0 or greater.');
      return;
    }

    setSaving(true);
    try {
      await onSaveSettings({
        displayName: trimmedName,
        currency,
        monthlySavingsGoal: goalNum,
      });
      setSavedNotice(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <h2 className="text-base font-semibold text-slate-900">Account &amp; Preferences</h2>
        <p className="text-xs text-slate-500 mt-0.5 mb-6">
          Manage how figures are displayed across your personal ledger.
        </p>

        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          {error && (
            <div role="alert" className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          {savedNotice && (
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Preferences saved.</span>
            </div>
          )}

          <div>
            <label htmlFor="acc-name" className="block text-xs font-medium text-slate-700 mb-1.5">
              Display name
            </label>
            <input
              id="acc-name"
              type="text"
              maxLength={80}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
            />
          </div>

          <div>
            <label htmlFor="acc-email" className="block text-xs font-medium text-slate-700 mb-1.5">
              Account email
            </label>
            <input
              id="acc-email"
              type="email"
              value={profile.email}
              disabled
              className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-500 cursor-not-allowed"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="acc-currency" className="block text-xs font-medium text-slate-700 mb-1.5">
                Display currency
              </label>
              <select
                id="acc-currency"
                value={currency}
                onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              >
                {CURRENCY_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="acc-goal" className="block text-xs font-medium text-slate-700 mb-1.5">
                Monthly savings target
              </label>
              <input
                id="acc-goal"
                type="number"
                min="0"
                step="50"
                value={monthlySavingsGoal}
                onChange={(e) => setMonthlySavingsGoal(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-white border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              />
            </div>
          </div>

          <div className="pt-2 flex items-center justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2.5 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save preferences'}
            </button>
          </div>
        </form>
      </section>

      <section className="bg-white border border-slate-200 rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>{isPreview ? 'Sample Preview Session' : 'Private Firebase Session'}</span>
          </div>
          <p className="text-xs text-slate-500">
            {isPreview
              ? 'Changes in preview mode stay in your current browser session. Sign in to sync with Cloud Firestore.'
              : 'Your transactions and budgets are stored strictly under your user ID in Cloud Firestore.'}
          </p>
        </div>

        <button
          type="button"
          onClick={onSignOut}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>{isPreview ? 'Exit Preview' : 'Sign out'}</span>
        </button>
      </section>
    </div>
  );
};
