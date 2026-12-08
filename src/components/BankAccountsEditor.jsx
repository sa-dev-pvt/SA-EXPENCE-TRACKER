import { useState } from 'react';
import { Check, Landmark, Plus, Trash2 } from 'lucide-react';
import { normalizeBankAccounts } from '../data/bankAccounts';

function getPlaceholders(currencyCode) {
  const code = String(currencyCode || '').toUpperCase();
  if (code === 'KWD') {
    return {
      bank1Name: 'e.g., KFH Bank, NBK, Salary Account',
      bank1Details: 'e.g., Salary ••4521, Main Bank',
      bank2Name: 'e.g., NBK Bank, Boubyan, Savings',
      bank2Details: 'e.g., Family Savings, Secondary',
    };
  }
  if (code === 'INR') {
    return {
      bank1Name: 'e.g., Federal Bank, NRE Account',
      bank1Details: 'e.g., NRE ••4521, Salary',
      bank2Name: 'e.g., Canara Bank, NRO Account',
      bank2Details: 'e.g., NRO Savings, UPI',
    };
  }
  return {
    bank1Name: 'e.g., Main Bank, Checking',
    bank1Details: 'e.g., Primary ••4521, Salary',
    bank2Name: 'e.g., Savings Bank, Reserve',
    bank2Details: 'e.g., Secondary Account',
  };
}

export default function BankAccountsEditor({
  bankAccounts,
  currencyCode = 'KWD',
  idPrefix = 'slot-bank',
  onSave,
  compact = false,
  showSaveButton = true,
  saveLabel = 'Save Bank Accounts',
}) {
  const initial = normalizeBankAccounts(bankAccounts);
  const placeholders = getPlaceholders(currencyCode);

  const [bank1Name, setBank1Name] = useState(initial.bank1.name);
  const [bank1Details, setBank1Details] = useState(initial.bank1.details);
  const [hasBank2, setHasBank2] = useState(Boolean(initial.bank2));
  const [bank2Name, setBank2Name] = useState(
    initial.bank2?.name || 'Bank 2'
  );
  const [bank2Details, setBank2Details] = useState(
    initial.bank2?.details || ''
  );

  const buildPayload = (
    nextHasBank2 = hasBank2,
    nextB1Name = bank1Name,
    nextB1Details = bank1Details,
    nextB2Name = bank2Name,
    nextB2Details = bank2Details
  ) =>
    normalizeBankAccounts({
      bank1: {
        name: nextB1Name.trim() || 'Bank',
        details: nextB1Details.trim(),
      },
      bank2: nextHasBank2
        ? {
            name: nextB2Name.trim() || 'Bank 2',
            details: nextB2Details.trim(),
          }
        : null,
    });

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave(buildPayload());
  };

  const handleAddSecondBank = () => {
    setHasBank2(true);
    if (!bank2Name.trim()) {
      setBank2Name('Bank 2');
    }
  };

  const handleRemoveSecondBank = () => {
    setHasBank2(false);
    if (!showSaveButton) {
      onSave(buildPayload(false));
    }
  };

  return (
    <form onSubmit={handleSubmit} className="min-w-0 w-full space-y-3">
      {/* Bank Account 1 (Default) */}
      <div
        className={`rounded-2xl border border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-900/70 ${
          compact ? 'p-3' : 'p-3.5'
        }`}
      >
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-sky-50 text-sky-600 dark:bg-sky-950/60 dark:text-sky-400">
              <Landmark className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
              {currencyCode} Bank Account 1
            </span>
          </div>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
            Default
          </span>
        </div>

        <div className="space-y-2">
          <div>
            <label
              htmlFor={`${idPrefix}-bank1-name`}
              className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400"
            >
              Bank Name
            </label>
            <input
              id={`${idPrefix}-bank1-name`}
              type="text"
              value={bank1Name}
              onChange={(e) => setBank1Name(e.target.value)}
              placeholder={placeholders.bank1Name}
              maxLength={28}
              className="h-10 min-w-0 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-base font-medium text-slate-900 placeholder-slate-400 transition focus:border-[#059669] focus:bg-white focus:outline-none sm:text-xs dark:border-slate-700 dark:bg-slate-800/70 dark:text-white dark:placeholder-slate-500 dark:focus:bg-slate-800"
            />
          </div>

          <div>
            <label
              htmlFor={`${idPrefix}-bank1-details`}
              className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400"
            >
              Details (Optional)
            </label>
            <input
              id={`${idPrefix}-bank1-details`}
              type="text"
              value={bank1Details}
              onChange={(e) => setBank1Details(e.target.value)}
              placeholder={placeholders.bank1Details}
              maxLength={36}
              className="h-10 min-w-0 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-base text-slate-900 placeholder-slate-400 transition focus:border-[#059669] focus:bg-white focus:outline-none sm:text-xs dark:border-slate-700 dark:bg-slate-800/70 dark:text-white dark:placeholder-slate-500 dark:focus:bg-slate-800"
            />
          </div>
        </div>
      </div>

      {/* Bank Account 2 (Optional) */}
      {hasBank2 ? (
        <div
          className={`rounded-2xl border border-emerald-200/80 bg-emerald-50/30 dark:border-emerald-900/50 dark:bg-emerald-950/20 ${
            compact ? 'p-3' : 'p-3.5'
          }`}
        >
          <div className="mb-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-100 text-[#059669] dark:bg-emerald-950/70 dark:text-emerald-400">
                <Landmark className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                {currencyCode} Bank Account 2
              </span>
            </div>

            <button
              type="button"
              onClick={handleRemoveSecondBank}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-rose-600 transition hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/50"
            >
              <Trash2 className="h-3 w-3" aria-hidden="true" />
              <span>Remove</span>
            </button>
          </div>

          <div className="space-y-2">
            <div>
              <label
                htmlFor={`${idPrefix}-bank2-name`}
                className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400"
              >
                Bank Name
              </label>
              <input
                id={`${idPrefix}-bank2-name`}
                type="text"
                value={bank2Name}
                onChange={(e) => setBank2Name(e.target.value)}
                placeholder={placeholders.bank2Name}
                maxLength={28}
                className="h-10 min-w-0 w-full rounded-xl border border-slate-200 bg-white px-3 text-base font-medium text-slate-900 placeholder-slate-400 transition focus:border-[#059669] focus:outline-none sm:text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:placeholder-slate-500"
              />
            </div>

            <div>
              <label
                htmlFor={`${idPrefix}-bank2-details`}
                className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400"
              >
                Details (Optional)
              </label>
              <input
                id={`${idPrefix}-bank2-details`}
                type="text"
                value={bank2Details}
                onChange={(e) => setBank2Details(e.target.value)}
                placeholder={placeholders.bank2Details}
                maxLength={36}
                className="h-10 min-w-0 w-full rounded-xl border border-slate-200 bg-white px-3 text-base text-slate-900 placeholder-slate-400 transition focus:border-[#059669] focus:outline-none sm:text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:placeholder-slate-500"
              />
            </div>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={handleAddSecondBank}
          className="flex h-10 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-dashed border-emerald-400/80 bg-emerald-50/40 px-3 text-xs font-semibold text-[#059669] transition hover:bg-emerald-50 dark:border-emerald-700/70 dark:bg-emerald-950/20 dark:text-emerald-400 dark:hover:bg-emerald-950/40"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Add 2nd Bank Account</span>
        </button>
      )}

      {showSaveButton && (
        <button
          type="submit"
          className="inline-flex h-10 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#059669] px-4 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-700 active:scale-[0.99]"
        >
          <Check className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{saveLabel}</span>
        </button>
      )}
    </form>
  );
}
