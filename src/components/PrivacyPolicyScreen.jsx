import {
  ArrowLeft,
  Database,
  Mail,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import ThemeToggle from './ThemeToggle';
import WalletBadge from './WalletBadge';

export default function PrivacyPolicyScreen({
  theme,
  onToggleTheme,
  onBackToApp,
}) {
  return (
    <div className="animate-screen-enter flex flex-1 flex-col">
      {/* Sticky Top Navigation Header */}
      <header className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-slate-100 bg-white/95 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 backdrop-blur-sm sm:px-5 dark:border-slate-800 dark:bg-slate-900/95">
        <button
          type="button"
          onClick={onBackToApp}
          className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 dark:hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to App</span>
        </button>

        <ThemeToggle theme={theme} onToggle={onToggleTheme} />
      </header>

      {/* Policy Content */}
      <div className="flex-1 space-y-4 overflow-y-auto px-4 pt-5 pb-8 sm:px-5">
        {/* Title Hero Card */}
        <section className="rounded-2xl border border-emerald-200/80 bg-emerald-50/60 p-4 dark:border-emerald-900/60 dark:bg-emerald-950/30">
          <div className="flex items-center gap-3">
            <WalletBadge compact />
            <div className="min-w-0">
              <h1 className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
                Privacy Policy
              </h1>
              <p className="text-xs font-semibold text-[#059669] dark:text-emerald-400">
                SA EXPENCE TRACKER • SA Dev
              </p>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2 border-t border-emerald-200/60 pt-3 text-[11px] dark:border-emerald-900/50">
            <div>
              <span className="block font-medium text-slate-500 dark:text-slate-400">
                Developer
              </span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                SA Dev
              </span>
            </div>
            <div>
              <span className="block font-medium text-slate-500 dark:text-slate-400">
                Effective Date
              </span>
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                December 2026
              </span>
            </div>
            <div className="col-span-2">
              <span className="block font-medium text-slate-500 dark:text-slate-400">
                Contact Email
              </span>
              <a
                href="mailto:sa.dev.pvt@gmail.com"
                className="font-semibold text-[#059669] hover:underline dark:text-emerald-400"
              >
                sa.dev.pvt@gmail.com
              </a>
            </div>
          </div>
        </section>

        {/* Section 1: Information We Collect */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-800/50">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-emerald-50 text-[#059669] dark:bg-emerald-950/60 dark:text-emerald-400">
              <Mail className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              1. Information We Collect
            </h2>
          </div>
          <p className="mt-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            When you create an account or use SA EXPENCE TRACKER, we collect only
            the information necessary to run your personal tracker:
          </p>
          <ul className="mt-2 list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            <li>
              <strong className="font-semibold text-slate-800 dark:text-slate-100">
                Account Email Address:
              </strong>{' '}
              Used for account creation, sign-in authentication, password
              recovery, and 6-digit OTP email verification.
            </li>
            <li>
              <strong className="font-semibold text-slate-800 dark:text-slate-100">
                User-Entered Financial Records:
              </strong>{' '}
              Income, expenses, custom categories, Bank &amp; Wallet (By Hand)
              pocket balances, internal transfers, notes, and currency display
              preferences that you voluntarily enter.
            </li>
          </ul>
        </section>

        {/* Section 2: How We Use & Store Data */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-800/50">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-950/60 dark:text-sky-400">
              <Database className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              2. How We Use &amp; Store Data
            </h2>
          </div>
          <ul className="mt-2.5 list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            <li>
              Your data is used solely to provide personal expense tracking,
              Bank and Wallet balance summaries, multi-currency analytics, and
              on-demand PDF or Excel financial statement exports.
            </li>
            <li>
              <strong className="font-semibold text-slate-800 dark:text-slate-100">
                Cloud Storage:
              </strong>{' '}
              Account data and synced financial records are stored securely via
              Supabase over encrypted HTTPS/TLS connections with Row Level
              Security so only your authenticated account can access your
              records.
            </li>
            <li>
              <strong className="font-semibold text-slate-800 dark:text-slate-100">
                Local Device Storage:
              </strong>{' '}
              Browser{' '}
              <code className="rounded bg-slate-100 px-1 py-0.5 text-[11px] dark:bg-slate-700">
                localStorage
              </code>{' '}
              and service worker caching are used solely to display your cached
              balances offline and queue pending offline entries for automatic
              sync when internet access returns.
            </li>
          </ul>
        </section>

        {/* Section 3: No Ads or Data Selling */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-800/50">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-emerald-50 text-[#059669] dark:bg-emerald-950/60 dark:text-emerald-400">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              3. No Ads or Data Selling
            </h2>
          </div>
          <p className="mt-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            SA EXPENCE TRACKER contains{' '}
            <strong className="font-semibold text-slate-800 dark:text-slate-100">
              no third-party advertisements
            </strong>{' '}
            and{' '}
            <strong className="font-semibold text-slate-800 dark:text-slate-100">
              never sells, rents, trades, or shares
            </strong>{' '}
            your personal information or financial records with third parties,
            advertisers, or data brokers.
          </p>
        </section>

        {/* Section 4: Data & Account Deletion */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-800/50">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              4. Data &amp; Account Deletion
            </h2>
          </div>
          <ul className="mt-2.5 list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            <li>
              <strong className="font-semibold text-slate-800 dark:text-slate-100">
                Instant Financial Data Erasure:
              </strong>{' '}
              You can permanently erase all your recorded income, expenses,
              transfers, and custom categories immediately inside the app via{' '}
              <strong className="font-semibold text-slate-800 dark:text-slate-100">
                Settings &rarr; Clear All Data
              </strong>
              .
            </li>
            <li>
              <strong className="font-semibold text-slate-800 dark:text-slate-100">
                Full Account Deletion:
              </strong>{' '}
              You may request permanent deletion of your account and associated
              email address at any time by emailing{' '}
              <a
                href="mailto:sa.dev.pvt@gmail.com?subject=SA%20Expence%20Tracker%20-%20Account%20Deletion%20Request"
                className="font-semibold text-[#059669] hover:underline dark:text-emerald-400"
              >
                sa.dev.pvt@gmail.com
              </a>
              . Requests are processed promptly and all associated user records
              are permanently removed.
            </li>
          </ul>
        </section>

        {/* Contact / Changes Footer Card */}
        <section className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/30">
          <div className="flex items-center gap-2">
            <Sparkles
              className="h-3.5 w-3.5 text-[#059669] dark:text-emerald-400"
              aria-hidden="true"
            />
            <h2 className="text-xs font-bold text-slate-800 dark:text-slate-100">
              Questions or Contact
            </h2>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            For any privacy questions or deletion requests, contact{' '}
            <strong className="font-semibold text-slate-800 dark:text-slate-100">
              SA Dev
            </strong>{' '}
            at{' '}
            <a
              href="mailto:sa.dev.pvt@gmail.com"
              className="font-semibold text-[#059669] hover:underline dark:text-emerald-400"
            >
              sa.dev.pvt@gmail.com
            </a>
            .
          </p>
        </section>

        <footer className="pt-2 text-center">
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            SA Expence Tracker • v1.1.0
          </p>
          <p className="mt-0.5 text-[11px] font-medium text-slate-400 dark:text-slate-500">
            Powered by SA Dev
          </p>
        </footer>
      </div>
    </div>
  );
}
