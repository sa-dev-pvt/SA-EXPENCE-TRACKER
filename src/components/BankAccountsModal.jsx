import { useEffect } from 'react';
import { X } from 'lucide-react';
import BankAccountsEditor from './BankAccountsEditor';
import ThemeToggle from './ThemeToggle';

export default function BankAccountsModal({
  isOpen,
  onClose,
  theme,
  onToggleTheme,
  slotLabel,
  currencyCode,
  bankAccounts,
  slotUsage,
  onSave,
}) {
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
      aria-labelledby="bank-accounts-modal-title"
      className="fixed inset-0 z-50 flex w-full max-w-full items-end justify-center overflow-x-hidden bg-slate-950/55 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="animate-screen-enter box-border relative flex max-h-[92dvh] w-full max-w-full flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-2xl sm:max-h-[min(780px,calc(100dvh-3rem))] sm:max-w-[440px] sm:rounded-3xl dark:border-slate-800 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="box-border flex w-full max-w-full shrink-0 items-center justify-between gap-2 border-b border-slate-100 px-4 py-3.5 sm:px-5 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close bank accounts modal"
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>

          <h2
            id="bank-accounts-modal-title"
            className="min-w-0 truncate text-base font-bold tracking-tight text-slate-900 dark:text-white"
          >
            {slotLabel} Bank Accounts
          </h2>

          <ThemeToggle theme={theme} onToggle={onToggleTheme} />
        </div>

        <div className="box-border min-w-0 w-full max-w-full flex-1 overflow-x-hidden overflow-y-auto px-4 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-5">
          <p className="mb-3 text-xs text-slate-500 dark:text-slate-400">
            Customize up to 3 bank accounts for {slotLabel} alongside Wallet
            (By Hand).
          </p>

          <BankAccountsEditor
            key={`${currencyCode}-${JSON.stringify(bankAccounts)}`}
            bankAccounts={bankAccounts}
            currencyCode={currencyCode}
            idPrefix={`modal-${currencyCode}`}
            slotUsage={slotUsage}
            compact
            onSave={(nextBanks) => {
              onSave(nextBanks);
              onClose();
            }}
          />
        </div>
      </div>
    </div>
  );
}
