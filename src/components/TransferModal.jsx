import { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  Calendar,
  Landmark,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import {
  getPocketNameById,
  getPocketOptionsForBanks,
  getTransferCategoryId,
  parseTransferPockets,
} from '../data/bankAccounts';
import { formatCurrencyValue, getCurrencyDecimals } from '../data/currencies';
import { getTodayIsoDate } from '../utils/dateUtils';
import ThemeToggle from './ThemeToggle';

function TransferSheetContent({
  theme,
  onToggleTheme,
  currency,
  slot,
  slotLabel,
  bankAccounts,
  pocketBalances,
  bankBalance,
  walletBalance,
  editingTransfer,
  onSave,
  onDelete,
  onClose,
}) {
  const isEditing = Boolean(editingTransfer);
  const pocketOptions = getPocketOptionsForBanks(bankAccounts);
  const hasMultipleBanks = pocketOptions.length >= 3;
  const hasThreeBanks = pocketOptions.length === 4;

  const initialPair = editingTransfer
    ? parseTransferPockets(editingTransfer, bankAccounts)
    : { fromPocket: 'bank', toPocket: 'wallet' };

  const [fromPocket, setFromPocket] = useState(initialPair.fromPocket);
  const [toPocket, setToPocket] = useState(() =>
    initialPair.toPocket === initialPair.fromPocket
      ? initialPair.fromPocket === 'wallet'
        ? 'bank'
        : 'wallet'
      : initialPair.toPocket
  );
  const [amountInput, setAmountInput] = useState(() => {
    if (!editingTransfer) return '';
    const dec = getCurrencyDecimals(editingTransfer.currency);
    return dec === 0
      ? String(Math.round(editingTransfer.amount))
      : editingTransfer.amount.toFixed(dec);
  });
  const [date, setDate] = useState(
    () => editingTransfer?.date || getTodayIsoDate()
  );
  const [noteInput, setNoteInput] = useState(() => {
    if (!editingTransfer) return '';
    const defaultTitles = new Set([
      'ATM Withdrawal / Cash',
      'Cash Deposit to Bank',
      'Pocket Transfer',
      'Bank -> Wallet',
      'Wallet -> Bank',
    ]);
    return defaultTitles.has(editingTransfer.title)
      ? ''
      : editingTransfer.title;
  });
  const [error, setError] = useState('');
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const decimals = getCurrencyDecimals(currency);
  const stepValue = decimals === 0 ? '1' : `0.${'0'.repeat(decimals - 1)}1`;
  const amountPlaceholder = decimals === 0 ? '0' : `0.${'0'.repeat(decimals)}`;

  const resolvedBalances = {
    bank: pocketBalances?.bank ?? bankBalance ?? 0,
    bank2: pocketBalances?.bank2 ?? 0,
    bank3: pocketBalances?.bank3 ?? 0,
    wallet: pocketBalances?.wallet ?? walletBalance ?? 0,
  };

  const handleSelectFrom = (nextFrom) => {
    if (nextFrom === fromPocket) return;
    if (nextFrom === toPocket) {
      setToPocket(fromPocket);
    }
    setFromPocket(nextFrom);
  };

  const handleSelectTo = (nextTo) => {
    if (nextTo === toPocket) return;
    if (nextTo === fromPocket) {
      setFromPocket(toPocket);
    }
    setToPocket(nextTo);
  };

  const handleSwapDirection = () => {
    setFromPocket(toPocket);
    setToPocket(fromPocket);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');

    const parsedAmount = Number.parseFloat(amountInput);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError('Please enter a valid transfer amount greater than 0.');
      return;
    }

    if (!date) {
      setError('Please select a valid date.');
      return;
    }

    if (fromPocket === toPocket) {
      setError('Choose two different pockets for transfer.');
      return;
    }

    const roundedAmount =
      decimals === 0
        ? Math.round(parsedAmount)
        : Number(parsedAmount.toFixed(decimals));

    const transferCat = getTransferCategoryId(fromPocket, toPocket);
    const fromLabel = getPocketNameById(fromPocket, bankAccounts);
    const toLabel = getPocketNameById(toPocket, bankAccounts);
    const defaultTitle =
      transferCat === 'bank_to_wallet'
        ? 'ATM Withdrawal / Cash'
        : transferCat === 'wallet_to_bank'
          ? 'Cash Deposit to Bank'
          : 'Pocket Transfer';

    onSave({
      id: editingTransfer?.id || null,
      type: 'transfer',
      category: transferCat,
      title: noteInput.trim() || defaultTitle,
      note: `${fromLabel} -> ${toLabel}`,
      paymentMode: 'Transfer',
      pocket: toPocket,
      slot: editingTransfer?.slot || slot,
      amount: roundedAmount,
      currency,
      date,
    });
  };

  const bank1Name = getPocketNameById('bank', bankAccounts);
  const modalHeaderTitle = isEditing
    ? 'Edit Pocket Transfer'
    : hasMultipleBanks
      ? 'Banks <-> Wallet Transfer'
      : `${bank1Name} <-> Wallet`;

  return (
    <div
      className="animate-screen-enter box-border relative flex max-h-[92dvh] w-full max-w-full flex-col overflow-x-hidden overflow-y-hidden rounded-t-3xl border border-slate-200 bg-white shadow-2xl sm:max-h-[min(820px,calc(100dvh-3rem))] sm:max-w-[440px] sm:rounded-3xl dark:border-slate-800 dark:bg-slate-900"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Top Sheet Header */}
      <div className="box-border flex w-full max-w-full shrink-0 items-center justify-between gap-2 border-b border-slate-100 px-4 py-3.5 sm:px-5 dark:border-slate-800">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close transfer modal"
          className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        <h2
          id="transfer-modal-title"
          className="min-w-0 truncate text-base font-bold tracking-tight text-slate-900 dark:text-white"
        >
          {modalHeaderTitle}
        </h2>

        <ThemeToggle theme={theme} onToggle={onToggleTheme} />
      </div>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="box-border flex min-w-0 w-full max-w-full flex-1 flex-col overflow-x-hidden overflow-y-auto px-4 pt-4 pb-5 sm:px-5"
      >
        <div className="min-w-0 w-full max-w-full space-y-4">
          {/* Current Pocket Balances */}
          <div className="grid grid-cols-2 gap-2.5">
            {pocketOptions.map((opt) => {
              const bal = resolvedBalances[opt.id] ?? 0;
              const spanFull = pocketOptions.length === 3 && opt.id === 'wallet';
              return (
                <div
                  key={opt.id}
                  className={`min-w-0 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-800/50 ${
                    spanFull ? 'col-span-2 flex items-center justify-between gap-2' : ''
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    {opt.kind === 'wallet' ? (
                      <Wallet
                        className="h-3.5 w-3.5 shrink-0 text-amber-500"
                        aria-hidden="true"
                      />
                    ) : (
                      <Landmark
                        className="h-3.5 w-3.5 shrink-0 text-[#059669]"
                        aria-hidden="true"
                      />
                    )}
                    <span className="truncate">
                      {opt.label}
                      {!hasMultipleBanks && opt.id === 'bank' ? ` (${slotLabel})` : ''}
                    </span>
                  </div>
                  <p
                    className={`truncate text-sm font-bold text-slate-900 tabular-nums dark:text-white ${
                      spanFull ? '' : 'mt-1'
                    }`}
                  >
                    {bal < 0 ? '-' : ''}
                    {formatCurrencyValue(bal, currency)}
                  </p>
                </div>
              );
            })}
          </div>

          {/* Direction Selector */}
          {hasMultipleBanks ? (
            <div className="space-y-2.5">
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                    From Pocket
                  </span>
                  <button
                    type="button"
                    onClick={handleSwapDirection}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                  >
                    <ArrowLeftRight className="h-3 w-3" aria-hidden="true" />
                    <span>Swap</span>
                  </button>
                </div>
                <div
                  className={`grid gap-1.5 ${
                    hasThreeBanks ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'
                  }`}
                >
                  {pocketOptions.map((opt) => {
                    const selected = fromPocket === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleSelectFrom(opt.id)}
                        className={`min-w-0 cursor-pointer rounded-xl border px-2 py-2 text-center transition ${
                          selected
                            ? 'border-[#059669] bg-emerald-50/80 text-[#059669] ring-1 ring-[#059669]/30 dark:border-emerald-500 dark:bg-emerald-950/40 dark:text-emerald-400'
                            : 'border-slate-200 bg-slate-50/60 text-slate-600 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-300'
                        }`}
                      >
                        <span className="block truncate text-[11px] font-bold">
                          {opt.id === 'wallet' ? 'Wallet' : opt.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <span className="mb-1.5 block text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                  To Pocket
                </span>
                <div
                  className={`grid gap-1.5 ${
                    hasThreeBanks ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'
                  }`}
                >
                  {pocketOptions.map((opt) => {
                    const selected = toPocket === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleSelectTo(opt.id)}
                        className={`min-w-0 cursor-pointer rounded-xl border px-2 py-2 text-center transition ${
                          selected
                            ? 'border-[#059669] bg-emerald-50/80 text-[#059669] ring-1 ring-[#059669]/30 dark:border-emerald-500 dark:bg-emerald-950/40 dark:text-emerald-400'
                            : 'border-slate-200 bg-slate-50/60 text-slate-600 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-300'
                        }`}
                      >
                        <span className="block truncate text-[11px] font-bold">
                          {opt.id === 'wallet' ? 'Wallet' : opt.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Internal transfers update pocket balances without counting as
                Income or Expense.
              </p>
            </div>
          ) : (
            <div>
              <span className="mb-1.5 block text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                Transfer Direction
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setFromPocket('bank');
                    setToPocket('wallet');
                  }}
                  className={`flex min-w-0 cursor-pointer flex-col items-center gap-1 rounded-2xl border px-3 py-2.5 text-center transition ${
                    fromPocket === 'bank' && toPocket === 'wallet'
                      ? 'border-[#059669] bg-emerald-50/80 text-[#059669] ring-1 ring-[#059669]/30 dark:border-emerald-500 dark:bg-emerald-950/40 dark:text-emerald-400'
                      : 'border-slate-200 bg-slate-50/60 text-slate-600 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-300'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold">
                    <Landmark className="h-3.5 w-3.5" aria-hidden="true" />
                    <ArrowLeftRight className="h-3 w-3" aria-hidden="true" />
                    <Wallet className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <span className="w-full truncate text-[11px] font-semibold">
                    {bank1Name} to Wallet
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setFromPocket('wallet');
                    setToPocket('bank');
                  }}
                  className={`flex min-w-0 cursor-pointer flex-col items-center gap-1 rounded-2xl border px-3 py-2.5 text-center transition ${
                    fromPocket === 'wallet' && toPocket === 'bank'
                      ? 'border-[#059669] bg-emerald-50/80 text-[#059669] ring-1 ring-[#059669]/30 dark:border-emerald-500 dark:bg-emerald-950/40 dark:text-emerald-400'
                      : 'border-slate-200 bg-slate-50/60 text-slate-600 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-300'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold">
                    <Wallet className="h-3.5 w-3.5" aria-hidden="true" />
                    <ArrowLeftRight className="h-3 w-3" aria-hidden="true" />
                    <Landmark className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <span className="w-full truncate text-[11px] font-semibold">
                    Wallet to {bank1Name}
                  </span>
                </button>
              </div>
              <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                Internal pocket transfers update Bank &amp; Wallet balances
                without counting as Income or Expense.
              </p>
            </div>
          )}

          {/* Amount Input */}
          <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/50">
            <div className="flex items-center justify-between">
              <label
                htmlFor="transfer-amount"
                className="text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400"
              >
                Transfer Amount
              </label>
              <span className="inline-flex items-center rounded-full bg-[#059669] px-3 py-1 text-[11px] font-bold text-white">
                {currency}
              </span>
            </div>

            <div className="mt-2 flex min-w-0 items-baseline gap-2">
              <span className="shrink-0 text-lg font-bold text-slate-400 dark:text-slate-500">
                {currency}
              </span>
              <input
                id="transfer-amount"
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

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300"
            >
              {error}
            </div>
          )}

          {/* Date & Optional Note */}
          <div className="grid w-full max-w-full min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="min-w-0 w-full max-w-full">
              <label
                htmlFor="transfer-date"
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
                  id="transfer-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  required
                  className="h-11 min-w-0 w-full max-w-full appearance-none rounded-xl border border-slate-200 bg-slate-50/70 pr-3 pl-9 text-base font-medium text-slate-900 focus:border-[#059669] focus:bg-white focus:outline-none sm:text-sm dark:border-slate-700 dark:bg-slate-800/70 dark:text-white dark:focus:bg-slate-800"
                />
              </div>
            </div>

            <div className="min-w-0 w-full max-w-full">
              <label
                htmlFor="transfer-note"
                className="mb-1.5 block text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400"
              >
                Note (Optional)
              </label>
              <input
                id="transfer-note"
                type="text"
                placeholder={
                  fromPocket === 'wallet'
                    ? 'Cash Deposit...'
                    : toPocket === 'wallet'
                      ? 'ATM Withdrawal...'
                      : 'Bank Transfer...'
                }
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                maxLength={60}
                className="h-11 min-w-0 w-full max-w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 text-base text-slate-900 placeholder-slate-400 transition focus:border-[#059669] focus:bg-white focus:outline-none sm:text-sm dark:border-slate-700 dark:bg-slate-800/70 dark:text-white dark:placeholder-slate-500 dark:focus:bg-slate-800"
              />
            </div>
          </div>
        </div>

        <div className="mt-5 space-y-2.5 pt-2">
          <button
            type="submit"
            className="flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#059669] px-5 text-sm font-semibold text-white shadow-md shadow-emerald-600/20 transition hover:bg-emerald-700 active:scale-[0.99]"
          >
            <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
            <span>
              {isEditing ? 'Update Transfer' : 'Confirm Transfer'}
            </span>
          </button>

          {isEditing && !confirmingDelete && (
            <button
              type="button"
              onClick={() => setConfirmingDelete(true)}
              className="flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-rose-200 bg-rose-50 text-sm font-semibold text-rose-600 transition hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-400"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              <span>Delete Transfer</span>
            </button>
          )}

          {isEditing && confirmingDelete && (
            <div className="flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50/80 p-2 dark:border-rose-900/60 dark:bg-rose-950/40">
              <button
                type="button"
                onClick={() => setConfirmingDelete(false)}
                className="h-10 flex-1 cursor-pointer rounded-xl bg-white text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:bg-slate-800 dark:text-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => onDelete(editingTransfer.id)}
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

export default function TransferModal({
  isOpen,
  onClose,
  theme,
  onToggleTheme,
  currency,
  slot,
  slotLabel,
  bankAccounts,
  pocketBalances,
  bankBalance,
  walletBalance,
  editingTransfer,
  onSave,
  onDelete,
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
      aria-labelledby="transfer-modal-title"
      className="fixed inset-0 z-50 flex w-full max-w-full items-end justify-center overflow-x-hidden bg-slate-950/55 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <TransferSheetContent
        key={editingTransfer ? editingTransfer.id : `new-transfer-${slot}`}
        theme={theme}
        onToggleTheme={onToggleTheme}
        currency={editingTransfer?.currency || currency}
        slot={editingTransfer?.slot || slot}
        slotLabel={slotLabel}
        bankAccounts={bankAccounts}
        pocketBalances={pocketBalances}
        bankBalance={bankBalance}
        walletBalance={walletBalance}
        editingTransfer={editingTransfer}
        onSave={onSave}
        onDelete={onDelete}
        onClose={onClose}
      />
    </div>
  );
}
