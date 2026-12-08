import {
  ArrowDownRight,
  ArrowLeftRight,
  ArrowUpRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Landmark,
  Pencil,
  Plus,
  ReceiptText,
  Wallet,
} from 'lucide-react';
import { isInrCurrency, normalizeInrBanks } from '../data/bankAccounts';
import { formatCurrencyValue } from '../data/currencies';
import {
  computePocketMetrics,
  resolveTransactionSlot,
} from '../data/transactions';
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
  inrBanks,
  onEditTransaction,
  onOpenTransferModal,
  onOpenInrBankEditor,
  onViewAllTransactions,
}) {
  const isSingleMode = currencyMode === 'single';
  const activeSlot =
    !isSingleMode && activeCurrencySlot === 'secondary'
      ? 'secondary'
      : 'primary';
  const activeCurrency =
    activeSlot === 'secondary' ? secondaryCurrency : primaryCurrency;
  const isInrActive = isInrCurrency(activeCurrency);
  const normalizedBanks = normalizeInrBanks(inrBanks);
  const hasSecondInrBank = Boolean(isInrActive && normalizedBanks.bank2);

  const hasDuplicateCurrency =
    !isSingleMode && primaryCurrency === secondaryCurrency;
  const primaryTabLabel = hasDuplicateCurrency
    ? `Primary (${primaryCurrency})`
    : primaryCurrency;
  const secondaryTabLabel = hasDuplicateCurrency
    ? `Secondary (${secondaryCurrency})`
    : secondaryCurrency;

  const filteredTransactions = transactions.filter(
    (tx) =>
      resolveTransactionSlot(tx, primaryCurrency, secondaryCurrency) ===
        activeSlot &&
      tx.currency === activeCurrency &&
      tx.date.startsWith(selectedMonth)
  );

  const {
    totalIncome,
    totalExpense,
    bankBalance,
    bank2Balance,
    walletBalance,
    totalBalance,
  } = computePocketMetrics(filteredTransactions, {
    currency: activeCurrency,
    inrBanks: normalizedBanks,
  });

  const formatSignedCurrency = (val) =>
    `${val < 0 ? '-' : ''}${formatCurrencyValue(val, activeCurrency)}`;

  const recentTransactions = filteredTransactions.slice(0, 3);

  return (
    <div className="animate-screen-enter space-y-2 px-3.5 pt-1.5 pb-24 md:space-y-4 md:px-5 md:pt-3 md:pb-6">
      {/* Month/Year Selector Pill + Dual-Currency Switcher */}
      <div className="flex flex-col gap-1.5 md:gap-2.5">
        <div className="flex items-center justify-center">
          <div className="inline-flex items-center gap-0.5 rounded-full border border-slate-200 bg-slate-50 p-0.5 md:gap-1 md:p-1 dark:border-slate-700/80 dark:bg-slate-800/80">
            <button
              type="button"
              onClick={() => onChangeMonth(shiftMonth(selectedMonth, -1))}
              aria-label="Previous month"
              className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-slate-500 transition hover:bg-white hover:text-slate-900 md:h-7 md:w-7 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-white"
            >
              <ChevronLeft className="h-3.5 w-3.5 md:h-4 md:w-4" aria-hidden="true" />
            </button>

            <span className="inline-flex min-w-[96px] items-center justify-center gap-1.5 px-1.5 text-[11px] font-semibold text-slate-700 md:min-w-[104px] md:px-2 md:text-xs dark:text-slate-200">
              <Calendar
                className="h-3 w-3 text-[#059669] md:h-3.5 md:w-3.5 dark:text-emerald-400"
                aria-hidden="true"
              />
              {formatMonthLabel(selectedMonth)}
            </span>

            <button
              type="button"
              onClick={() => onChangeMonth(shiftMonth(selectedMonth, 1))}
              aria-label="Next month"
              className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-slate-500 transition hover:bg-white hover:text-slate-900 md:h-7 md:w-7 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-white"
            >
              <ChevronRight className="h-3.5 w-3.5 md:h-4 md:w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Segmented Dual-Currency Pill Bar [ Primary | Secondary ] */}
        {!isSingleMode && (
          <div
            role="tablist"
            aria-label="Currency Switcher"
            className="grid grid-cols-2 rounded-full border border-slate-200 bg-slate-100 p-0.5 md:p-1 dark:border-slate-700/80 dark:bg-slate-800/90"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeSlot === 'primary'}
              onClick={() => onSelectCurrencySlot('primary')}
              className={`cursor-pointer truncate rounded-full px-2 py-1 text-xs font-bold tracking-wide transition-all duration-200 md:py-2 ${
                activeSlot === 'primary'
                  ? 'bg-[#059669] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              {primaryTabLabel}
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeSlot === 'secondary'}
              onClick={() => onSelectCurrencySlot('secondary')}
              className={`cursor-pointer truncate rounded-full px-2 py-1 text-xs font-bold tracking-wide transition-all duration-200 md:py-2 ${
                activeSlot === 'secondary'
                  ? 'bg-[#059669] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              {secondaryTabLabel}
            </button>
          </div>
        )}
      </div>

      {/* Prominent Total Balance Card + Bank / Wallet Sub-Balances + Income/Expense */}
      <section aria-label="Account Balance Summary" className="space-y-1.5 md:space-y-3">
        <div className="relative overflow-hidden rounded-2xl bg-[#059669] p-3 text-white shadow-lg shadow-emerald-600/25 md:rounded-3xl md:p-5 dark:shadow-emerald-950/60">
          <div className="pointer-events-none absolute -top-10 -right-10 h-28 w-28 rounded-full bg-white/10 md:h-32 md:w-32" />
          <div className="pointer-events-none absolute -bottom-12 -left-8 h-24 w-24 rounded-full bg-emerald-400/15 md:h-28 md:w-28" />

          <div className="relative flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium tracking-wide text-emerald-100 uppercase md:text-xs">
              {isInrActive
                ? 'Total Balance (Banks + Wallet)'
                : 'Total Balance (Bank + Wallet)'}
            </span>
            <span className="shrink-0 rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-semibold text-white md:px-2.5 md:text-[11px]">
              {hasDuplicateCurrency
                ? `${activeSlot === 'secondary' ? 'Slot 2' : 'Slot 1'} • `
                : ''}
              {activeCurrency} • {formatMonthLabel(selectedMonth)}
            </span>
          </div>

          <p className="relative mt-0.5 text-xl font-extrabold tracking-tight tabular-nums md:mt-2 md:text-3xl">
            {formatSignedCurrency(totalBalance)}
          </p>

          <div className="relative mt-1.5 flex flex-wrap items-center justify-between gap-2 md:mt-3">
            <p className="text-[11px] text-emerald-100/90 md:text-xs">
              {filteredTransactions.length}{' '}
              {filteredTransactions.length === 1
                ? 'transaction'
                : 'transactions'}{' '}
              this month
            </p>

            <button
              type="button"
              onClick={onOpenTransferModal}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-xs transition hover:bg-white/25 active:scale-[0.98] md:gap-1.5 md:px-3 md:py-1.5"
            >
              <ArrowLeftRight className="h-3 w-3 md:h-3.5 md:w-3.5" aria-hidden="true" />
              <span>
                {hasSecondInrBank
                  ? 'Transfer (Banks ↔ Wallet)'
                  : 'Transfer (Bank ↔ Wallet)'}
              </span>
            </button>
          </div>
        </div>

        {/* Pockets: INR supports up to 2 editable Bank Accounts + Wallet; Non-INR stays Bank + Wallet */}
        {isInrActive ? (
          <div className="space-y-1.5">
            {onOpenInrBankEditor && (
              <div className="flex items-center justify-between gap-2 px-0.5">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    INR Pockets
                  </span>
                  <button
                    type="button"
                    onClick={onOpenInrBankEditor}
                    aria-label="Edit INR bank accounts"
                    title="Edit INR bank names and details"
                    className="inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded-md text-slate-400 transition hover:bg-slate-100 hover:text-[#059669] dark:hover:bg-slate-800 dark:hover:text-emerald-400"
                  >
                    <Pencil className="h-3 w-3" aria-hidden="true" />
                  </button>
                </div>

                {!hasSecondInrBank && (
                  <button
                    type="button"
                    onClick={onOpenInrBankEditor}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50/70 px-2 py-0.5 text-[10px] font-semibold text-[#059669] transition hover:bg-emerald-100/70 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-400"
                  >
                    <Plus className="h-2.5 w-2.5" aria-hidden="true" />
                    <span>Add 2nd Bank Account</span>
                  </button>
                )}
              </div>
            )}

            {hasSecondInrBank ? (
              <div className="space-y-1.5 md:space-y-2">
                <div className="grid grid-cols-2 gap-2 md:gap-3">
                  <div className="min-w-0 rounded-xl border border-slate-200/80 bg-white px-2.5 py-2 shadow-2xs md:rounded-2xl md:p-3.5 dark:border-slate-800 dark:bg-slate-800/70">
                    <div className="flex items-start justify-between gap-1.5">
                      <div className="min-w-0">
                        <span className="block truncate text-[11px] font-semibold text-slate-700 md:text-xs dark:text-slate-200">
                          {normalizedBanks.bank1.name}
                        </span>
                        {normalizedBanks.bank1.details && (
                          <span className="block truncate text-[10px] font-medium text-slate-400 dark:text-slate-500">
                            {normalizedBanks.bank1.details}
                          </span>
                        )}
                      </div>
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-sky-600 md:h-7 md:w-7 md:rounded-xl dark:bg-sky-950/60 dark:text-sky-400">
                        <Landmark className="h-3 w-3 md:h-3.5 md:w-3.5" aria-hidden="true" />
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-sm font-extrabold text-slate-900 tabular-nums md:mt-2 md:text-base dark:text-white">
                      {formatSignedCurrency(bankBalance)}
                    </p>
                  </div>

                  <div className="min-w-0 rounded-xl border border-slate-200/80 bg-white px-2.5 py-2 shadow-2xs md:rounded-2xl md:p-3.5 dark:border-slate-800 dark:bg-slate-800/70">
                    <div className="flex items-start justify-between gap-1.5">
                      <div className="min-w-0">
                        <span className="block truncate text-[11px] font-semibold text-slate-700 md:text-xs dark:text-slate-200">
                          {normalizedBanks.bank2.name}
                        </span>
                        {normalizedBanks.bank2.details && (
                          <span className="block truncate text-[10px] font-medium text-slate-400 dark:text-slate-500">
                            {normalizedBanks.bank2.details}
                          </span>
                        )}
                      </div>
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-[#059669] md:h-7 md:w-7 md:rounded-xl dark:bg-emerald-950/60 dark:text-emerald-400">
                        <Landmark className="h-3 w-3 md:h-3.5 md:w-3.5" aria-hidden="true" />
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-sm font-extrabold text-slate-900 tabular-nums md:mt-2 md:text-base dark:text-white">
                      {formatSignedCurrency(bank2Balance)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-white px-3 py-1.5 shadow-2xs md:rounded-2xl md:px-3.5 md:py-2.5 dark:border-slate-800 dark:bg-slate-800/70">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600 md:h-6 md:w-6 dark:bg-amber-950/60 dark:text-amber-400">
                      <Wallet className="h-3 w-3 md:h-3.5 md:w-3.5" aria-hidden="true" />
                    </span>
                    <span className="truncate text-[11px] font-semibold text-slate-600 md:text-xs dark:text-slate-300">
                      Wallet (By Hand)
                    </span>
                  </div>
                  <p className="shrink-0 text-sm font-extrabold text-slate-900 tabular-nums md:text-base dark:text-white">
                    {formatSignedCurrency(walletBalance)}
                  </p>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2 md:gap-3">
                <div className="min-w-0 rounded-xl border border-slate-200/80 bg-white px-2.5 py-2 shadow-2xs md:rounded-2xl md:p-3.5 dark:border-slate-800 dark:bg-slate-800/70">
                  <div className="flex items-start justify-between gap-1.5">
                    <div className="min-w-0">
                      <span className="block truncate text-[11px] font-semibold text-slate-600 md:text-xs dark:text-slate-300">
                        {normalizedBanks.bank1.name}
                      </span>
                      {normalizedBanks.bank1.details && (
                        <span className="block truncate text-[10px] font-medium text-slate-400 dark:text-slate-500">
                          {normalizedBanks.bank1.details}
                        </span>
                      )}
                    </div>
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-sky-600 md:h-7 md:w-7 md:rounded-xl dark:bg-sky-950/60 dark:text-sky-400">
                      <Landmark className="h-3 w-3 md:h-3.5 md:w-3.5" aria-hidden="true" />
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-sm font-extrabold text-slate-900 tabular-nums md:mt-2 md:text-base dark:text-white">
                    {formatSignedCurrency(bankBalance)}
                  </p>
                </div>

                <div className="min-w-0 rounded-xl border border-slate-200/80 bg-white px-2.5 py-2 shadow-2xs md:rounded-2xl md:p-3.5 dark:border-slate-800 dark:bg-slate-800/70">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="truncate text-[11px] font-semibold text-slate-600 md:text-xs dark:text-slate-300">
                      Wallet (By Hand)
                    </span>
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600 md:h-7 md:w-7 md:rounded-xl dark:bg-amber-950/60 dark:text-amber-400">
                      <Wallet className="h-3 w-3 md:h-3.5 md:w-3.5" aria-hidden="true" />
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-sm font-extrabold text-slate-900 tabular-nums md:mt-2 md:text-base dark:text-white">
                    {formatSignedCurrency(walletBalance)}
                  </p>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2 md:gap-3">
            <div className="rounded-xl border border-slate-200/80 bg-white px-2.5 py-2 shadow-2xs md:rounded-2xl md:p-3.5 dark:border-slate-800 dark:bg-slate-800/70">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-slate-600 md:text-xs dark:text-slate-300">
                  Bank
                </span>
                <span className="flex h-5 w-5 items-center justify-center rounded-lg bg-sky-50 text-sky-600 md:h-7 md:w-7 md:rounded-xl dark:bg-sky-950/60 dark:text-sky-400">
                  <Landmark className="h-3 w-3 md:h-3.5 md:w-3.5" aria-hidden="true" />
                </span>
              </div>
              <p className="mt-0.5 truncate text-sm font-extrabold text-slate-900 tabular-nums md:mt-2 md:text-base dark:text-white">
                {formatSignedCurrency(bankBalance)}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200/80 bg-white px-2.5 py-2 shadow-2xs md:rounded-2xl md:p-3.5 dark:border-slate-800 dark:bg-slate-800/70">
              <div className="flex items-center justify-between">
                <span className="truncate text-[11px] font-semibold text-slate-600 md:text-xs dark:text-slate-300">
                  Wallet (By Hand)
                </span>
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600 md:h-7 md:w-7 md:rounded-xl dark:bg-amber-950/60 dark:text-amber-400">
                  <Wallet className="h-3 w-3 md:h-3.5 md:w-3.5" aria-hidden="true" />
                </span>
              </div>
              <p className="mt-0.5 truncate text-sm font-extrabold text-slate-900 tabular-nums md:mt-2 md:text-base dark:text-white">
                {formatSignedCurrency(walletBalance)}
              </p>
            </div>
          </div>
        )}

        {/* Income & Expense Side-by-Side Cards */}
        <div className="grid grid-cols-2 gap-2 md:gap-3">
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-2.5 py-1.5 md:rounded-2xl md:p-3.5 dark:border-slate-800 dark:bg-slate-800/50">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-slate-500 md:text-xs dark:text-slate-400">
                Total Income
              </span>
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-100 text-[#059669] md:h-6 md:w-6 dark:bg-emerald-950 dark:text-emerald-400">
                <ArrowUpRight className="h-3 w-3 md:h-3.5 md:w-3.5" aria-hidden="true" />
              </span>
            </div>
            <p className="mt-0.5 truncate text-sm font-bold text-[#059669] tabular-nums md:mt-2 md:text-base dark:text-emerald-400">
              + {formatCurrencyValue(totalIncome, activeCurrency)}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-2.5 py-1.5 md:rounded-2xl md:p-3.5 dark:border-slate-800 dark:bg-slate-800/50">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-slate-500 md:text-xs dark:text-slate-400">
                Total Expense
              </span>
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-rose-100 text-rose-500 md:h-6 md:w-6 dark:bg-rose-950 dark:text-rose-400">
                <ArrowDownRight className="h-3 w-3 md:h-3.5 md:w-3.5" aria-hidden="true" />
              </span>
            </div>
            <p className="mt-0.5 truncate text-sm font-bold text-rose-500 tabular-nums md:mt-2 md:text-base dark:text-rose-400">
              - {formatCurrencyValue(totalExpense, activeCurrency)}
            </p>
          </div>
        </div>
      </section>

      {/* Recent Transactions (Compact 3-Row Preview on Mobile) */}
      <section aria-label="Recent Transactions" className="space-y-1.5 md:space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-[13px] font-bold tracking-tight text-slate-900 md:text-sm dark:text-white">
            Recent Transactions
          </h2>
          {filteredTransactions.length > 3 && onViewAllTransactions ? (
            <button
              type="button"
              onClick={onViewAllTransactions}
              className="cursor-pointer text-[11px] font-semibold text-[#059669] transition hover:underline dark:text-emerald-400"
            >
              View all ({filteredTransactions.length})
            </button>
          ) : (
            <span className="text-[11px] font-medium text-slate-500 md:text-xs dark:text-slate-400">
              {activeCurrency}
            </span>
          )}
        </div>

        {recentTransactions.length > 0 ? (
          <div className="space-y-1.5 md:space-y-2">
            {recentTransactions.map((tx) => (
              <TransactionRow
                key={tx.id}
                transaction={tx}
                customCategories={customCategories}
                inrBanks={normalizedBanks}
                onSelect={onEditTransaction}
                compact
              />
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-6 text-center md:py-8 dark:border-slate-800 dark:bg-slate-800/30">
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
