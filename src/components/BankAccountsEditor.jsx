import { useState } from 'react';
import { AlertCircle, Check, Landmark, Plus, Trash2 } from 'lucide-react';
import { normalizeBankAccounts } from '../data/bankAccounts';
import { formatCurrencyValue } from '../data/currencies';

function getPlaceholders(currencyCode) {
  const code = String(currencyCode || '').toUpperCase();
  if (code === 'KWD') {
    return {
      bank1Name: 'e.g., KFH Bank, NBK, Salary Account',
      bank1Details: 'e.g., Salary ••4521, Main Bank',
      bank2Name: 'e.g., NBK Bank, Boubyan, Savings',
      bank2Details: 'e.g., Family Savings, Secondary',
      bank3Name: 'e.g., Gulf Bank, Credit Card, Savings',
      bank3Details: 'e.g., Credit Card ••8812, Reserve',
    };
  }
  if (code === 'INR') {
    return {
      bank1Name: 'e.g., Federal Bank, NRE Account',
      bank1Details: 'e.g., NRE ••4521, Salary',
      bank2Name: 'e.g., Canara Bank, NRO Account',
      bank2Details: 'e.g., NRO Savings, UPI',
      bank3Name: 'e.g., HDFC Bank, SBI, Credit Card',
      bank3Details: 'e.g., NRO / Savings / UPI ••9012',
    };
  }
  return {
    bank1Name: 'e.g., Main Bank, Checking',
    bank1Details: 'e.g., Primary ••4521, Salary',
    bank2Name: 'e.g., Savings Bank, Reserve',
    bank2Details: 'e.g., Secondary Account',
    bank3Name: 'e.g., Credit Card, Investment Bank',
    bank3Details: 'e.g., Reserve / Card ••9012',
  };
}

function OptionalBankCard({
  indexLabel,
  currencyCode,
  nameId,
  detailsId,
  nameValue,
  detailsValue,
  namePlaceholder,
  detailsPlaceholder,
  accentClass,
  onChangeName,
  onChangeDetails,
  onRemove,
  compact,
}) {
  return (
    <div
      className={`rounded-2xl border ${accentClass.card} ${
        compact ? 'p-3' : 'p-3.5'
      }`}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <span
            className={`flex h-6 w-6 items-center justify-center rounded-lg ${accentClass.icon}`}
          >
            <Landmark className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
            {currencyCode} {indexLabel}
          </span>
        </div>

        <button
          type="button"
          onClick={onRemove}
          className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-rose-600 transition hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/50"
        >
          <Trash2 className="h-3 w-3" aria-hidden="true" />
          <span>Remove</span>
        </button>
      </div>

      <div className="space-y-2">
        <div>
          <label
            htmlFor={nameId}
            className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400"
          >
            Bank Name
          </label>
          <input
            id={nameId}
            type="text"
            value={nameValue}
            onChange={(e) => onChangeName(e.target.value)}
            placeholder={namePlaceholder}
            maxLength={28}
            className="h-10 min-w-0 w-full rounded-xl border border-slate-200 bg-white px-3 text-base font-medium text-slate-900 placeholder-slate-400 transition focus:border-[#059669] focus:outline-none sm:text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:placeholder-slate-500"
          />
        </div>

        <div>
          <label
            htmlFor={detailsId}
            className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400"
          >
            Details (Optional)
          </label>
          <input
            id={detailsId}
            type="text"
            value={detailsValue}
            onChange={(e) => onChangeDetails(e.target.value)}
            placeholder={detailsPlaceholder}
            maxLength={36}
            className="h-10 min-w-0 w-full rounded-xl border border-slate-200 bg-white px-3 text-base text-slate-900 placeholder-slate-400 transition focus:border-[#059669] focus:outline-none sm:text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:placeholder-slate-500"
          />
        </div>
      </div>
    </div>
  );
}

