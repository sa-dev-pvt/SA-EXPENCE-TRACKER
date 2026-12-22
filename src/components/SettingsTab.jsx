import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronRight,
  CircleQuestionMark,
  Cloud,
  CloudOff,
  Coins,
  FileSpreadsheet,
  FileText,
  Landmark,
  Loader2,
  LogOut,
  Mail,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { getBanksForSlot } from '../data/bankAccounts';
import {
  OTHER_CURRENCIES,
  POPULAR_CURRENCIES,
  formatCurrencyOption,
} from '../data/currencies';
import { getSlotBankUsage } from '../data/transactions';
import { isSupabaseConfigured } from '../lib/supabase';
import { formatMonthLabel } from '../utils/dateUtils';
import BankAccountsEditor from './BankAccountsEditor';
import HelpGuideModal from './HelpGuideModal';

function SettingsCurrencySelect({ id, label, value, onChange }) {
  return (
    <div>
      <label
        htmlFor={id}
        className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-400"
      >
        {label}
      </label>
      <div className="relative">
        <select
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-10 min-w-0 w-full cursor-pointer appearance-none rounded-xl border border-slate-200 bg-white pr-8 pl-3 text-base font-semibold text-slate-900 transition focus:border-[#059669] focus:outline-none sm:text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
        >
          <optgroup label="Popular Currencies">
            {POPULAR_CURRENCIES.map((currency) => (
              <option key={currency.code} value={currency.code}>
                {formatCurrencyOption(currency)}
              </option>
            ))}
          </optgroup>
          <optgroup label="All World Currencies">
            {OTHER_CURRENCIES.map((currency) => (
              <option key={currency.code} value={currency.code}>
                {formatCurrencyOption(currency)}
              </option>
            ))}
          </optgroup>
        </select>
        <ChevronDown
          className="pointer-events-none absolute top-1/2 right-2.5 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500"
          aria-hidden="true"
        />
      </div>
    </div>
  );
}

export default function SettingsTab({
  user,
  selectedMonth,
  transactions,
  customCategories,
  onUpdateCurrencyPreferences,
  onUpdateSlotBanks,
  onClearAllData,
  onLogout,
  onOpenCloudAuth,
  onOpenPrivacyPolicy,
}) {
  const isCloudMode = Boolean(isSupabaseConfigured && user?.id);
  const isSingleMode = user.currencyMode === 'single';
  const [bankSettingsSlot, setBankSettingsSlot] = useState('primary');
  const activeBankSlot =
    !isSingleMode && bankSettingsSlot === 'secondary' ? 'secondary' : 'primary';
  const activeBankCurrency =
    activeBankSlot === 'secondary'
      ? user.secondaryCurrency
      : user.primaryCurrency;
  const activeSlotBanks = getBanksForSlot(user.slotBanks, activeBankSlot);
  const activeSlotUsage = getSlotBankUsage(
    transactions,
    activeBankSlot,
    user.primaryCurrency,
    user.secondaryCurrency,
    activeSlotBanks
  );
  const hasSameDualCurrencies =
    !isSingleMode && user.primaryCurrency === user.secondaryCurrency;
  const distinctTxCurrencies = Array.from(
    new Set(transactions.map((tx) => tx.currency).filter(Boolean))
  );
  const showExportCurrencyFilter =
    !isSingleMode || distinctTxCurrencies.length > 1;

  const filterOptions = (() => {
    if (hasSameDualCurrencies) {
      return [
        { key: 'all', label: 'All (Separated)' },
        { key: 'primary', label: `Primary (${user.primaryCurrency})` },
        { key: 'secondary', label: `Secondary (${user.secondaryCurrency})` },
      ];
    }

    const set = new Set([
      user.primaryCurrency,
      user.secondaryCurrency,
      ...distinctTxCurrencies,
    ]);
    const codes =
      set.has('INR') && set.has('KWD')
        ? ['INR', 'KWD']
        : Array.from(set).slice(0, 2);

    return [
      { key: 'all', label: 'All (Separated)' },
      ...codes.map((code) => ({ key: code, label: `${code} Only` })),
    ];
  })();

  const [exportScope, setExportScope] = useState('month');
  const [exportCurrency, setExportCurrency] = useState('all');
  const [currencySaved, setCurrencySaved] = useState(false);
  const [exportStatus, setExportStatus] = useState('');
  const [isClearModalOpen, setIsClearModalOpen] = useState(false);
  const [isClearing, setIsClearing] = useState(false);
  const [clearSuccess, setClearSuccess] = useState(false);
  const [isHelpGuideOpen, setIsHelpGuideOpen] = useState(false);

  useEffect(() => {
    if (!isClearModalOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !isClearing) {
        setIsClearModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isClearModalOpen, isClearing]);

  const showSavedBadge = () => {
    setCurrencySaved(true);
    setTimeout(() => setCurrencySaved(false), 2000);
  };

  const handleModeChange = (mode) => {
    onUpdateCurrencyPreferences({ currencyMode: mode });
    showSavedBadge();
  };

  const handlePrimaryChange = (code) => {
    onUpdateCurrencyPreferences({ primaryCurrency: code });
    showSavedBadge();
  };

  const handleSecondaryChange = (code) => {
    onUpdateCurrencyPreferences({ secondaryCurrency: code });
    showSavedBadge();
  };

  const handleSaveSlotBanks = (nextBanks) => {
    onUpdateSlotBanks?.(activeBankSlot, nextBanks);
    showSavedBadge();
  };

  const activeExportFilter = filterOptions.some(
    (opt) => opt.key === exportCurrency
  )
    ? exportCurrency
    : 'all';

  const resolvedExportFilter = showExportCurrencyFilter
    ? activeExportFilter
    : user.primaryCurrency;

  const handleExportExcel = async () => {
    const { exportTransactionsToExcel } = await import(
      '../utils/exportReports'
    );
    const { count, filename } = exportTransactionsToExcel({
      user,
      transactions,
      customCategories,
      scope: exportScope,
      selectedMonth,
      currencyFilter: resolvedExportFilter,
    });
    setExportStatus(`Downloaded ${filename} (${count} entries).`);
    setTimeout(() => setExportStatus(''), 3500);
  };

  const handleExportPdf = async () => {
    const { exportTransactionsToPdf } = await import('../utils/exportReports');
    const { count, filename } = exportTransactionsToPdf({
      user,
      transactions,
      customCategories,
      scope: exportScope,
      selectedMonth,
      currencyFilter: resolvedExportFilter,
    });
    setExportStatus(`Downloaded ${filename} (${count} entries).`);
    setTimeout(() => setExportStatus(''), 3500);
  };

  const handleConfirmClearAll = async () => {
    setIsClearing(true);
    const res = await onClearAllData();
    setIsClearing(false);
    setIsClearModalOpen(false);
    if (!res?.error) {
      setClearSuccess(true);
      setTimeout(() => setClearSuccess(false), 3000);
    }
  };

  return (
    <div className="animate-screen-enter space-y-5 px-4 pt-4 pb-6 sm:px-5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Settings
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Account profile, currencies &amp; financial exports
          </p>
        </div>

        {currencySaved && (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-[#059669] dark:bg-emerald-950/60 dark:text-emerald-400">
            <Check className="h-3 w-3" aria-hidden="true" />
            Saved
          </span>
        )}
      </div>

      {/* Cloud Storage & Backup Card */}
      <section
        aria-label="Cloud Storage and Backup"
        className={`rounded-2xl border p-4 ${
          isCloudMode
            ? 'border-emerald-200/80 bg-emerald-50/50 dark:border-emerald-900/60 dark:bg-emerald-950/25'
            : 'border-slate-200/80 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-800/50'
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                isCloudMode
                  ? 'bg-emerald-100 text-[#059669] dark:bg-emerald-950 dark:text-emerald-400'
                  : 'bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400'
              }`}
            >
              {isCloudMode ? (
                <Cloud className="h-5 w-5" aria-hidden="true" />
              ) : (
                <CloudOff className="h-5 w-5" aria-hidden="true" />
              )}
            </div>

            <div className="min-w-0">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Cloud Storage &amp; Backup
              </h3>
              {isCloudMode ? (
                <p className="truncate text-xs font-medium text-slate-600 dark:text-slate-300">
                  {user.email}
                </p>
              ) : (
                <p className="text-xs font-medium text-amber-700 dark:text-amber-400">
                  Local Mode (Not backed up to cloud)
                </p>
              )}
            </div>
          </div>

          {isCloudMode && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-[10px] font-bold text-[#059669] dark:bg-emerald-950/80 dark:text-emerald-400">
              <Check className="h-3 w-3" aria-hidden="true" />
              Cloud Sync Active
            </span>
          )}
        </div>

        <div className="mt-3.5">
          {isCloudMode ? (
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 active:scale-[0.99] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onOpenCloudAuth?.('signup')}
              className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#059669] px-4 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-700 active:scale-[0.99]"
            >
              <Cloud className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>Connect Gmail for Cloud Storage</span>
            </button>
          )}
        </div>
      </section>

      {/* User Details & Currency Preferences Card */}
      <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200/80 bg-slate-50/60 dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-800/50">
        <div className="flex items-center gap-3 p-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-[#059669] dark:bg-emerald-950 dark:text-emerald-400">
            <User className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Account Mode
            </p>
            <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
              {isCloudMode ? user.name : 'Guest (Local Device)'}
            </p>
          </div>
          {isCloudMode && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-[#059669] dark:bg-emerald-950/60 dark:text-emerald-400">
              <Cloud className="h-3 w-3" aria-hidden="true" />
              Cloud Sync
            </span>
          )}
        </div>

        {isCloudMode && user.email && (
          <div className="flex items-center gap-3 p-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-200/70 text-slate-600 dark:bg-slate-700/70 dark:text-slate-300">
              <Mail className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Connected Gmail
              </p>
              <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                {user.email}
              </p>
            </div>
          </div>
        )}

        <div className="space-y-3 p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
            <Coins
              className="h-4 w-4 text-[#059669] dark:text-emerald-400"
              aria-hidden="true"
            />
            <span>Currency Preferences</span>
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-medium text-slate-500 dark:text-slate-400">
              Currency Display Mode
            </span>
            <div
              role="radiogroup"
              aria-label="Currency Display Mode"
              className="grid grid-cols-2 gap-1 rounded-full border border-slate-200 bg-slate-100 p-1 dark:border-slate-700 dark:bg-slate-900"
            >
              <button
                type="button"
                role="radio"
                aria-checked={isSingleMode}
                onClick={() => handleModeChange('single')}
                className={`cursor-pointer rounded-full px-2 py-1.5 text-[11px] font-semibold transition ${
                  isSingleMode
                    ? 'bg-[#059669] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                Single Currency
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={!isSingleMode}
                onClick={() => handleModeChange('dual')}
                className={`cursor-pointer rounded-full px-2 py-1.5 text-[11px] font-semibold transition ${
                  !isSingleMode
                    ? 'bg-[#059669] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                Dual Currency
              </button>
            </div>
          </div>

          <SettingsCurrencySelect
            id="settings-primary-currency"
            label="Primary Currency"
            value={user.primaryCurrency}
            onChange={handlePrimaryChange}
          />

          {!isSingleMode && (
            <SettingsCurrencySelect
              id="settings-secondary-currency"
              label="Secondary Currency"
              value={user.secondaryCurrency}
              onChange={handleSecondaryChange}
            />
          )}
        </div>
      </div>

      {/* Customizable Bank Accounts (Up to 3 per active currency slot) */}
      <section
        aria-label="Bank Accounts"
        className="space-y-3 rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-800/40"
      >
        <div>
          <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
            <Landmark
              className="h-4 w-4 text-[#059669] dark:text-emerald-400"
              aria-hidden="true"
            />
            <span>Bank Accounts</span>
          </h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Configure up to 3 bank accounts per currency alongside Wallet (By Hand)
          </p>
        </div>

        {!isSingleMode && (
          <div
            role="tablist"
            aria-label="Select Currency Slot Bank Settings"
            className="grid grid-cols-2 gap-1 rounded-full border border-slate-200 bg-slate-100 p-1 dark:border-slate-700 dark:bg-slate-900"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeBankSlot === 'primary'}
              onClick={() => setBankSettingsSlot('primary')}
              className={`cursor-pointer truncate rounded-full px-2 py-1.5 text-[11px] font-semibold transition ${
                activeBankSlot === 'primary'
                  ? 'bg-[#059669] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              {hasSameDualCurrencies
                ? `Primary (${user.primaryCurrency})`
                : user.primaryCurrency}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeBankSlot === 'secondary'}
              onClick={() => setBankSettingsSlot('secondary')}
              className={`cursor-pointer truncate rounded-full px-2 py-1.5 text-[11px] font-semibold transition ${
                activeBankSlot === 'secondary'
                  ? 'bg-[#059669] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              {hasSameDualCurrencies
                ? `Secondary (${user.secondaryCurrency})`
                : user.secondaryCurrency}
            </button>
          </div>
        )}

        <BankAccountsEditor
          key={`${activeBankSlot}-${activeBankCurrency}-${JSON.stringify(activeSlotBanks)}`}
          bankAccounts={activeSlotBanks}
          currencyCode={activeBankCurrency}
          idPrefix={`settings-${activeBankSlot}`}
          slotUsage={activeSlotUsage}
          onSave={handleSaveSlotBanks}
        />
      </section>

      {/* Export Financial Report Card */}
      <section
        aria-label="Export Financial Report"
        className="space-y-3.5 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-800/40"
      >
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Export Financial Report
          </h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Download formatted Excel workbooks or PDF statements
          </p>
        </div>

        {/* Scope Selector */}
        <div>
          <span className="mb-1.5 block text-[11px] font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
            Report Scope
          </span>
          <div className="grid grid-cols-2 rounded-full border border-slate-200 bg-slate-100 p-1 dark:border-slate-700 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setExportScope('month')}
              className={`cursor-pointer rounded-full py-1.5 text-xs font-semibold transition ${
                exportScope === 'month'
                  ? 'bg-[#059669] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              {formatMonthLabel(selectedMonth)}
            </button>
            <button
              type="button"
              onClick={() => setExportScope('all')}
              className={`cursor-pointer rounded-full py-1.5 text-xs font-semibold transition ${
                exportScope === 'all'
                  ? 'bg-[#059669] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              All Transactions
            </button>
          </div>
        </div>

        {/* Currency Filter (Dual Mode or Multi-Currency Data) */}
        {showExportCurrencyFilter && (
          <div>
            <span className="mb-1.5 block text-[11px] font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
              Currency Filter
            </span>
            <div className="grid grid-cols-3 gap-1 rounded-full border border-slate-200 bg-slate-100 p-1 dark:border-slate-700 dark:bg-slate-800">
              {filterOptions.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setExportCurrency(opt.key)}
                  className={`cursor-pointer truncate rounded-full px-1.5 py-1.5 text-[11px] font-semibold transition ${
                    activeExportFilter === opt.key
                      ? 'bg-[#059669] text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Download Buttons */}
        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#059669] px-3 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-700 active:scale-[0.99]"
          >
            <FileSpreadsheet className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Excel (.xlsx)</span>
          </button>

          <button
            type="button"
            onClick={handleExportPdf}
            className="inline-flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-900 px-3 text-xs font-semibold text-white shadow-xs transition hover:bg-slate-800 active:scale-[0.99] dark:border-slate-700 dark:bg-slate-700 dark:hover:bg-slate-600"
          >
            <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>PDF (.pdf)</span>
          </button>
        </div>

        {exportStatus && (
          <p
            role="status"
            className="rounded-xl bg-emerald-50 px-3 py-2 text-center text-xs font-medium text-[#059669] dark:bg-emerald-950/50 dark:text-emerald-400"
          >
            {exportStatus}
          </p>
        )}
      </section>

      {/* Clear All Data Action */}
      <div className="pt-1">
        <button
          type="button"
          onClick={() => setIsClearModalOpen(true)}
          className="inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border border-rose-200 bg-white px-4 text-sm font-semibold text-rose-600 transition hover:border-rose-300 hover:bg-rose-50/70 active:scale-[0.99] dark:border-rose-900/60 dark:bg-slate-800 dark:text-rose-400 dark:hover:bg-rose-950/40"
        >
          {clearSuccess ? (
            <>
              <Check
                className="h-4 w-4 text-[#059669] dark:text-emerald-400"
                aria-hidden="true"
              />
              <span className="text-[#059669] dark:text-emerald-400">
                All Data Cleared!
              </span>
            </>
          ) : (
            <>
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              <span>Clear All Data</span>
            </>
          )}
        </button>
      </div>

      {/* Help & Guide Card */}
      <button
        type="button"
        onClick={() => setIsHelpGuideOpen(true)}
        className="flex w-full cursor-pointer items-center gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4 text-left transition hover:border-emerald-200 hover:bg-emerald-50/40 active:scale-[0.99] dark:border-slate-800 dark:bg-slate-800/50 dark:hover:border-emerald-900/70 dark:hover:bg-emerald-950/20"
      >
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-[#059669] dark:bg-emerald-950 dark:text-emerald-400">
          <CircleQuestionMark className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-slate-900 dark:text-white">
            Help &amp; Guide
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            How to use accounts, transfers, offline sync &amp; support
          </p>
        </div>
        <ChevronRight
          className="h-4 w-4 shrink-0 text-slate-400 dark:text-slate-500"
          aria-hidden="true"
        />
      </button>

      {/* App Version & Attribution Footer */}
      <footer className="pt-2 pb-1 text-center">
        <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
          SA Expence Tracker • v1.1.0
        </p>
        <p className="mt-0.5 text-[11px] font-medium text-slate-400 dark:text-slate-500">
          Powered by SA Dev
        </p>
        <a
          href="/privacy"
          onClick={(e) => {
            if (onOpenPrivacyPolicy) {
              e.preventDefault();
              onOpenPrivacyPolicy();
            }
          }}
          className="mt-1 inline-block text-[11px] font-medium text-slate-400 underline-offset-2 transition hover:text-[#059669] hover:underline dark:text-slate-500 dark:hover:text-emerald-400"
        >
          Privacy Policy
        </a>
      </footer>

      <HelpGuideModal
        isOpen={isHelpGuideOpen}
        onClose={() => setIsHelpGuideOpen(false)}
      />

      {/* Clear All Data Confirmation Modal */}
      {isClearModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="clear-data-modal-title"
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 p-4 backdrop-blur-xs sm:items-center"
          onClick={() => {
            if (!isClearing) setIsClearModalOpen(false);
          }}
        >
          <div
            className="animate-screen-enter relative w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-6 text-center shadow-2xl dark:border-slate-800 dark:bg-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              disabled={isClearing}
              onClick={() => setIsClearModalOpen(false)}
              aria-label="Close confirmation modal"
              className="absolute top-4 right-4 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>

            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
              <AlertTriangle className="h-7 w-7" aria-hidden="true" />
            </div>

            <h3
              id="clear-data-modal-title"
              className="mt-4 text-base font-bold text-slate-900 dark:text-white"
            >
              Clear All Data
            </h3>

            <p className="mt-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              Are you sure you want to permanently delete all your expenses,
              income, and categories and reset everything to zero?
            </p>

            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={isClearing}
                onClick={() => setIsClearModalOpen(false)}
                className="flex h-11 cursor-pointer items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={isClearing}
                onClick={handleConfirmClearAll}
                className="flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-rose-600 text-xs font-semibold text-white shadow-sm transition hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isClearing && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                )}
                <span>{isClearing ? 'Clearing...' : 'Delete All'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
