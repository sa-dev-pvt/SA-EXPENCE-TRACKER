import { Clock, Landmark, Wallet } from 'lucide-react';
import {
  getPocketNameById,
  getTransferSummaryLabels,
} from '../data/bankAccounts';
import { resolveCategoryMeta } from '../data/categories';
import { formatCurrencyValue } from '../data/currencies';
import { isOfflineTempId } from '../data/offlineStore';
import {
  resolveTransactionNote,
  resolveTransactionPocket,
} from '../data/transactions';
import { formatDisplayDate } from '../utils/dateUtils';

const MODE_BADGE_STYLES = {
  Card: 'bg-sky-50 text-sky-700 border-sky-200/80 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800/60',
  Bank: 'bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/60',
  Cash: 'bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/60',
  UPI: 'bg-violet-50 text-violet-700 border-violet-200/80 dark:bg-violet-950/50 dark:text-violet-300 dark:border-violet-800/60',
  Transfer:
    'bg-sky-50 text-sky-700 border-sky-200/80 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800/60',
};

export default function TransactionRow({
  transaction,
  customCategories,
  bankAccounts,
  onSelect,
  compact = false,
}) {
  const { type, category, paymentMode, amount, currency, date } =
    transaction;
  const isIncome = type === 'income';
  const isTransfer = type === 'transfer';
  const isPendingSync =
    transaction.syncStatus === 'pending' || isOfflineTempId(transaction.id);
  const pocket = resolveTransactionPocket(transaction, bankAccounts);
  const pocketLabel = isTransfer
    ? getTransferSummaryLabels(transaction, bankAccounts, { shortWallet: true })
        .summary
    : getPocketNameById(pocket, bankAccounts, { shortWallet: true });
  const categoryMeta = resolveCategoryMeta(category, type, customCategories);
  const CategoryIcon = categoryMeta.IconComponent;
  const modeStyle =
    MODE_BADGE_STYLES[paymentMode] ||
    'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';

  const displayTitle = isTransfer ? 'Transfer' : categoryMeta.name;
  const displayNote = resolveTransactionNote(transaction, categoryMeta.name);
  const formattedDate = formatDisplayDate(date);
  const subtitle = displayNote
    ? `${displayNote} • ${formattedDate}`
    : formattedDate;

  return (
    <button
      type="button"
      onClick={() => onSelect?.(transaction)}
      className={`flex w-full cursor-pointer items-center gap-2.5 rounded-2xl border border-slate-100 bg-white text-left shadow-xs transition hover:border-emerald-500/40 hover:bg-slate-50/70 active:scale-[0.99] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#059669] md:gap-3 dark:border-slate-800/80 dark:bg-slate-800/50 dark:hover:border-emerald-500/40 dark:hover:bg-slate-800 ${
        compact ? 'px-2.5 py-2 md:p-3.5' : 'p-3.5'
      }`}
    >
      <div
        className={`flex shrink-0 items-center justify-center rounded-xl ${categoryMeta.badgeClass} ${
          compact ? 'h-9 w-9 md:h-11 md:w-11' : 'h-11 w-11'
        }`}
      >
        <CategoryIcon
          className={compact ? 'h-4 w-4 md:h-5 md:w-5' : 'h-5 w-5'}
          aria-hidden="true"
        />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <p
            className={`min-w-0 truncate font-semibold text-slate-900 dark:text-white ${
              compact ? 'text-[13px] md:text-sm' : 'text-sm'
            }`}
          >
            {displayTitle}
          </p>

          {!isTransfer ? (
            <span
              className={`inline-flex max-w-[140px] shrink-0 items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-semibold tracking-wide uppercase ${
                pocket === 'wallet'
                  ? 'border-amber-200/80 bg-amber-50 text-amber-700 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-300'
                  : pocket === 'bank3'
                    ? 'border-violet-200/80 bg-violet-50 text-violet-700 dark:border-violet-800/60 dark:bg-violet-950/50 dark:text-violet-300'
                    : pocket === 'bank2'
                      ? 'border-emerald-200/80 bg-emerald-50 text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300'
                      : 'border-sky-200/80 bg-sky-50 text-sky-700 dark:border-sky-800/60 dark:bg-sky-950/50 dark:text-sky-300'
              }`}
            >
              {pocket === 'wallet' ? (
                <Wallet className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
              ) : (
                <Landmark className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
              )}
              <span className="truncate">{pocketLabel}</span>
            </span>
          ) : (
            <span className="inline-flex max-w-[175px] shrink-0 items-center rounded-md border border-sky-200/80 bg-sky-50 px-1.5 py-0.5 text-[10px] font-semibold text-sky-700 dark:border-sky-800/60 dark:bg-sky-950/50 dark:text-sky-300">
              <span className="truncate">{pocketLabel}</span>
            </span>
          )}

          {paymentMode &&
            paymentMode !== 'Bank' &&
            paymentMode !== 'Transfer' && (
              <span
                className={`inline-flex shrink-0 items-center rounded-md border px-1.5 py-0.5 text-[10px] font-semibold tracking-wide uppercase ${modeStyle}`}
              >
                {paymentMode}
              </span>
            )}

          {isPendingSync && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-md border border-amber-200/90 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-amber-700 dark:border-amber-800/70 dark:bg-amber-950/50 dark:text-amber-300">
              <Clock className="h-2.5 w-2.5" aria-hidden="true" />
              Pending Sync
            </span>
          )}
        </div>
        <p
          className={`mt-0.5 truncate text-slate-500 dark:text-slate-400 ${
            compact ? 'text-[11px] md:text-xs' : 'text-xs'
          }`}
        >
          {subtitle}
        </p>
      </div>

      <div className="shrink-0 text-right">
        <p
          className={`font-bold tabular-nums ${
            compact ? 'text-[13px] md:text-sm' : 'text-sm'
          } ${
            isTransfer
              ? 'text-sky-600 dark:text-sky-400'
              : isIncome
                ? 'text-[#059669] dark:text-emerald-400'
                : 'text-rose-500 dark:text-rose-400'
          }`}
        >
          {isTransfer ? '⇄' : isIncome ? '+' : '-'}{' '}
          {formatCurrencyValue(amount, currency)}
        </p>
      </div>
    </button>
  );
}