export default function BankAccountsEditor({
  bankAccounts,
  currencyCode = 'KWD',
  idPrefix = 'slot-bank',
  slotUsage = null,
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

  const [hasBank3, setHasBank3] = useState(Boolean(initial.bank3));
  const [bank3Name, setBank3Name] = useState(
    initial.bank3?.name || 'Bank 3'
  );
  const [bank3Details, setBank3Details] = useState(
    initial.bank3?.details || ''
  );

  const [removeWarning, setRemoveWarning] = useState('');

  const buildPayload = ({
    nextHasBank2 = hasBank2,
    nextHasBank3 = hasBank3,
  } = {}) =>
    normalizeBankAccounts({
      bank1: {
        name: bank1Name.trim() || 'Bank',
        details: bank1Details.trim(),
      },
      bank2: nextHasBank2
        ? {
            name: bank2Name.trim() || 'Bank 2',
            details: bank2Details.trim(),
          }
        : null,
      bank3: nextHasBank3
        ? {
            name: bank3Name.trim() || 'Bank 3',
            details: bank3Details.trim(),
          }
        : null,
    });

  const handleSubmit = (e) => {
    e.preventDefault();
    setRemoveWarning('');
    onSave(buildPayload());
  };

  const canSafelyHideBank = (pocketKey, displayName) => {
    const usage = slotUsage?.[pocketKey];
    if (!usage) return true;
    if (usage.count > 0 || Math.abs(usage.balance) > 0) {
      const balStr = `${usage.balance < 0 ? '-' : ''}${formatCurrencyValue(
        usage.balance,
        currencyCode
      )}`;
      setRemoveWarning(
        `Cannot hide "${displayName}": it has ${usage.count} recorded ${
          usage.count === 1 ? 'transaction' : 'transactions'
        } (Balance: ${balStr}). Transactions are never deleted—clear or move them first.`
      );
      return false;
    }
    return true;
  };

  const handleAddSecondBank = () => {
    setRemoveWarning('');
    setHasBank2(true);
    if (!bank2Name.trim()) {
      setBank2Name('Bank 2');
    }
  };

  const handleRemoveSecondBank = () => {
    if (!canSafelyHideBank('bank2', bank2Name.trim() || 'Bank 2')) return;
    setRemoveWarning('');
    setHasBank2(false);
    if (!showSaveButton) {
      onSave(buildPayload({ nextHasBank2: false }));
    }
  };

  const handleAddThirdBank = () => {
    setRemoveWarning('');
    setHasBank3(true);
    if (!bank3Name.trim()) {
      setBank3Name('Bank 3');
    }
  };

  const handleRemoveThirdBank = () => {
    if (!canSafelyHideBank('bank3', bank3Name.trim() || 'Bank 3')) return;
    setRemoveWarning('');
    setHasBank3(false);
    if (!showSaveButton) {
      onSave(buildPayload({ nextHasBank3: false }));
    }
  };

  return (
    <form onSubmit={handleSubmit} className="min-w-0 w-full space-y-3">
      {removeWarning && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-[11px] leading-relaxed font-medium text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-300"
        >
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{removeWarning}</span>
        </div>
      )}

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
        <OptionalBankCard
          indexLabel="Bank Account 2"
          currencyCode={currencyCode}
          nameId={`${idPrefix}-bank2-name`}
          detailsId={`${idPrefix}-bank2-details`}
          nameValue={bank2Name}
          detailsValue={bank2Details}
          namePlaceholder={placeholders.bank2Name}
          detailsPlaceholder={placeholders.bank2Details}
          accentClass={{
            card: 'border-emerald-200/80 bg-emerald-50/30 dark:border-emerald-900/50 dark:bg-emerald-950/20',
            icon: 'bg-emerald-100 text-[#059669] dark:bg-emerald-950/70 dark:text-emerald-400',
          }}
          onChangeName={setBank2Name}
          onChangeDetails={setBank2Details}
          onRemove={handleRemoveSecondBank}
          compact={compact}
        />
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

      {/* Bank Account 3 (Optional) */}
      {hasBank3 ? (
        <OptionalBankCard
          indexLabel="Bank Account 3"
          currencyCode={currencyCode}
          nameId={`${idPrefix}-bank3-name`}
          detailsId={`${idPrefix}-bank3-details`}
          nameValue={bank3Name}
          detailsValue={bank3Details}
          namePlaceholder={placeholders.bank3Name}
          detailsPlaceholder={placeholders.bank3Details}
          accentClass={{
            card: 'border-violet-200/80 bg-violet-50/30 dark:border-violet-900/50 dark:bg-violet-950/20',
            icon: 'bg-violet-100 text-violet-600 dark:bg-violet-950/70 dark:text-violet-400',
          }}
          onChangeName={setBank3Name}
          onChangeDetails={setBank3Details}
          onRemove={handleRemoveThirdBank}
          compact={compact}
        />
      ) : (
        hasBank2 && (
          <button
            type="button"
            onClick={handleAddThirdBank}
            className="flex h-10 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-dashed border-violet-400/80 bg-violet-50/40 px-3 text-xs font-semibold text-violet-700 transition hover:bg-violet-50 dark:border-violet-700/70 dark:bg-violet-950/20 dark:text-violet-300 dark:hover:bg-violet-950/40"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add 3rd Bank Account</span>
          </button>
        )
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
