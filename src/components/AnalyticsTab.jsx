import { useMemo, useState } from 'react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  PieChart as PieChartIcon,
} from 'lucide-react';
import { resolveCategoryMeta } from '../data/categories';
import { formatCurrencyValue } from '../data/currencies';
import { resolveTransactionSlot } from '../data/transactions';
import {
  formatMonthLabel,
  formatShortMonthLabel,
  getLastNMonths,
  getTodayIsoDate,
  shiftMonth,
} from '../utils/dateUtils';
import ThemeToggle from './ThemeToggle';

const SLICE_COLORS = [
  '#059669',
  '#0ea5e9',
  '#f59e0b',
  '#f43f5e',
  '#8b5cf6',
  '#14b8a6',
  '#ec4899',
  '#64748b',
];

function getDivisorDaysForMonth(yearMonth) {
  const todayIso = getTodayIsoDate();
  if (yearMonth === todayIso.slice(0, 7)) {
    return Math.max(1, Number(todayIso.slice(8, 10)));
  }
  const [year, month] = yearMonth.split('-').map(Number);
  return new Date(year, month, 0).getDate();
}

function buildBreakdown(monthTransactions, targetType, customCategories) {
  const map = new Map();
  const filtered = monthTransactions.filter((tx) => tx.type === targetType);
  const total = filtered.reduce((sum, tx) => sum + tx.amount, 0);

  for (const tx of filtered) {
    const meta = resolveCategoryMeta(tx.category, targetType, customCategories);
    const key = meta.name;
    const existing = map.get(key);
    if (existing) {
      existing.amount += tx.amount;
    } else {
      map.set(key, {
        id: meta.id,
        name: meta.name,
        IconComponent: meta.IconComponent,
        amount: tx.amount,
      });
    }
  }

  const sorted = Array.from(map.values())
    .sort((a, b) => b.amount - a.amount)
    .map((item, idx) => ({
      ...item,
      color: SLICE_COLORS[idx % SLICE_COLORS.length],
      percentage: total > 0 ? (item.amount / total) * 100 : 0,
    }));

  return { total, items: sorted };
}

function buildDonutSlices(items, total, circumference) {
  return items.reduce((acc, item) => {
    const ratio = total > 0 ? item.amount / total : 0;
    const prevRatio =
      acc.length > 0 ? acc[acc.length - 1].endRatio : 0;
    const arcLength = ratio * circumference;
    acc.push({
      ...item,
      endRatio: prevRatio + ratio,
      dashArray: `${arcLength} ${circumference}`,
      dashOffset: -prevRatio * circumference,
    });
    return acc;
  }, []);
}

