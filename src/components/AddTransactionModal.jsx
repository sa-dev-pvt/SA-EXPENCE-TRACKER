import { useEffect, useRef, useState } from 'react';
import { Calendar, Check, Landmark, Plus, Trash2, Wallet, X } from 'lucide-react';
import {
  getBanksForSlot,
  getPocketOptionsForBanks,
  resolveEffectivePocket,
} from '../data/bankAccounts';
import {
  CURATED_CUSTOM_ICONS,
  ICON_REGISTRY,
  getCategoriesForType,
  normalizeCategoryIdForForm,
  resolveCategoryMeta,
} from '../data/categories';
import { getCurrencyDecimals } from '../data/currencies';
import {
  resolveTransactionPocket,
  resolveTransactionSlot,
} from '../data/transactions';
import { getTodayIsoDate } from '../utils/dateUtils';
import ThemeToggle from './ThemeToggle';

const PAYMENT_MODES = ['Card', 'Cash', 'Bank', 'UPI'];

function getInitialNote(transaction, customCategories) {
  if (!transaction) return '';
  const meta = resolveCategoryMeta(
    transaction.category,
    transaction.type,
    customCategories
  );
  if (transaction.note && transaction.note !== meta.name) {
    return `${transaction.title} - ${transaction.note}`;
  }
  return transaction.title === meta.name ? '' : transaction.title;
}

