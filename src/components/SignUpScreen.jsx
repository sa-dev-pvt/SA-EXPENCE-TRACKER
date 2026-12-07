import { useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  User,
} from 'lucide-react';
import {
  OTHER_CURRENCIES,
  POPULAR_CURRENCIES,
  formatCurrencyOption,
} from '../data/currencies';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import ThemeToggle from './ThemeToggle';
import WalletBadge from './WalletBadge';

function CurrencySelect({ id, label, value, onChange, helperText }) {
  return (
    <div>
      <label
        htmlFor={id}
        className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
      >
        {label}
      </label>
      <div className="relative">
        <select
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-12 min-w-0 w-full cursor-pointer appearance-none rounded-xl border border-slate-200 bg-slate-50/70 pr-10 pl-3.5 text-base font-medium text-slate-900 transition focus:border-[#059669] focus:bg-white focus:ring-2 focus:ring-[#059669]/20 focus:outline-none sm:text-sm dark:border-slate-700 dark:bg-slate-800/70 dark:text-white dark:focus:border-emerald-500 dark:focus:bg-slate-800"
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
          className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500"
          aria-hidden="true"
        />
      </div>
      {helperText && (
        <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
          {helperText}
        </p>
      )}
    </div>
  );
}

export default function SignUpScreen({
  theme,
  onToggleTheme,
  onBackToLogin,
  onVerificationRequired,
  onSuccess,
  onOpenPrivacyPolicy,
}) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [currencyMode, setCurrencyMode] = useState('single');
  const [primaryCurrency, setPrimaryCurrency] = useState('INR');
  const [secondaryCurrency, setSecondaryCurrency] = useState('KWD');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();

    if (!trimmedName || trimmedName.length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!password || password.length < 6) {
      setError('Please create a password (at least 6 characters).');
      return;
    }

    if (!isSupabaseConfigured || !supabase) {
      onSuccess({
        name: trimmedName,
        email: trimmedEmail,
        primaryCurrency,
        secondaryCurrency,
        currencyMode,
      });
      return;
    }

    setLoading(true);
    const { data, error: signUpError } = await supabase.auth.signUp({
      email: trimmedEmail,
      password,
      options: {
        emailRedirectTo: window.location.origin,
        data: {
          full_name: trimmedName,
          primary_currency: primaryCurrency,
          secondary_currency: secondaryCurrency,
          currency_mode: currencyMode,
        },
      },
    });
    setLoading(false);

    if (signUpError) {
      setError(signUpError.message || 'Unable to create account.');
      return;
    }

    // Supabase returns empty identities array when email is already registered
    if (
      data?.user &&
      Array.isArray(data.user.identities) &&
      data.user.identities.length === 0
    ) {
      setError(
        'An account with this email already exists. Please log in or verify your inbox.'
      );
      return;
    }

    try {
      localStorage.setItem(
        'sa_expence_user',
        JSON.stringify({
          id: data?.user?.id || null,
          name: trimmedName,
          email: trimmedEmail,
          primaryCurrency,
          secondaryCurrency,
          currencyMode,
        })
      );
    } catch {
      // Ignore storage errors
    }

    // Email confirmation pending: do NOT log in yet — show Verify Your Email screen
    if (data?.user && !data?.session) {
      onVerificationRequired(trimmedEmail);
      return;
    }

    if (data?.session) {
      onSuccess({
        name: trimmedName,
        email: trimmedEmail,
        primaryCurrency,
        secondaryCurrency,
        currencyMode,
        session: data.session,
      });
    }
  };

  return (
    <div className="animate-screen-enter flex flex-1 flex-col">
      {/* Top Bar: Back arrow on top-left, Theme toggle on top-right */}
      <div className="flex items-center justify-between px-5 pt-5 sm:px-7 sm:pt-6">
        <button
          type="button"
          onClick={onBackToLogin}
          aria-label="Back to Login"
          className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-700 transition hover:border-emerald-500/50 hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 dark:hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        </button>

        <ThemeToggle theme={theme} onToggle={onToggleTheme} />
      </div>

      {/* Form Area */}
      <div className="flex flex-1 flex-col justify-center px-6 pt-3 pb-7 sm:px-8 sm:pb-8">
        {/* Compact Header */}
        <div className="mb-5 flex flex-col items-center text-center">
          <WalletBadge compact />
          <h1 className="mt-3 text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            Create Account
          </h1>
          <p className="mt-0.5 text-xs font-semibold tracking-wider text-[#059669] uppercase dark:text-emerald-400">
            SA EXPENCE TRACKER
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
          {/* Full Name */}
          <div>
            <label
              htmlFor="signup-name"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Full Name
            </label>
            <div className="relative">
              <User
                className="pointer-events-none absolute top-1/2 left-3.5 h-5 w-5 -translate-y-1/2 text-slate-400 dark:text-slate-500"
                aria-hidden="true"
              />
              <input
                id="signup-name"
                type="text"
                autoComplete="name"
                placeholder="Enter your full name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/70 pr-4 pl-11 text-base text-slate-900 placeholder-slate-400 transition focus:border-[#059669] focus:bg-white focus:ring-2 focus:ring-[#059669]/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800/70 dark:text-white dark:placeholder-slate-500 dark:focus:border-emerald-500 dark:focus:bg-slate-800"
              />
            </div>
          </div>

          {/* Email */}
          <div>
            <label
              htmlFor="signup-email"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Email
            </label>
            <div className="relative">
              <Mail
                className="pointer-events-none absolute top-1/2 left-3.5 h-5 w-5 -translate-y-1/2 text-slate-400 dark:text-slate-500"
                aria-hidden="true"
              />
              <input
                id="signup-email"
                type="email"
                autoComplete="email"
                inputMode="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/70 pr-4 pl-11 text-base text-slate-900 placeholder-slate-400 transition focus:border-[#059669] focus:bg-white focus:ring-2 focus:ring-[#059669]/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800/70 dark:text-white dark:placeholder-slate-500 dark:focus:border-emerald-500 dark:focus:bg-slate-800"
              />
            </div>
          </div>

          {/* Password */}
          <div>
            <label
              htmlFor="signup-password"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Password
            </label>
            <div className="relative">
              <Lock
                className="pointer-events-none absolute top-1/2 left-3.5 h-5 w-5 -translate-y-1/2 text-slate-400 dark:text-slate-500"
                aria-hidden="true"
              />
              <input
                id="signup-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                placeholder="At least 6 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/70 pr-12 pl-11 text-base text-slate-900 placeholder-slate-400 transition focus:border-[#059669] focus:bg-white focus:ring-2 focus:ring-[#059669]/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800/70 dark:text-white dark:placeholder-slate-500 dark:focus:border-emerald-500 dark:focus:bg-slate-800"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute top-1/2 right-2 flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-200/60 hover:text-slate-600 dark:text-slate-500 dark:hover:bg-slate-700/60 dark:hover:text-slate-300"
              >
                {showPassword ? (
                  <EyeOff className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <Eye className="h-5 w-5" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {/* Currency Display Mode */}
          <div>
            <span className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300">
              Currency Display Mode
            </span>
            <div
              role="radiogroup"
              aria-label="Currency Display Mode"
              className="grid grid-cols-2 gap-1 rounded-full border border-slate-200 bg-slate-100 p-1 dark:border-slate-700 dark:bg-slate-800/80"
            >
              <button
                type="button"
                role="radio"
                aria-checked={currencyMode === 'single'}
                onClick={() => setCurrencyMode('single')}
                className={`cursor-pointer rounded-full px-2 py-2 text-xs font-semibold transition ${
                  currencyMode === 'single'
                    ? 'bg-[#059669] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                Single Currency
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={currencyMode === 'dual'}
                onClick={() => setCurrencyMode('dual')}
                className={`cursor-pointer rounded-full px-2 py-2 text-xs font-semibold transition ${
                  currencyMode === 'dual'
                    ? 'bg-[#059669] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                Dual Currency
              </button>
            </div>
          </div>

          {/* Primary & Secondary Currencies */}
          <CurrencySelect
            id="primary-currency"
            label={
              currencyMode === 'single' ? 'Select Currency' : 'Primary Currency'
            }
            value={primaryCurrency}
            onChange={setPrimaryCurrency}
            helperText={
              currencyMode === 'single'
                ? 'Choose which currency you want to use'
                : undefined
            }
          />

          {currencyMode === 'dual' && (
            <CurrencySelect
              id="secondary-currency"
              label="Secondary Currency"
              value={secondaryCurrency}
              onChange={setSecondaryCurrency}
            />
          )}

          {/* Submit */}
          <button
            type="submit"
            disabled={loading}
            className="mt-2 flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#059669] px-5 text-base font-semibold text-white shadow-md shadow-emerald-600/20 transition hover:bg-emerald-700 active:scale-[0.99] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#059669] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 dark:shadow-emerald-950/50 dark:focus-visible:ring-offset-slate-900"
          >
            {loading && (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            )}
            <span>{loading ? 'Creating Account...' : 'Sign Up'}</span>
          </button>
        </form>

        {/* Footer */}
        <p className="mt-6 text-center text-sm text-slate-500 dark:text-slate-400">
          Already have an account?{' '}
          <button
            type="button"
            onClick={onBackToLogin}
            className="cursor-pointer font-semibold text-[#059669] transition hover:text-emerald-700 hover:underline dark:text-emerald-400 dark:hover:text-emerald-300"
          >
            Login
          </button>
        </p>
        <p className="mt-3 text-center">
          <a
            href="/privacy"
            onClick={(e) => {
              if (onOpenPrivacyPolicy) {
                e.preventDefault();
                onOpenPrivacyPolicy();
              }
            }}
            className="text-xs font-medium text-slate-400 underline-offset-2 transition hover:text-[#059669] hover:underline dark:text-slate-500 dark:hover:text-emerald-400"
          >
            Privacy Policy
          </a>
        </p>
      </div>
    </div>
  );
}
