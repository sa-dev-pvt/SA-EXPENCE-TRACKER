import { useState } from 'react';
import {
  Check,
  ChevronDown,
  Cloud,
  Coins,
  FileSpreadsheet,
  FileText,
  LogOut,
  Mail,
  RotateCcw,
  User,
} from 'lucide-react';
import {
  OTHER_CURRENCIES,
  POPULAR_CURRENCIES,
  formatCurrencyOption,
} from '../data/currencies';
import { isSupabaseConfigured } from '../lib/supabase';
import { formatMonthLabel } from '../utils/dateUtils';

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
          className="h-10 w-full cursor-pointer appearance-none rounded-xl border border-slate-200 bg-white pr-8 pl-3 text-xs font-semibold text-slate-900 transition focus:border-[#059669] focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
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
  onUpdateCurrencies,
  onResetSampleData,
  onLogout,
}) {
  const [exportScope, setExportScope] = useState('month');
  const [exportCurrency, setExportCurrency] = useState('both');
  const [currencySaved, setCurrencySaved] = useState(false);
  const [exportStatus, setExportStatus] = useState('');
  const [resetSuccess, setResetSuccess] = useState(false);

  const handlePrimaryChange = (code) => {
    onUpdateCurrencies(code, user.secondaryCurrency);
    setCurrencySaved(true);
    setTimeout(() => setCurrencySaved(false), 2000);
  };

  const handleSecondaryChange = (code) => {
    onUpdateCurrencies(user.primaryCurrency, code);
    setCurrencySaved(true);
    setTimeout(() => setCurrencySaved(false), 2000);
  };

  const handleExportExcel = async () => {
    const { exportTransactionsToExcel } = await import(
      '../utils/exportReports'
    );
    const count = exportTransactionsToExcel({
      user,
      transactions,
      customCategories,
      scope: exportScope,
      selectedMonth,
      currencyFilter: exportCurrency,
    });
    setExportStatus(`Downloaded Excel report (${count} entries).`);
    setTimeout(() => setExportStatus(''), 3000);
  };

  const handleExportPdf = async () => {
    const { exportTransactionsToPdf } = await import('../utils/exportReports');
    const count = exportTransactionsToPdf({
      user,
      transactions,
      customCategories,
      scope: exportScope,
      selectedMonth,
      currencyFilter: exportCurrency,
    });
    setExportStatus(`Downloaded PDF statement (${count} entries).`);
    setTimeout(() => setExportStatus(''), 3000);
  };

  const handleReset = () => {
    onResetSampleData();
    setResetSuccess(true);
    setTimeout(() => setResetSuccess(false), 2500);
  };

  return (
    <div className="animate-screen-enter space-y-5 px-4 pt-4 pb-6 sm:px-5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Settings
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Account profile, currencies & financial exports
          </p>
        </div>

        {currencySaved && (
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-[#059669] dark:bg-emerald-950/60 dark:text-emerald-400">
            <Check className="h-3 w-3" aria-hidden="true" />
            Saved
          </span>
        )}
      </div>

      {/* User Details & Currency Preferences Card */}
      <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200/80 bg-slate-50/60 dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-800/50">
        <div className="flex items-center gap-3 p-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-[#059669] dark:bg-emerald-950 dark:text-emerald-400">
            <User className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Full Name
            </p>
            <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
              {user.name}
            </p>
          </div>
          {isSupabaseConfigured && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-[#059669] dark:bg-emerald-950/60 dark:text-emerald-400">
              <Cloud className="h-3 w-3" aria-hidden="true" />
              Cloud Sync
            </span>
          )}
        </div>

        <div className="flex items-center gap-3 p-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-200/70 text-slate-600 dark:bg-slate-700/70 dark:text-slate-300">
            <Mail className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Email
            </p>
            <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
              {user.email}
            </p>
          </div>
        </div>

        <div className="space-y-3 p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
            <Coins
              className="h-4 w-4 text-[#059669] dark:text-emerald-400"
              aria-hidden="true"
            />
            <span>Currency Preferences</span>
          </div>

          <SettingsCurrencySelect
            id="settings-primary-currency"
            label="Primary Currency"
            value={user.primaryCurrency}
            onChange={handlePrimaryChange}
          />

          <SettingsCurrencySelect
            id="settings-secondary-currency"
            label="Secondary Currency"
            value={user.secondaryCurrency}
            onChange={handleSecondaryChange}
          />
        </div>
      </div>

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

        {/* Currency Selector */}
        <div>
          <span className="mb-1.5 block text-[11px] font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
            Currencies Included
          </span>
          <div className="grid grid-cols-3 rounded-full border border-slate-200 bg-slate-100 p-1 dark:border-slate-700 dark:bg-slate-800">
            {[
              { key: 'primary', label: user.primaryCurrency },
              { key: 'secondary', label: user.secondaryCurrency },
              { key: 'both', label: 'Both' },
            ].map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setExportCurrency(opt.key)}
                className={`cursor-pointer rounded-full py-1.5 text-xs font-semibold transition ${
                  exportCurrency === opt.key
                    ? 'bg-[#059669] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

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

      {/* Reset & Logout Actions */}
      <div className="space-y-3 pt-1">
        <button
          type="button"
          onClick={handleReset}
          className="inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:border-emerald-500/50 hover:bg-slate-50 active:scale-[0.99] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          {resetSuccess ? (
            <>
              <Check
                className="h-4 w-4 text-[#059669] dark:text-emerald-400"
                aria-hidden="true"
              />
              <span className="text-[#059669] dark:text-emerald-400">
                Sample Data Restored!
              </span>
            </>
          ) : (
            <>
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Reset / Load Sample Data</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onLogout}
          className="inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-rose-600 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-rose-700 active:scale-[0.99] focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2 dark:bg-rose-600 dark:hover:bg-rose-500 dark:focus-visible:ring-offset-slate-900"
        >
          <LogOut className="h-4 w-4" aria-hidden="true" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );
}