function TransactionSheetContent({
  theme,
  onToggleTheme,
  primaryCurrency,
  secondaryCurrency,
  currencyMode = 'dual',
  defaultCurrencySlot,
  customCategories,
  slotBanks,
  editingTransaction,
  onAddCustomCategory,
  onSave,
  onDelete,
  onClose,
}) {
  const isEditing = Boolean(editingTransaction);
  const isSingleMode = currencyMode === 'single';

  const initialType = editingTransaction?.type === 'income' ? 'income' : 'expense';
  const initialCurrencySlot = editingTransaction
    ? resolveTransactionSlot(
        editingTransaction,
        primaryCurrency,
        secondaryCurrency
      )
    : defaultCurrencySlot;

  const [type, setType] = useState(initialType);
  const [currencySlot, setCurrencySlot] = useState(initialCurrencySlot);
  const [pocket, setPocket] = useState(() =>
    editingTransaction
      ? resolveTransactionPocket(
          editingTransaction,
          getBanksForSlot(slotBanks, initialCurrencySlot)
        )
      : 'bank'
  );
  const [amountInput, setAmountInput] = useState(() => {
    if (!editingTransaction) return '';
    const dec = getCurrencyDecimals(editingTransaction.currency);
    return dec === 0
      ? String(Math.round(editingTransaction.amount))
      : editingTransaction.amount.toFixed(dec);
  });
  const [categoryId, setCategoryId] = useState(() =>
    editingTransaction
      ? normalizeCategoryIdForForm(
          editingTransaction.category,
          initialType,
          customCategories
        )
      : getCategoriesForType(initialType, customCategories)[0].id
  );
  const [date, setDate] = useState(
    () => editingTransaction?.date || getTodayIsoDate()
  );
  const [paymentMode, setPaymentMode] = useState(
    () => editingTransaction?.paymentMode || 'Card'
  );
  const [noteInput, setNoteInput] = useState(() =>
    getInitialNote(editingTransaction, customCategories)
  );
  const scrollContainerRef = useRef(null);

  const [error, setError] = useState('');

  // Custom Category inline creator state
  const [isCreatingCategory, setIsCreatingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryIcon, setNewCategoryIcon] = useState(
    CURATED_CUSTOM_ICONS[0].key
  );
  const [categoryError, setCategoryError] = useState('');

  // Inline delete confirmation state
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const effectiveSlot = !isSingleMode && currencySlot === 'secondary'
    ? 'secondary'
    : 'primary';
  const activeCurrency =
    effectiveSlot === 'secondary' ? secondaryCurrency : primaryCurrency;
  const activeBanks = getBanksForSlot(slotBanks, effectiveSlot);
  const pocketOptions = getPocketOptionsForBanks(activeBanks);
  const effectivePocket = resolveEffectivePocket(pocket, activeBanks);
  const decimals = getCurrencyDecimals(activeCurrency);
  const stepValue = decimals === 0 ? '1' : `0.${'0'.repeat(decimals - 1)}1`;
  const amountPlaceholder = decimals === 0 ? '0' : `0.${'0'.repeat(decimals)}`;

  const categories = getCategoriesForType(type, customCategories);

  const handleTypeSwitch = (nextType) => {
    if (nextType === type) return;
    setType(nextType);
    setIsCreatingCategory(false);
    setCategoryError('');
    const nextList = getCategoriesForType(nextType, customCategories);
    if (!nextList.some((c) => c.id === categoryId)) {
      setCategoryId(nextList[0]?.id || 'other');
    }
  };

  const handleSaveCustomCategory = (e) => {
    e.preventDefault();
    setCategoryError('');
    const trimmed = newCategoryName.trim();
    if (!trimmed || trimmed.length < 2) {
      setCategoryError('Enter a category name (at least 2 characters).');
      return;
    }

    const created = onAddCustomCategory(type, {
      name: trimmed,
      icon: newCategoryIcon,
    });
    setCategoryId(created.id);
    setNewCategoryName('');
    setIsCreatingCategory(false);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');

    const parsedAmount = Number.parseFloat(amountInput);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError('Please enter a valid amount greater than 0.');
      scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (!date) {
      setError('Please select a valid date.');
      scrollContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const roundedAmount =
      decimals === 0
        ? Math.round(parsedAmount)
        : Number(parsedAmount.toFixed(decimals));

    const selectedCategory =
      categories.find((c) => c.id === categoryId) || categories[0];
    const trimmedNote = noteInput.trim();

    onSave({
      id: editingTransaction?.id || null,
      type,
      category: selectedCategory.id,
      title: trimmedNote || selectedCategory.name,
      note: trimmedNote ? selectedCategory.name : '',
      paymentMode,
      pocket: effectivePocket,
      slot: isSingleMode ? 'primary' : currencySlot,
      amount: roundedAmount,
      currency: activeCurrency,
      date,
    });
  };

  return (
    <div
      className="animate-screen-enter box-border relative flex h-[100dvh] max-h-[100dvh] w-full max-w-full flex-col overflow-hidden bg-white shadow-2xl sm:h-auto sm:max-h-[min(820px,calc(100dvh-3rem))] sm:max-w-[440px] sm:rounded-3xl sm:border sm:border-slate-200 dark:bg-slate-900 sm:dark:border-slate-800"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Fixed Top Header */}
      <div className="box-border flex w-full max-w-full shrink-0 items-center justify-between gap-2 border-b border-slate-100 px-4 pt-[max(0.875rem,env(safe-area-inset-top))] pb-3.5 sm:px-5 sm:pt-3.5 dark:border-slate-800">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        <h2
          id="transaction-modal-title"
          className="min-w-0 truncate text-base font-bold tracking-tight text-slate-900 dark:text-white"
        >
          {isEditing ? 'Edit Transaction' : 'Add Transaction'}
        </h2>

        <ThemeToggle theme={theme} onToggle={onToggleTheme} />
      </div>

      {/* Form: Scrollable Body + Pinned Bottom Footer */}
      <form
        onSubmit={handleSubmit}
        noValidate
        className="flex min-h-0 w-full max-w-full flex-1 flex-col overflow-hidden bg-inherit"
      >
        <div
          ref={scrollContainerRef}
          className="box-border min-w-0 w-full max-w-full flex-1 overflow-x-hidden overflow-y-auto overscroll-contain px-4 pt-4 pb-6 sm:px-5"
        >
          <div className="min-w-0 w-full max-w-full space-y-4">
          {/* Segmented Type Toggle: Expense (coral red) vs Income (#059669) */}
          <div
            role="tablist"
            aria-label="Transaction Type"
            className="grid w-full max-w-full min-w-0 grid-cols-2 gap-1 rounded-full border border-slate-200 bg-slate-100 p-1 dark:border-slate-700/80 dark:bg-slate-800"
          >
            <button
              type="button"
              role="tab"
              aria-selected={type === 'expense'}
              onClick={() => handleTypeSwitch('expense')}
              className={`min-w-0 cursor-pointer rounded-full py-2 text-xs font-bold tracking-wide transition-all ${
                type === 'expense'
                  ? 'bg-rose-500 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              Expense
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={type === 'income'}
              onClick={() => handleTypeSwitch('income')}
              className={`min-w-0 cursor-pointer rounded-full py-2 text-xs font-bold tracking-wide transition-all ${
                type === 'income'
                  ? 'bg-[#059669] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              Income
            </button>
          </div>

          {/* Amount Input Card + Dual-Currency Pill */}
          <div className="min-w-0 w-full max-w-full rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/50">
            <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="tx-amount"
                className="shrink-0 text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400"
              >
                Amount
              </label>

              {/* Quick Dual-Currency Toggle Pill or Single-Currency Badge */}
              {isSingleMode ? (
                <span className="inline-flex shrink-0 items-center rounded-full bg-[#059669] px-3 py-1 text-[11px] font-bold text-white">
                  {primaryCurrency}
                </span>
              ) : (
                <div
                  role="group"
                  aria-label="Transaction Currency"
                  className="inline-flex min-w-0 max-w-full rounded-full border border-slate-200 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-900"
                >
                  <button
                    type="button"
                    onClick={() => setCurrencySlot('primary')}
                    className={`min-w-0 cursor-pointer truncate rounded-full px-2.5 py-1 text-[11px] font-bold transition sm:px-3 ${
                      currencySlot === 'primary'
                        ? 'bg-[#059669] text-white'
                        : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                    }`}
                  >
                    {primaryCurrency === secondaryCurrency
                      ? `Primary (${primaryCurrency})`
                      : primaryCurrency}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCurrencySlot('secondary')}
                    className={`min-w-0 cursor-pointer truncate rounded-full px-2.5 py-1 text-[11px] font-bold transition sm:px-3 ${
                      currencySlot === 'secondary'
                        ? 'bg-[#059669] text-white'
                        : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                    }`}
                  >
                    {primaryCurrency === secondaryCurrency
                      ? `Secondary (${secondaryCurrency})`
                      : secondaryCurrency}
                  </button>
                </div>
              )}
            </div>

            <div className="mt-2 flex min-w-0 items-baseline gap-2">
              <span className="shrink-0 text-lg font-bold text-slate-400 dark:text-slate-500">
                {activeCurrency}
              </span>
              <input
                id="tx-amount"
                type="number"
                inputMode="decimal"
                min="0"
                step={stepValue}
                placeholder={amountPlaceholder}
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                required
                className="min-w-0 w-full max-w-full bg-transparent text-3xl font-extrabold tracking-tight text-slate-900 placeholder-slate-300 focus:outline-none tabular-nums dark:text-white dark:placeholder-slate-600"
              />
            </div>
          </div>

          {/* Validation Error */}
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300"
            >
              {error}
            </div>
          )}

          {/* Dynamic Category Grid */}
          <div className="min-w-0 w-full max-w-full">
            <div className="mb-2 flex min-w-0 items-center justify-between gap-2">
              <span className="shrink-0 text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                Select Category
              </span>
              <span className="min-w-0 truncate text-[11px] font-medium text-slate-400 dark:text-slate-500">
                {categories.find((c) => c.id === categoryId)?.name}
              </span>
            </div>

            <div className="grid w-full max-w-full grid-cols-4 gap-2">
              {categories.map((cat) => {
                const IconComp = ICON_REGISTRY[cat.icon] || ICON_REGISTRY.Tag;
                const isSelected = cat.id === categoryId;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setCategoryId(cat.id);
                      setIsCreatingCategory(false);
                    }}
                    className={`flex min-w-0 w-full cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border px-1.5 py-2.5 transition ${
                      isSelected
                        ? type === 'expense'
                          ? 'border-rose-500 bg-rose-50/70 text-rose-600 ring-1 ring-rose-500/30 dark:border-rose-500 dark:bg-rose-950/40 dark:text-rose-400'
                          : 'border-[#059669] bg-emerald-50/80 text-[#059669] ring-1 ring-[#059669]/30 dark:border-emerald-500 dark:bg-emerald-950/40 dark:text-emerald-400'
                        : 'border-slate-200/80 bg-slate-50/50 text-slate-600 hover:border-slate-300 hover:bg-slate-100/70 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${cat.badgeClass}`}
                    >
                      <IconComp className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 w-full truncate text-center text-[11px] font-semibold">
                      {cat.name}
                    </span>
                  </button>
                );
              })}

              {/* "+ New" Custom Category Button */}
              <button
                type="button"
                onClick={() => {
                  setIsCreatingCategory((prev) => !prev);
                  setCategoryError('');
                }}
                className={`flex min-w-0 w-full cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed px-1.5 py-2.5 transition ${
                  isCreatingCategory
                    ? 'border-[#059669] bg-emerald-50/60 text-[#059669] dark:border-emerald-500 dark:bg-emerald-950/40 dark:text-emerald-400'
                    : 'border-slate-300 bg-slate-50/40 text-slate-600 hover:border-[#059669] hover:text-[#059669] dark:border-slate-700 dark:bg-slate-800/30 dark:text-slate-300 dark:hover:border-emerald-500 dark:hover:text-emerald-400'
                }`}
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  <Plus className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="min-w-0 w-full truncate text-center text-[11px] font-semibold">
                  + New
                </span>
              </button>
            </div>

            {/* Inline Custom Category Creator */}
            {isCreatingCategory && (
              <div className="mt-3 min-w-0 w-full max-w-full rounded-2xl border border-emerald-200 bg-emerald-50/50 p-3.5 dark:border-emerald-900/60 dark:bg-emerald-950/25">
                <div className="flex items-center justify-between gap-2">
                  <p className="min-w-0 truncate text-xs font-bold text-slate-800 dark:text-slate-100">
                    New {type === 'expense' ? 'Expense' : 'Income'} Category
                  </p>
                  <button
                    type="button"
                    onClick={() => setIsCreatingCategory(false)}
                    className="shrink-0 cursor-pointer text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                  >
                    Cancel
                  </button>
                </div>

                <input
                  type="text"
                  placeholder="Category name (e.g., Gym)"
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  maxLength={24}
                  className="mt-2.5 h-10 min-w-0 w-full max-w-full rounded-xl border border-slate-200 bg-white px-3 text-base text-slate-900 placeholder-slate-400 focus:border-[#059669] focus:outline-none sm:text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:placeholder-slate-500"
                />

                <p className="mt-2.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Choose an icon
                </p>
                <div className="mt-1.5 grid grid-cols-6 gap-1.5">
                  {CURATED_CUSTOM_ICONS.map(({ key, label }) => {
                    const IconOpt = ICON_REGISTRY[key];
                    const selected = newCategoryIcon === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        aria-label={label}
                        title={label}
                        onClick={() => setNewCategoryIcon(key)}
                        className={`flex h-9 cursor-pointer items-center justify-center rounded-xl border transition ${
                          selected
                            ? 'border-[#059669] bg-[#059669] text-white'
                            : 'border-slate-200 bg-white text-slate-600 hover:border-emerald-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                        }`}
                      >
                        <IconOpt className="h-4 w-4" aria-hidden="true" />
                      </button>
                    );
                  })}
                </div>

                {categoryError && (
                  <p className="mt-2 text-xs font-medium text-rose-600 dark:text-rose-400">
                    {categoryError}
                  </p>
                )}

                <button
                  type="button"
                  onClick={handleSaveCustomCategory}
                  className="mt-3 flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#059669] text-xs font-semibold text-white transition hover:bg-emerald-700"
                >
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Add Category</span>
                </button>
              </div>
            )}
          </div>

          {/* Pocket Toggle: Dynamic INR Bank Account(s) or Non-INR Bank vs Wallet (By Hand) */}
          <div className="min-w-0 w-full max-w-full">
            <span className="mb-1.5 block text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
              Pocket
            </span>
            <div
              role="radiogroup"
              aria-label="Pocket"
              className="grid w-full max-w-full min-w-0 grid-cols-2 gap-2 rounded-2xl border border-slate-200 bg-slate-50/70 p-1 dark:border-slate-700 dark:bg-slate-800/70"
            >
              {pocketOptions.map((opt) => {
                const isSelected = effectivePocket === opt.id;
                const spanFull =
                  pocketOptions.length === 3 && opt.id === 'wallet';
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() => setPocket(opt.id)}
                    className={`flex min-h-10 min-w-0 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl px-2 py-1.5 transition ${
                      spanFull ? 'col-span-2' : ''
                    } ${
                      isSelected
                        ? 'bg-[#059669] text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                    }`}
                  >
                    {opt.kind === 'wallet' ? (
                      <Wallet
                        className="h-3.5 w-3.5 shrink-0"
                        aria-hidden="true"
                      />
                    ) : (
                      <Landmark
                        className="h-3.5 w-3.5 shrink-0"
                        aria-hidden="true"
                      />
                    )}
                    <span className="min-w-0 text-left">
                      <span className="block truncate text-xs font-bold">
                        {opt.label}
                      </span>
                      {opt.details && (
                        <span
                          className={`block truncate text-[10px] font-medium ${
                            isSelected
                              ? 'text-emerald-100'
                              : 'text-slate-400 dark:text-slate-400'
                          }`}
                        >
                          {opt.details}
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Date & Payment Mode Side-by-Side */}
          <div className="grid w-full max-w-full min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="min-w-0 w-full max-w-full">
              <label
                htmlFor="tx-date"
                className="mb-1.5 block text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400"
              >
                Date
              </label>
              <div className="relative min-w-0 w-full max-w-full">
                <Calendar
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500"
                  aria-hidden="true"
                />
                <input
                  id="tx-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                  className="h-11 min-w-0 w-full max-w-full appearance-none rounded-xl border border-slate-200 bg-slate-50/70 pr-3 pl-9 text-base font-medium text-slate-900 focus:border-[#059669] focus:bg-white focus:outline-none sm:text-sm dark:border-slate-700 dark:bg-slate-800/70 dark:text-white dark:focus:bg-slate-800"
                />
              </div>
            </div>

            <div className="min-w-0 w-full max-w-full">
              <span className="mb-1.5 block text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                Payment Mode
              </span>
              <div
                role="group"
                aria-label="Payment Mode"
                className="grid h-11 min-w-0 w-full max-w-full grid-cols-4 gap-1 rounded-xl border border-slate-200 bg-slate-50/70 p-1 dark:border-slate-700 dark:bg-slate-800/70"
              >
                {PAYMENT_MODES.map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setPaymentMode(mode)}
                    className={`min-w-0 cursor-pointer truncate rounded-lg px-1 text-[11px] font-bold transition ${
                      paymentMode === mode
                        ? 'bg-[#059669] text-white shadow-xs'
                        : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Optional Note */}
          <div className="min-w-0 w-full max-w-full">
            <label
              htmlFor="tx-note"
              className="mb-1.5 block text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400"
            >
              Note (Optional)
            </label>
            <input
              id="tx-note"
              type="text"
              placeholder="Add a note..."
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              maxLength={60}
              className="h-11 min-w-0 w-full max-w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 text-base text-slate-900 placeholder-slate-400 transition focus:border-[#059669] focus:bg-white focus:ring-2 focus:ring-[#059669]/20 focus:outline-none sm:text-sm dark:border-slate-700 dark:bg-slate-800/70 dark:text-white dark:placeholder-slate-500 dark:focus:border-emerald-500 dark:focus:bg-slate-800"
            />
          </div>
            </div>
          </div>

          {/* Pinned Bottom Action Bar */}
          <div className="box-border w-full max-w-full shrink-0 space-y-2.5 border-t border-slate-200/80 bg-inherit px-4 pt-3 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:px-5 dark:border-white/10">
            <button
              type="submit"
              className="flex h-12 w-full cursor-pointer items-center justify-center rounded-full bg-[#059669] px-5 text-sm font-semibold text-white shadow-md shadow-emerald-600/20 transition hover:bg-emerald-700 active:scale-[0.99] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#059669] focus-visible:ring-offset-2 dark:shadow-emerald-950/50 dark:focus-visible:ring-offset-slate-900"
            >
              {isEditing ? 'Update Transaction' : 'Save Transaction'}
            </button>

            {isEditing && !confirmingDelete && (
              <button
                type="button"
                onClick={() => setConfirmingDelete(true)}
                className="flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-rose-200 bg-rose-50 text-sm font-semibold text-rose-600 transition hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-400 dark:hover:bg-rose-950/70"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                <span>Delete</span>
              </button>
            )}

            {isEditing && confirmingDelete && (
              <div className="flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50/80 p-2 dark:border-rose-900/60 dark:bg-rose-950/40">
                <button
                  type="button"
                  onClick={() => setConfirmingDelete(false)}
                  className="h-10 flex-1 cursor-pointer rounded-xl bg-white text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(editingTransaction.id)}
                  className="flex h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-rose-600 text-xs font-semibold text-white transition hover:bg-rose-700"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Confirm Delete</span>
                </button>
              </div>
            )}
          </div>
      </form>
    </div>
  );
}

export default function AddTransactionModal({
  isOpen,
  onClose,
  theme,
  onToggleTheme,
  primaryCurrency,
  secondaryCurrency,
  currencyMode = 'dual',
  defaultCurrencySlot,
  customCategories,
  slotBanks,
  editingTransaction,
  onAddCustomCategory,
  onSave,
  onDelete,
}) {
  useEffect(() => {
    if (!isOpen) return;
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
      aria-labelledby="transaction-modal-title"
      className="fixed inset-0 z-50 flex w-full max-w-full items-end justify-center overflow-x-hidden bg-slate-950/55 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <TransactionSheetContent
        key={editingTransaction ? editingTransaction.id : 'new-transaction'}
        theme={theme}
        onToggleTheme={onToggleTheme}
        primaryCurrency={primaryCurrency}
        secondaryCurrency={secondaryCurrency}
        currencyMode={currencyMode}
        defaultCurrencySlot={defaultCurrencySlot}
        customCategories={customCategories}
        slotBanks={slotBanks}
        editingTransaction={editingTransaction}
        onAddCustomCategory={onAddCustomCategory}
        onSave={onSave}
        onDelete={onDelete}
        onClose={onClose}
      />
    </div>
  );
}