export default function AnalyticsTab({
  theme,
  onToggleTheme,
  selectedMonth,
  onChangeMonth,
  primaryCurrency,
  secondaryCurrency,
  currencyMode = 'dual',
  activeCurrencySlot,
  onSelectCurrencySlot,
  transactions,
  customCategories,
}) {
  const [breakdownType, setBreakdownType] = useState('expense');
  const isSingleMode = currencyMode === 'single';
  const activeSlot =
    !isSingleMode && activeCurrencySlot === 'secondary'
      ? 'secondary'
      : 'primary';
  const activeCurrency =
    activeSlot === 'secondary' ? secondaryCurrency : primaryCurrency;
  const hasDuplicateCurrency =
    !isSingleMode && primaryCurrency === secondaryCurrency;

  const monthTransactions = useMemo(
    () =>
      transactions.filter(
        (tx) =>
          resolveTransactionSlot(tx, primaryCurrency, secondaryCurrency) ===
            activeSlot &&
          tx.currency === activeCurrency &&
          tx.date.startsWith(selectedMonth)
      ),
    [transactions, primaryCurrency, secondaryCurrency, activeSlot, activeCurrency, selectedMonth]
  );

  const totalIncome = useMemo(
    () =>
      monthTransactions
        .filter((tx) => tx.type === 'income')
        .reduce((sum, tx) => sum + tx.amount, 0),
    [monthTransactions]
  );

  const totalExpense = useMemo(
    () =>
      monthTransactions
        .filter((tx) => tx.type === 'expense')
        .reduce((sum, tx) => sum + tx.amount, 0),
    [monthTransactions]
  );

  const savingsRate =
    totalIncome > 0
      ? Math.round(((totalIncome - totalExpense) / totalIncome) * 100)
      : 0;

  const divisorDays = getDivisorDaysForMonth(selectedMonth);
  const dailyAvgSpend = totalExpense / divisorDays;

  const expenseBreakdown = useMemo(
    () => buildBreakdown(monthTransactions, 'expense', customCategories),
    [monthTransactions, customCategories]
  );

  const incomeBreakdown = useMemo(
    () => buildBreakdown(monthTransactions, 'income', customCategories),
    [monthTransactions, customCategories]
  );

  const activeBreakdown =
    breakdownType === 'income' ? incomeBreakdown : expenseBreakdown;

  const topCategory = expenseBreakdown.items[0] || null;

  // Compute SVG Donut arcs
  const radius = 64;
  const circumference = 2 * Math.PI * radius;
  const donutSlices = useMemo(
    () => buildDonutSlices(activeBreakdown.items, activeBreakdown.total, circumference),
    [activeBreakdown, circumference]
  );

  // 6-Month Trend Data ending at selectedMonth
  const trendData = useMemo(() => {
    const months = getLastNMonths(selectedMonth, 6);
    const rows = months.map((ym) => {
      const monthItems = transactions.filter(
        (tx) =>
          resolveTransactionSlot(tx, primaryCurrency, secondaryCurrency) ===
            activeSlot &&
          tx.currency === activeCurrency &&
          tx.date.startsWith(ym)
      );
      const income = monthItems
        .filter((tx) => tx.type === 'income')
        .reduce((sum, tx) => sum + tx.amount, 0);
      const expense = monthItems
        .filter((tx) => tx.type === 'expense')
        .reduce((sum, tx) => sum + tx.amount, 0);
      return {
        ym,
        label: formatShortMonthLabel(ym),
        income,
        expense,
      };
    });

    const maxVal = Math.max(
      1,
      ...rows.flatMap((r) => [r.income, r.expense])
    );

    return { rows, maxVal };
  }, [transactions, primaryCurrency, secondaryCurrency, activeSlot, activeCurrency, selectedMonth]);

  return (
    <div className="animate-screen-enter flex min-h-0 flex-1 flex-col overflow-hidden">
      {/* Top Header */}
      <header className="shrink-0 space-y-3 border-b border-slate-100 bg-white/95 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 backdrop-blur-sm sm:px-5 sm:pt-3.5 dark:border-slate-800/80 dark:bg-slate-900/95">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-base font-extrabold tracking-tight text-slate-900 dark:text-white">
            Spending Analytics
          </h1>
          <ThemeToggle theme={theme} onToggle={onToggleTheme} />
        </div>

        {/* Month Selector Pill & Dual-Currency Switcher */}
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-0.5 rounded-full border border-slate-200 bg-slate-50 p-1 dark:border-slate-700/80 dark:bg-slate-800/80">
            <button
              type="button"
              onClick={() => onChangeMonth(shiftMonth(selectedMonth, -1))}
              aria-label="Previous month"
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-slate-500 transition hover:bg-white hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-white"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>

            <span className="inline-flex min-w-[92px] items-center justify-center gap-1 px-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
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

          {isSingleMode ? (
            <span className="inline-flex items-center rounded-full bg-[#059669] px-3 py-1 text-xs font-bold tracking-wide text-white shadow-xs">
              {primaryCurrency}
            </span>
          ) : (
            <div
              role="tablist"
              aria-label="Analytics Currency Switcher"
              className="grid grid-cols-2 rounded-full border border-slate-200 bg-slate-100 p-1 dark:border-slate-700/80 dark:bg-slate-800/90"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeSlot === 'primary'}
                onClick={() => onSelectCurrencySlot('primary')}
                className={`cursor-pointer truncate rounded-full px-3 py-1 text-xs font-bold tracking-wide transition ${
                  activeSlot === 'primary'
                    ? 'bg-[#059669] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {hasDuplicateCurrency
                  ? `Primary (${primaryCurrency})`
                  : primaryCurrency}
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeSlot === 'secondary'}
                onClick={() => onSelectCurrencySlot('secondary')}
                className={`cursor-pointer truncate rounded-full px-3 py-1 text-xs font-bold tracking-wide transition ${
                  activeSlot === 'secondary'
                    ? 'bg-[#059669] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {hasDuplicateCurrency
                  ? `Secondary (${secondaryCurrency})`
                  : secondaryCurrency}
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Analytics Content */}
      <div className="flex-1 space-y-5 overflow-y-auto px-4 pt-4 pb-6 sm:px-5">
        {/* Top KPI Summary Row (3 compact cards) */}
        <section aria-label="Key Metrics" className="grid grid-cols-3 gap-2.5">
          <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/50">
            <p className="text-[10px] font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
              Savings Rate
            </p>
            <p
              className={`mt-1.5 text-lg font-extrabold tabular-nums ${
                savingsRate >= 0
                  ? 'text-[#059669] dark:text-emerald-400'
                  : 'text-rose-500 dark:text-rose-400'
              }`}
            >
              {savingsRate}%
            </p>
            <p className="mt-0.5 truncate text-[10px] text-slate-400 dark:text-slate-500">
              {totalIncome > 0 ? 'Of income saved' : 'No income yet'}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/50">
            <p className="text-[10px] font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
              Daily Avg
            </p>
            <p className="mt-1.5 truncate text-sm font-extrabold text-slate-900 tabular-nums dark:text-white">
              {formatCurrencyValue(dailyAvgSpend, activeCurrency)}
            </p>
            <p className="mt-1 truncate text-[10px] text-slate-400 dark:text-slate-500">
              Across {divisorDays}d
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/50">
            <p className="text-[10px] font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
              Top Spend
            </p>
            <p className="mt-1.5 truncate text-sm font-extrabold text-slate-900 dark:text-white">
              {topCategory ? topCategory.name : 'None'}
            </p>
            <p className="mt-1 truncate text-[10px] font-medium text-rose-500 tabular-nums dark:text-rose-400">
              {topCategory
                ? `${topCategory.percentage.toFixed(0)}% of spend`
                : '0%'}
            </p>
          </div>
        </section>

        {/* Category Breakdown Card (SVG Donut + Ranked List) */}
        <section
          aria-label="Category Breakdown"
          className="rounded-3xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-800/40"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Category Breakdown
            </h2>

            <div className="inline-flex rounded-full border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-700 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setBreakdownType('expense')}
                className={`cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                  breakdownType === 'expense'
                    ? 'bg-rose-500 text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                Expense
              </button>
              <button
                type="button"
                onClick={() => setBreakdownType('income')}
                className={`cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                  breakdownType === 'income'
                    ? 'bg-[#059669] text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                Income
              </button>
            </div>
          </div>

          {activeBreakdown.items.length > 0 ? (
            <div className="mt-4 space-y-4">
              {/* Custom SVG Donut Ring */}
              <div className="flex justify-center">
                <div className="relative flex h-44 w-44 items-center justify-center">
                  <svg
                    viewBox="0 0 180 180"
                    className="h-full w-full -rotate-90"
                    role="img"
                    aria-label={`${breakdownType} breakdown donut chart`}
                  >
                    <circle
                      cx="90"
                      cy="90"
                      r={radius}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="22"
                      className="text-slate-100 dark:text-slate-800"
                    />
                    {donutSlices.map((slice) => (
                      <circle
                        key={slice.name}
                        cx="90"
                        cy="90"
                        r={radius}
                        fill="none"
                        stroke={slice.color}
                        strokeWidth="22"
                        strokeDasharray={slice.dashArray}
                        strokeDashoffset={slice.dashOffset}
                        strokeLinecap="butt"
                      />
                    ))}
                  </svg>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
                    <span className="text-[10px] font-semibold tracking-wide text-slate-400 uppercase dark:text-slate-500">
                      {breakdownType === 'income'
                        ? 'Total Income'
                        : 'Total Expense'}
                    </span>
                    <span className="mt-0.5 max-w-full truncate text-sm font-extrabold text-slate-900 tabular-nums dark:text-white">
                      {formatCurrencyValue(
                        activeBreakdown.total,
                        activeCurrency
                      )}
                    </span>
                  </div>
                </div>
              </div>

              {/* Ranked Category List */}
              <div className="space-y-2.5">
                {activeBreakdown.items.map((item) => {
                  const IconComp = item.IconComponent;
                  return (
                    <div
                      key={item.name}
                      className="flex items-center justify-between gap-2.5 rounded-xl bg-slate-50/80 px-3 py-2 dark:bg-slate-800/60"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: item.color }}
                          aria-hidden="true"
                        />
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white text-slate-600 shadow-2xs dark:bg-slate-900 dark:text-slate-300">
                          <IconComp className="h-3.5 w-3.5" aria-hidden="true" />
                        </span>
                        <span className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">
                          {item.name}
                        </span>
                      </div>

                      <div className="flex shrink-0 items-center gap-2.5">
                        <span className="text-[11px] font-semibold text-slate-400 tabular-nums dark:text-slate-500">
                          {item.percentage.toFixed(1)}%
                        </span>
                        <span className="text-xs font-bold text-slate-900 tabular-nums dark:text-white">
                          {formatCurrencyValue(item.amount, activeCurrency)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <PieChartIcon
                className="h-8 w-8 text-slate-300 dark:text-slate-600"
                aria-hidden="true"
              />
              <p className="mt-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
                No {breakdownType} data for {formatMonthLabel(selectedMonth)}
              </p>
            </div>
          )}
        </section>

        {/* 6-Month Trend Comparison */}
        <section
          aria-label="6-Month Trend Comparison"
          className="rounded-3xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-800/40"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                6-Month Trend
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Income vs Expense ({activeCurrency})
              </p>
            </div>

            <div className="flex items-center gap-3 text-[11px] font-semibold">
              <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300">
                <span className="h-2.5 w-2.5 rounded-full bg-[#059669]" />
                Income
              </span>
              <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
                Expense
              </span>
            </div>
          </div>

          <div className="mt-4">
            <div className="relative flex h-40 items-end justify-between gap-2 border-b border-slate-200 pt-4 pb-1 dark:border-slate-700/80">
              {/* Subtle horizontal reference lines */}
              <div
                className="pointer-events-none absolute inset-x-0 top-4 bottom-1 flex flex-col justify-between"
                aria-hidden="true"
              >
                <div className="border-t border-dashed border-slate-100 dark:border-slate-800" />
                <div className="border-t border-dashed border-slate-100 dark:border-slate-800" />
                <div className="border-t border-dashed border-slate-100 dark:border-slate-800" />
              </div>

              {trendData.rows.map((row) => {
                const incomeHeight =
                  row.income > 0
                    ? Math.max(6, Math.round((row.income / trendData.maxVal) * 100))
                    : 0;
                const expenseHeight =
                  row.expense > 0
                    ? Math.max(
                        6,
                        Math.round((row.expense / trendData.maxVal) * 100)
                      )
                    : 0;
                const isSelected = row.ym === selectedMonth;

                return (
                  <div
                    key={row.ym}
                    className="relative z-10 flex h-full flex-1 flex-col items-center justify-end"
                    title={`${formatMonthLabel(row.ym)} — Income: ${formatCurrencyValue(
                      row.income,
                      activeCurrency
                    )}, Expense: ${formatCurrencyValue(
                      row.expense,
                      activeCurrency
                    )}`}
                  >
                    <div className="flex h-full w-full items-end justify-center gap-1">
                      <div
                        className={`w-3 rounded-t-md bg-[#059669] transition-all duration-300 sm:w-3.5 ${
                          isSelected ? 'opacity-100' : 'opacity-80'
                        }`}
                        style={{ height: `${incomeHeight}%` }}
                      />
                      <div
                        className={`w-3 rounded-t-md bg-rose-500 transition-all duration-300 sm:w-3.5 ${
                          isSelected ? 'opacity-100' : 'opacity-80'
                        }`}
                        style={{ height: `${expenseHeight}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-2 flex items-center justify-between gap-2">
              {trendData.rows.map((row) => {
                const isSelected = row.ym === selectedMonth;
                return (
                  <span
                    key={row.ym}
                    className={`flex-1 text-center text-[11px] font-semibold ${
                      isSelected
                        ? 'text-[#059669] dark:text-emerald-400'
                        : 'text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    {row.label}
                  </span>
                );
              })}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
