import { BarChart3, History } from 'lucide-react';

const TAB_CONFIG = {
  history: {
    icon: History,
    title: 'History',
    message: 'Full Transaction History — Coming in Step 4',
    subtitle:
      'Filter by payment mode, search notes, and review your complete ledger across months.',
  },
  analytics: {
    icon: BarChart3,
    title: 'Analytics',
    message: 'Spending Analytics — Coming in Step 4',
    subtitle:
      'Interactive category breakdowns, monthly spending trends, and CSV/PDF export.',
  },
};

export default function PlaceholderTab({ tab }) {
  const config = TAB_CONFIG[tab] || TAB_CONFIG.history;
  const Icon = config.icon;

  return (
    <div className="animate-screen-enter flex flex-1 flex-col items-center justify-center px-6 py-12 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 text-[#059669] dark:bg-emerald-950/60 dark:text-emerald-400">
        <Icon className="h-8 w-8" aria-hidden="true" />
      </div>

      <h2 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">
        {config.title}
      </h2>

      <p className="mt-2 rounded-2xl border border-emerald-200/80 bg-emerald-50/70 px-4 py-3 text-sm font-semibold text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200">
        {config.message}
      </p>

      <p className="mt-3 max-w-xs text-xs leading-relaxed text-slate-500 dark:text-slate-400">
        {config.subtitle}
      </p>
    </div>
  );
}
