import {
  ArrowDownRight,
  ArrowUpRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  ReceiptText,
} from 'lucide-react';
import { formatCurrencyValue } from '../data/currencies';
import { formatMonthLabel, shiftMonth } from '../utils/dateUtils';
import TransactionRow from './TransactionRow';

export default function DashboardHome({
  selectedMonth,
  onChangeMonth,
  primaryCurrency,
  secondaryCurrency,
  currencyMode = 'dual',
  activeCurrencySlot,
  onSelectCurrencySlot,
  transactions,
  customCategories,
  onEditTransaction,
}) {
  const isSingleMode = currencyMode === 'single';
  const activeCurrency =
    !isSingleMode && activeCurrencySlot === 'secondary'
      ? secondaryCurrency
      : primaryCurrency;

  const filteredTransactions = transactions.filter(
    (tx) =>
      tx.currency === activeCurrency && tx.date.startsWith(selectedMonth)
  );

  const totalIncome = filteredTransactions
    .filter((tx) => tx.type === 'income')
    .reduce((sum, tx) => sum + tx.amount, 0);

  const totalExpense = filteredTransactions
    .filter((tx) => tx.type === 'expense')
    .reduce((sum, tx) => sum + tx.amount, 0);

  const balance = totalIncome - totalExpense;
  const formattedBalance = `${balance < 0 ? '-' : ''}${formatCurrencyValue(
    balance,
    activeCurrency
  )}`;

  return (
    <div className="animate-screen-enter space-y-5 px-4 pt-3 pb-6 sm:px-5">
      {/* Month/Year Selector Pill + Dual-Currency Switcher */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-center">
          <div className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 p-1 dark:border-slate-700/80 dark:bg-slate-800/80">
            <button
              type="button"
              onClick={() => onChangeMonth(shiftMonth(selectedMonth, -1))}
              aria-label="Previous month"
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-slate-500 transition hover:bg-white hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-white"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>

            <span className="inline-flex min-w-[104px] items-center justify-center gap-1.5 px-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
              <Calendar
                className="h-3.5 w-3.5 text-[#059669] dark:text-emerald-400"
                aria-hidden="true"
              />
              {formatMonthLabel(selectedMonth)}
            </span>

            <button
              type="button"
              onClick={() => onChangeMonth(shiftMonth(selectedMonth, 1))}
              aria-label="Next month"
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-slate-500 transition hover:bg-white hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-white"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Segmented Dual-Currency Pill Bar [ Primary | Secondary ] */}
        {!isSingleMode && (
          <div
            role="tablist"
            aria-label="Currency Switcher"
            className="grid grid-cols-2 rounded-full border border-slate-200 bg-slate-100 p-1 dark:border-slate-700/80 dark:bg-slate-800/90"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeCurrencySlot === 'primary'}
              onClick={() => onSelectCurrencySlot('primary')}
              className={`cursor-pointer rounded-full py-2 text-xs font-bold tracking-wide transition-all duration-200 ${
                activeCurrencySlot === 'primary'
                  ? 'bg-[#059669] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              {primaryCurrency}
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeCurrencySlot === 'secondary'}
              onClick={() => onSelectCurrencySlot('secondary')}
              className={`cursor-pointer rounded-full py-2 text-xs font-bold tracking-wide transition-all duration-200 ${
                activeCurrencySlot === 'secondary'
                  ? 'bg-[#059669] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              {secondaryCurrency}
            </button>
          </div>
        )}
      </div>

      {/* Prominent Total Balance Card */}
      <section aria-label="Account Balance Summary" className="space-y-3">
        <div className="relative overflow-hidden rounded-3xl bg-[#059669] p-5 text-white shadow-lg shadow-emerald-600/25 dark:shadow-emerald-950/60">
          <div className="pointer-events-none absolute -top-10 -right-10 h-32 w-32 rounded-full bg-white/10" />
          <div className="pointer-events-none absolute -bottom-12 -left-8 h-28 w-28 rounded-full bg-emerald-400/15" />

          <div className="relative flex items-center justify-between">
            <span className="text-xs font-medium tracking-wide text-emerald-100 uppercase">
              Total Balance
            </span>
            <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-semibold text-white">
              {activeCurrency} • {formatMonthLabel(selectedMonth)}
            </span>
          </div>

          <p className="relative mt-2.5 text-3xl font-extrabold tracking-tight tabular-nums">
            {formattedBalance}
          </p>

          <p className="relative mt-1.5 text-xs text-emerald-100/90">
            {filteredTransactions.length}{' '}
            {filteredTransactions.length === 1 ? 'transaction' : 'transactions'}{' '}
            this month
          </p>
        </div>

        {/* Income & Expense Side-by-Side Cards */}
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/60">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Total Income
              </span>
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-100 text-[#059669] dark:bg-emerald-950 dark:text-emerald-400">
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </div>
            <p className="mt-2 truncate text-base font-bold text-[#059669] tabular-nums dark:text-emerald-400">
              + {formatCurrencyValue(totalIncome, activeCurrency)}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/60">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Total Expense
              </span>
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-rose-100 text-rose-500 dark:bg-rose-950 dark:text-rose-400">
                <ArrowDownRight className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </div>
            <p className="mt-2 truncate text-base font-bold text-rose-500 tabular-nums dark:text-rose-400">
              - {formatCurrencyValue(totalExpense, activeCurrency)}
            </p>
          </div>
        </div>
      </section>

      {/* Recent Transactions */}
      <section aria-label="Recent Transactions" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold tracking-tight text-slate-900 dark:text-white">
            Recent Transactions
          </h2>
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {activeCurrency}
          </span>
        </div>

        {filteredTransactions.length > 0 ? (
          <div className="space-y-2.5">
            {filteredTransactions.map((tx) => (
              <TransactionRow
                key={tx.id}
                transaction={tx}
                customCategories={customCategories}
                onSelect={onEditTransaction}
              />
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-8 text-center dark:border-slate-800 dark:bg-slate-800/30">
            <ReceiptText
              className="h-8 w-8 text-slate-300 dark:text-slate-600"
              aria-hidden="true"
            />
            <p className="mt-2 text-sm font-semibold text-slate-700 dark:text-slate-300">
              No {activeCurrency} transactions
            </p>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Nothing recorded for {formatMonthLabel(selectedMonth)}.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
