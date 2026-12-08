import { useEffect } from 'react';
import {
  CircleQuestionMark,
  Coins,
  FileSpreadsheet,
  Landmark,
  Mail,
  RefreshCw,
  X,
} from 'lucide-react';

const GUIDE_SECTIONS = [
  {
    id: 'accounts-transfers',
    title: 'Bank Accounts & Wallet (By Hand)',
    icon: Landmark,
    description:
      'Customize up to 2 bank accounts (name & details) alongside Wallet (By Hand) for each currency in Settings or from your wallet cards. Use Transfer to move money between your bank accounts and cash wallet without inflating your Income or Expense totals.',
  },
  {
    id: 'currency-modes',
    title: 'Single & Dual Currency Mode',
    icon: Coins,
    description:
      'Switch between Single Currency (e.g., INR) and Dual Currency (e.g., KWD + INR) anytime under Currency Preferences in Settings. Each currency keeps its own separate totals, pockets, and bank accounts.',
  },
  {
    id: 'offline-sync',
    title: 'Offline Mode & Auto-Sync',
    icon: RefreshCw,
    description:
      'Transactions added, edited, or deleted while offline are safely saved locally on your device. As soon as your internet connection returns, pending changes automatically sync to the cloud.',
  },
  {
    id: 'export-statements',
    title: 'PDF & Excel Statements',
    icon: FileSpreadsheet,
    description:
      'Open Export Financial Report in Settings to download formatted Excel (.xlsx) workbooks or PDF (.pdf) statements. Choose the current month or all transactions, with currency-separated sheets and summaries.',
  },
];

export default function HelpGuideModal({ isOpen, onClose }) {
  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="help-guide-modal-title"
      className="fixed inset-0 z-50 flex w-full max-w-full items-end justify-center overflow-x-hidden bg-slate-950/55 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="animate-screen-enter relative box-border flex max-h-[92dvh] w-full max-w-full flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-2xl sm:max-h-[min(780px,calc(100dvh-3rem))] sm:max-w-[440px] sm:rounded-3xl dark:border-slate-800 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="box-border flex w-full max-w-full shrink-0 items-center justify-between gap-3 border-b border-slate-100 px-4 py-3.5 sm:px-5 dark:border-slate-800">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#059669] dark:bg-emerald-950/60 dark:text-emerald-400">
              <CircleQuestionMark className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2
                id="help-guide-modal-title"
                className="truncate text-base font-bold tracking-tight text-slate-900 dark:text-white"
              >
                Help &amp; Guide
              </h2>
              <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                Quick guide to SA EXPENCE TRACKER
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close help and guide modal"
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Guide Content */}
        <div className="box-border w-full min-w-0 max-w-full flex-1 space-y-3 overflow-x-hidden overflow-y-auto px-4 py-4 sm:px-5">
          {GUIDE_SECTIONS.map((section) => {
            const Icon = section.icon;
            return (
              <section
                key={section.id}
                className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/50"
              >
                <div className="flex items-center gap-2.5">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-emerald-100/80 text-[#059669] dark:bg-emerald-950/70 dark:text-emerald-400">
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                    {section.title}
                  </h3>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {section.description}
                </p>
              </section>
            );
          })}

          {/* Support & Feedback */}
          <section className="rounded-2xl border border-emerald-200/80 bg-emerald-50/60 p-3.5 dark:border-emerald-900/60 dark:bg-emerald-950/30">
            <div className="flex items-center gap-2.5">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-[#059669] dark:bg-emerald-950 dark:text-emerald-400">
                <Mail className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                Support &amp; Feedback
              </h3>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              Need help or have feedback? Contact us at{' '}
              <a
                href="mailto:sa.dev.pvt@gmail.com"
                className="font-semibold text-[#059669] underline-offset-2 hover:underline dark:text-emerald-400"
              >
                sa.dev.pvt@gmail.com
              </a>
            </p>
          </section>
        </div>

        {/* Footer Close Action */}
        <div className="box-border shrink-0 border-t border-slate-100 bg-white px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-5 dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={onClose}
            className="flex h-11 w-full cursor-pointer items-center justify-center rounded-full bg-[#059669] text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-700 active:scale-[0.99]"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
