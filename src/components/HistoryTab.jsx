import { useMemo, useState } from 'react';
import { Calendar, ReceiptText, Search, X } from 'lucide-react';
import {
  getBanksForSlot,
  getPocketNameById,
  getTransferSummaryLabels,
  parseTransferPockets,
} from '../data/bankAccounts';
import { resolveCategoryMeta } from '../data/categories';
import { formatCurrencyValue } from '../data/currencies';
import {
  resolveTransactionPocket,
  resolveTransactionSlot,
} from '../data/transactions';
import { formatGroupDateLabel, formatMonthLabel } from '../utils/dateUtils';
import ThemeToggle from './ThemeToggle';
import TransactionRow from './TransactionRow';

const TYPE_FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'expense', label: 'Expense' },
  { key: 'income', label: 'Income' },
  { key: 'transfer', label: 'Transfer' },
];

const MODE_FILTERS = ['All', 'Card', 'Cash', 'Bank', 'UPI'];

export default function HistoryTab({
  theme,
  onToggleTheme,
  primaryCurrency,
  secondaryCurrency,
  currencyMode = 'dual',
  transactions,
  customCategories,
  slotBanks,
  onEditTransaction,
}) {
  const isSingleMode = currencyMode === 'single';
  const primaryBanks = getBanksForSlot(slotBanks, 'primary');
  const secondaryBanks = getBanksForSlot(slotBanks, 'secondary');
  const hasDuplicateCurrency =
    !isSingleMode && primaryCurrency === secondaryCurrency;
  const [currencySlot, setCurrencySlot] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [pocketFilter, setPocketFilter] = useState('all');
  const [modeFilter, setModeFilter] = useState('All');
  const [monthFilter, setMonthFilter] = useState('all');

  const pocketFilters = useMemo(() => {
    const buildSingleSlotFilters = (banks) => {
      const items = [
        { key: 'all', label: 'All Pockets' },
        { key: 'bank', label: banks.bank1.name },
      ];
      if (banks.bank2) items.push({ key: 'bank2', label: banks.bank2.name });
      if (banks.bank3) items.push({ key: 'bank3', label: banks.bank3.name });
      items.push({ key: 'wallet', label: 'Wallet' });
      return items;
    };

    if (isSingleMode || currencySlot === 'primary') {
      return buildSingleSlotFilters(primaryBanks);
    }

    if (currencySlot === 'secondary') {
      return buildSingleSlotFilters(secondaryBanks);
    }

    const resolveCombinedBankLabel = (bankA, bankB, fallback) => {
      if (bankA && bankB) {
        return bankA.name === bankB.name ? bankA.name : fallback;
      }
      return (bankA || bankB).name;
    };

    const items = [
      { key: 'all', label: 'All Pockets' },
      {
        key: 'bank',
        label: resolveCombinedBankLabel(
          primaryBanks.bank1,
          secondaryBanks.bank1,
          'Bank 1'
        ),
      },
    ];
    if (primaryBanks.bank2 || secondaryBanks.bank2) {
      items.push({
        key: 'bank2',
        label: resolveCombinedBankLabel(
          primaryBanks.bank2,
          secondaryBanks.bank2,
          'Bank 2'
        ),
      });
    }
    if (primaryBanks.bank3 || secondaryBanks.bank3) {
      items.push({
        key: 'bank3',
        label: resolveCombinedBankLabel(
          primaryBanks.bank3,
          secondaryBanks.bank3,
          'Bank 3'
        ),
      });
    }
    items.push({ key: 'wallet', label: 'Wallet' });
    return items;
  }, [isSingleMode, currencySlot, primaryBanks, secondaryBanks]);

  const effectivePocketFilter = pocketFilters.some(
    (item) => item.key === pocketFilter
  )
    ? pocketFilter
    : 'all';

  const availableMonths = useMemo(() => {
    const set = new Set(transactions.map((tx) => tx.date.slice(0, 7)));
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [transactions]);

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return transactions.filter((tx) => {
      const txSlot = resolveTransactionSlot(
        tx,
        primaryCurrency,
        secondaryCurrency
      );
      if (isSingleMode) {
        if (txSlot !== 'primary' || tx.currency !== primaryCurrency) {
          return false;
        }
      } else {
        if (
          currencySlot === 'primary' &&
          (txSlot !== 'primary' || tx.currency !== primaryCurrency)
        ) {
          return false;
        }
        if (
          currencySlot === 'secondary' &&
          (txSlot !== 'secondary' || tx.currency !== secondaryCurrency)
        ) {
          return false;
        }
      }
      if (typeFilter !== 'all' && tx.type !== typeFilter) {
        return false;
      }
      if (effectivePocketFilter !== 'all') {
        const txBanks = getBanksForSlot(slotBanks, txSlot);
        if (tx.type === 'transfer') {
          const { fromPocket, toPocket } = parseTransferPockets(tx, txBanks);
          if (
            fromPocket !== effectivePocketFilter &&
            toPocket !== effectivePocketFilter
          ) {
            return false;
          }
        } else if (
          resolveTransactionPocket(tx, txBanks) !== effectivePocketFilter
        ) {
          return false;
        }
      }
      if (modeFilter !== 'All' && tx.paymentMode !== modeFilter) {
        return false;
      }
      if (monthFilter !== 'all' && !tx.date.startsWith(monthFilter)) {
        return false;
      }

      if (q) {
        const txBanks = getBanksForSlot(slotBanks, txSlot);
        const categoryName = resolveCategoryMeta(
          tx.category,
          tx.type,
          customCategories
        ).name.toLowerCase();
        const txPocket = resolveTransactionPocket(tx, txBanks);
        const pocketName =
          tx.type === 'transfer'
            ? getTransferSummaryLabels(tx, txBanks, {
                includeDetails: true,
              }).summary.toLowerCase()
            : getPocketNameById(txPocket, txBanks, {
                includeDetails: true,
              }).toLowerCase();
        const haystack = [
          tx.title,
          tx.note,
          categoryName,
          pocketName,
          tx.paymentMode,
          tx.currency,
          String(tx.amount),
          formatCurrencyValue(tx.amount, tx.currency),
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();

        if (!haystack.includes(q)) return false;
      }

      return true;
    });
  }, [
    transactions,
    isSingleMode,
    currencySlot,
    primaryCurrency,
    secondaryCurrency,
    typeFilter,
    effectivePocketFilter,
    slotBanks,
    modeFilter,
    monthFilter,
    searchQuery,
    customCategories,
  ]);

  const groupedByDate = useMemo(() => {
    const groups = new Map();
    for (const tx of filteredTransactions) {
      if (!groups.has(tx.date)) {
        groups.set(tx.date, []);
      }
      groups.get(tx.date).push(tx);
    }

    return Array.from(groups.entries())
      .sort(([dateA], [dateB]) => dateB.localeCompare(dateA))
      .map(([date, items]) => {
        const netsByCurrency = new Map();
        for (const item of items) {
          if (item.type === 'transfer') continue;
          const prev = netsByCurrency.get(item.currency) || 0;
          const delta = item.type === 'income' ? item.amount : -item.amount;
          netsByCurrency.set(item.currency, prev + delta);
        }
        return {
          date,
          label: formatGroupDateLabel(date),
          items,
          nets: Array.from(netsByCurrency.entries()),
        };
      });
  }, [filteredTransactions]);

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    typeFilter !== 'all' ||
    pocketFilter !== 'all' ||
    modeFilter !== 'All' ||
    monthFilter !== 'all' ||
    (!isSingleMode && currencySlot !== 'all');

  const clearAllFilters = () => {
    setSearchQuery('');
    setTypeFilter('all');
    setPocketFilter('all');
    setModeFilter('All');
    setMonthFilter('all');
    setCurrencySlot('all');
  };

  return (
    <div className="animate-screen-enter flex min-h-0 flex-1 flex-col overflow-hidden">
      {/* Top Header */}
      <header className="shrink-0 space-y-3 border-b border-slate-100 bg-white/95 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 backdrop-blur-sm sm:px-5 sm:pt-3.5 dark:border-slate-800/80 dark:bg-slate-900/95">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="text-base font-extrabold tracking-tight text-slate-900 dark:text-white">
              Transaction History
            </h1>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              {filteredTransactions.length}{' '}
              {filteredTransactions.length === 1
                ? 'transaction'
                : 'transactions'}
            </p>
          </div>

          <ThemeToggle theme={theme} onToggle={onToggleTheme} />
        </div>

        {/* Dual-Currency Switcher Pill [ Primary | Secondary | All ] */}
        {!isSingleMode && (
          <div
            role="tablist"
            aria-label="History Currency Filter"
            className="grid grid-cols-3 rounded-full border border-slate-200 bg-slate-100 p-1 dark:border-slate-700/80 dark:bg-slate-800/90"
          >
            {[
              {
                key: 'primary',
                label: hasDuplicateCurrency
                  ? `Primary (${primaryCurrency})`
                  : primaryCurrency,
              },
              {
                key: 'secondary',
                label: hasDuplicateCurrency
                  ? `Secondary (${secondaryCurrency})`
                  : secondaryCurrency,
              },
              { key: 'all', label: 'All' },
            ].map((opt) => (
              <button
                key={opt.key}
                type="button"
                role="tab"
                aria-selected={currencySlot === opt.key}
                onClick={() => setCurrencySlot(opt.key)}
                className={`cursor-pointer rounded-full py-1.5 text-xs font-bold tracking-wide transition-all ${
                  currencySlot === opt.key
                    ? 'bg-[#059669] text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}
      </header>

      {/* Search & Filters */}
      <div className="space-y-3 border-b border-slate-100 bg-slate-50/50 px-4 py-3 sm:px-5 dark:border-slate-800/80 dark:bg-slate-900/50">
        {/* Search Input + Month Dropdown */}
        <div className="flex min-w-0 items-center gap-2">
          <div className="relative min-w-0 flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search note, category, mode, amount..."
              aria-label="Search transactions"
              className="h-10 min-w-0 w-full rounded-xl border border-slate-200 bg-white pr-8 pl-9 text-base text-slate-900 placeholder-slate-400 transition focus:border-[#059669] focus:outline-none sm:text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder-slate-500"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute top-1/2 right-2 flex h-6 w-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="relative shrink-0">
            <Calendar
              className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#059669] dark:text-emerald-400"
              aria-hidden="true"
            />
            <select
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
              aria-label="Filter by month"
              className="h-10 cursor-pointer rounded-xl border border-slate-200 bg-white pr-3 pl-8 text-base font-semibold text-slate-700 focus:border-[#059669] focus:outline-none sm:text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <option value="all">All Months</option>
              {availableMonths.map((ym) => (
                <option key={ym} value={ym}>
                  {formatMonthLabel(ym)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Horizontal Scrollable Filter Chips: Pocket + Type + Payment Mode */}
        <div className="flex touch-pan-x items-center gap-1.5 overflow-x-auto pb-0.5">
          {pocketFilters.map((item) => {
            const active = effectivePocketFilter === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setPocketFilter(item.key)}
                className={`shrink-0 cursor-pointer rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                  active
                    ? 'border-[#059669] bg-[#059669] text-white'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {item.label}
              </button>
            );
          })}

          <span
            className="mx-0.5 h-4 w-px shrink-0 bg-slate-200 dark:bg-slate-700"
            aria-hidden="true"
          />

          {TYPE_FILTERS.map((item) => {
            const active = typeFilter === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setTypeFilter(item.key)}
                className={`shrink-0 cursor-pointer rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                  active
                    ? item.key === 'expense'
                      ? 'border-rose-500 bg-rose-500 text-white'
                      : 'border-[#059669] bg-[#059669] text-white'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {item.label}
              </button>
            );
          })}

          <span
            className="mx-0.5 h-4 w-px shrink-0 bg-slate-200 dark:bg-slate-700"
            aria-hidden="true"
          />

          {MODE_FILTERS.map((mode) => {
            const active = modeFilter === mode;
            const label = mode === 'All' ? 'All Modes' : mode;
            return (
              <button
                key={mode}
                type="button"
                onClick={() => setModeFilter(mode)}
                className={`shrink-0 cursor-pointer rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                  active
                    ? 'border-slate-800 bg-slate-800 text-white dark:border-emerald-500 dark:bg-emerald-600'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Grouped Transactions List */}
      <div className="flex-1 overflow-y-auto px-4 pt-3 pb-6 sm:px-5">
        {groupedByDate.length > 0 ? (
          <div className="space-y-4">
            {groupedByDate.map((group) => (
              <section key={group.date} className="space-y-2">
                <div className="flex items-center justify-between gap-2 px-0.5">
                  <h2 className="text-xs font-bold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                    {group.label}
                  </h2>
                  <div className="flex flex-wrap items-center justify-end gap-1.5">
                    {group.nets.map(([curr, net]) => {
                      const isPositive = net >= 0;
                      return (
                        <span
                          key={curr}
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums ${
                            isPositive
                              ? 'bg-emerald-50 text-[#059669] dark:bg-emerald-950/60 dark:text-emerald-400'
                              : 'bg-rose-50 text-rose-500 dark:bg-rose-950/60 dark:text-rose-400'
                          }`}
                        >
                          {isPositive ? '+' : '-'}{' '}
                          {formatCurrencyValue(net, curr)}
                        </span>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2">
                  {group.items.map((tx) => {
                    const txSlot = resolveTransactionSlot(
                      tx,
                      primaryCurrency,
                      secondaryCurrency
                    );
                    return (
                      <TransactionRow
                        key={tx.id}
                        transaction={tx}
                        customCategories={customCategories}
                        bankAccounts={getBanksForSlot(slotBanks, txSlot)}
                        onSelect={onEditTransaction}
                      />
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        ) : (
          <div className="mt-6 flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-10 text-center dark:border-slate-800 dark:bg-slate-800/30">
            <ReceiptText
              className="h-9 w-9 text-slate-300 dark:text-slate-600"
              aria-hidden="true"
            />
            <p className="mt-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200">
              No matching transactions
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Try adjusting your search or filter chips.
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="mt-3 cursor-pointer rounded-full bg-[#059669] px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700"
              >
                Reset Filters
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
