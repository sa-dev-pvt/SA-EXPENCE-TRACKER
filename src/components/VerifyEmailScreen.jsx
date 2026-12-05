import { useState } from 'react';
import { ArrowLeft, CheckCircle2, MailCheck, RefreshCw } from 'lucide-react';
import { supabase } from '../lib/supabase';
import ThemeToggle from './ThemeToggle';
import WalletBadge from './WalletBadge';

export default function VerifyEmailScreen({
  theme,
  onToggleTheme,
  email,
  onBackToLogin,
}) {
  const [resending, setResending] = useState(false);
  const [resendMessage, setResendMessage] = useState('');
  const [resendError, setResendError] = useState('');

  const handleResend = async () => {
    if (!supabase || !email) return;
    setResending(true);
    setResendMessage('');
    setResendError('');

    const { error } = await supabase.auth.resend({
      type: 'signup',
      email,
      options: {
        emailRedirectTo: window.location.origin,
      },
    });

    setResending(false);
    if (error) {
      setResendError(error.message || 'Could not resend verification email.');
    } else {
      setResendMessage('Verification email sent! Please check your inbox.');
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
      <div className="flex flex-1 flex-col justify-center px-6 pt-4 pb-8 text-center sm:px-8">
        <div className="mx-auto mb-4 flex flex-col items-center">
          <div className="relative">
            <WalletBadge compact />
            <span className="absolute -right-2 -bottom-2 flex h-7 w-7 items-center justify-center rounded-full bg-white shadow-sm dark:bg-slate-900">
              <MailCheck
                className="h-5 w-5 text-[#059669] dark:text-emerald-400"
                aria-hidden="true"
              />
            </span>
          </div>
        </div>

        <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
          Verify Your Email
        </h1>

        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          We&apos;ve sent a confirmation link to:
        </p>

        <p className="mt-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-sm font-semibold break-all text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200">
          {email}
        </p>

        <p className="mt-3 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          Open your inbox and click the verification link to activate your{' '}
          <span className="font-semibold text-slate-700 dark:text-slate-200">
            SA EXPENCE TRACKER
          </span>{' '}
          account. Check your spam folder if you don&apos;t see it within a
          minute.
        </p>

        {resendMessage && (
          <div
            role="status"
            className="mt-4 flex items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs font-medium text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{resendMessage}</span>
          </div>
        )}

        {resendError && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300"
          >
            {resendError}
          </div>
        )}

        <div className="mt-6 space-y-3">
          <button
            type="button"
            disabled={resending}
            onClick={handleResend}
            className="inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-emerald-200 bg-emerald-50/80 px-5 text-sm font-semibold text-[#059669] transition hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-emerald-800/70 dark:bg-emerald-950/50 dark:text-emerald-400 dark:hover:bg-emerald-950"
          >
            <RefreshCw
              className={`h-4 w-4 ${resending ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>
              {resending ? 'Sending...' : 'Resend Verification Email'}
            </span>
          </button>

          <button
            type="button"
            onClick={onBackToLogin}
            className="flex h-12 w-full cursor-pointer items-center justify-center rounded-full bg-[#059669] px-5 text-sm font-semibold text-white shadow-md shadow-emerald-600/20 transition hover:bg-emerald-700 active:scale-[0.99]"
          >
            Back to Login
          </button>
        </div>
      </div>
    </div>
  );
}
