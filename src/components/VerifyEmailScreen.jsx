import { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  Loader2,
  MailCheck,
  RefreshCw,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import ThemeToggle from './ThemeToggle';
import WalletBadge from './WalletBadge';

export default function VerifyEmailScreen({
  theme,
  onToggleTheme,
  email,
  onVerified,
  onBackToLogin,
}) {
  const [otpCode, setOtpCode] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [infoMessage, setInfoMessage] = useState('');
  const [error, setError] = useState('');

  const handleVerify = async (e) => {
    e.preventDefault();
    setError('');
    setInfoMessage('');

    const token = otpCode.trim();
    if (!/^\d{6}$/.test(token)) {
      setError('Please enter the 6-digit numeric code sent to your email.');
      return;
    }

    if (!supabase || !email) {
      setError('Supabase client is not configured.');
      return;
    }

    setVerifying(true);
    const { data, error: verifyErr } = await supabase.auth.verifyOtp({
      email,
      token,
      type: 'signup',
    });
    setVerifying(false);

    if (verifyErr) {
      setError(
        verifyErr.message ||
          'Invalid or expired code. Please check your email and try again.'
      );
      return;
    }

    if (data?.session) {
      onVerified?.(data.session);
    }
  };

  const handleResend = async () => {
    if (!supabase || !email) return;
    setResending(true);
    setInfoMessage('');
    setError('');

    const { error: resendErr } = await supabase.auth.resend({
      type: 'signup',
      email,
    });

    setResending(false);
    if (resendErr) {
      setError(resendErr.message || 'Could not resend verification code.');
    } else {
      setInfoMessage('New 6-digit verification code sent! Check your inbox.');
    }
  };

  return (
    <div className="animate-screen-enter flex flex-1 flex-col">
      {/* Top Bar */}
      <div className="flex items-center justify-between px-5 pt-5 sm:px-7 sm:pt-6">
        <button
          type="button"
          onClick={onBackToLogin}
          aria-label="Back to Login"
          className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-700 transition hover:border-emerald-500/50 hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        </button>

        <ThemeToggle theme={theme} onToggle={onToggleTheme} />
      </div>

      {/* Verification Card Content */}
      <div className="flex flex-1 flex-col justify-center px-6 pt-4 pb-8 sm:px-8">
        <div className="mx-auto mb-4 flex flex-col items-center text-center">
          <div className="relative">
            <WalletBadge compact />
            <span className="absolute -right-2 -bottom-2 flex h-7 w-7 items-center justify-center rounded-full bg-white shadow-sm dark:bg-slate-900">
              <MailCheck
                className="h-5 w-5 text-[#059669] dark:text-emerald-400"
                aria-hidden="true"
              />
            </span>
          </div>

          <h1 className="mt-4 text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            Verify Your Email
          </h1>

          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            Enter the 6-digit verification code sent to:
          </p>

          <p className="mt-2 w-full rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-sm font-semibold break-all text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200">
            {email}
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

        {infoMessage && (
          <div
            role="status"
            className="mb-4 flex items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs font-medium text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{infoMessage}</span>
          </div>
        )}

        <form onSubmit={handleVerify} noValidate className="space-y-4">
          <div>
            <label
              htmlFor="signup-otp"
              className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              6-Digit Verification Code
            </label>
            <div className="relative">
              <KeyRound
                className="pointer-events-none absolute top-1/2 left-3.5 h-5 w-5 -translate-y-1/2 text-slate-400 dark:text-slate-500"
                aria-hidden="true"
              />
              <input
                id="signup-otp"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                placeholder="000000"
                value={otpCode}
                onChange={(e) =>
                  setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                }
                required
                className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/70 pr-4 pl-11 text-center font-mono text-xl font-bold tracking-[0.35em] text-slate-900 placeholder-slate-300 transition focus:border-[#059669] focus:bg-white focus:ring-2 focus:ring-[#059669]/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800/70 dark:text-white dark:placeholder-slate-600 dark:focus:border-emerald-500 dark:focus:bg-slate-800"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={verifying}
            className="flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#059669] px-5 text-base font-semibold text-white shadow-md shadow-emerald-600/20 transition hover:bg-emerald-700 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {verifying && (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            )}
            <span>{verifying ? 'Verifying...' : 'Verify'}</span>
          </button>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={resending || verifying}
              onClick={handleResend}
              className="inline-flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50/80 px-3 text-xs font-semibold text-[#059669] transition hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-emerald-800/70 dark:bg-emerald-950/50 dark:text-emerald-400 dark:hover:bg-emerald-950"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${resending ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{resending ? 'Sending...' : 'Resend Code'}</span>
            </button>

            <button
              type="button"
              onClick={onBackToLogin}
              className="flex h-11 cursor-pointer items-center justify-center rounded-full border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Back to Login
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
