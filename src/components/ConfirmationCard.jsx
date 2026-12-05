import { CheckCircle2, LogOut } from 'lucide-react';
import { getCurrencySummary } from '../data/currencies';
import ThemeToggle from './ThemeToggle';
import WalletBadge from './WalletBadge';

export default function ConfirmationCard({
  theme,
  onToggleTheme,
  user,
  onLogout,
}) {
  const primaryLabel = getCurrencySummary(user.primaryCurrency);
  const secondaryLabel = getCurrencySummary(user.secondaryCurrency);

  return (
    <div className="animate-screen-enter flex flex-1 flex-col">
      {/* Top Bar with Theme Toggle at top-right */}
      <div className="flex items-center justify-end px-5 pt-5 sm:px-7 sm:pt-6">
        <ThemeToggle theme={theme} onToggle={onToggleTheme} />
      </div>

      {/* Confirmation Content */}
      <div className="flex flex-1 flex-col justify-center px-6 pt-4 pb-8 text-center sm:px-8">
        <div className="mx-auto mb-5 flex flex-col items-center">
          <div className="relative">
            <WalletBadge />
            <span className="absolute -right-1.5 -bottom-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-white shadow-sm dark:bg-slate-900">
              <CheckCircle2
                className="h-6 w-6 text-[#059669] dark:text-emerald-400"
                aria-hidden="true"
              />
            </span>
          </div>
        </div>

        <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
          SA EXPENCE TRACKER
        </h1>

        <p className="mt-3 rounded-2xl border border-emerald-200 bg-emerald-50/80 px-4 py-3.5 text-sm leading-relaxed font-medium text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200">
          Welcome to SA EXPENCE TRACKER! Account ready (Primary:{' '}
          {user.primaryCurrency}, Secondary: {user.secondaryCurrency}) — Dashboard
          coming in Step 2
        </p>

        {/* Saved Profile Summary */}
        <div className="mt-5 space-y-2.5 rounded-2xl border border-slate-200 bg-slate-50/80 p-4 text-left text-sm dark:border-slate-800 dark:bg-slate-800/50">
          <div className="flex items-center justify-between gap-3">
            <span className="text-slate-500 dark:text-slate-400">Name</span>
            <span className="truncate font-semibold text-slate-900 dark:text-white">
              {user.name}
            </span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-slate-500 dark:text-slate-400">Email</span>
            <span className="truncate font-medium text-slate-800 dark:text-slate-200">
              {user.email}
            </span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-slate-500 dark:text-slate-400">Primary</span>
            <span className="truncate font-medium text-[#059669] dark:text-emerald-400">
              {primaryLabel}
            </span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-slate-500 dark:text-slate-400">
              Secondary
            </span>
            <span className="truncate font-medium text-slate-800 dark:text-slate-200">
              {secondaryLabel}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="mt-6 inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#059669] px-5 text-base font-semibold text-white shadow-md shadow-emerald-600/20 transition hover:bg-emerald-700 active:scale-[0.99] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#059669] focus-visible:ring-offset-2 dark:shadow-emerald-950/50 dark:focus-visible:ring-offset-slate-900"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          <span>Logout / Back</span>
        </button>
      </div>
    </div>
  );
}
