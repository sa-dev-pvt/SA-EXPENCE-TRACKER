import { useState } from 'react';
import {
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  RefreshCw,
} from 'lucide-react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import ThemeToggle from './ThemeToggle';
import WalletBadge from './WalletBadge';

export default function LoginScreen({
  theme,
  onToggleTheme,
  onSwitchToSignUp,
  onSuccess,
  onRequireSignupVerification,
  onRecoveryVerifyStart,
  onRecoveryVerifyFail,
  onRecoveryVerified,
  initialEmail = '',
  initialRemember = false,
  onOpenPrivacyPolicy,
}) {
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(initialRemember);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');

  // Unconfirmed email resend state
  const [unconfirmedEmail, setUnconfirmedEmail] = useState('');
  const [resendingLink, setResendingLink] = useState(false);

  // Forgot password inline flow: null | 'request' | 'verify'
  const [forgotStep, setForgotStep] = useState(null);
  const [resetEmail, setResetEmail] = useState(initialEmail);
  const [otpCode, setOtpCode] = useState('');
  const [sendingReset, setSendingReset] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setInfoMessage('');
    setUnconfirmedEmail('');

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!password || password.length < 6) {
      setError('Please enter your password (at least 6 characters).');
      return;
    }

    if (!isSupabaseConfigured || !supabase) {
      onSuccess({ email: trimmedEmail, rememberMe });
      return;
    }

    setLoading(true);
    const { data, error: signInError } =
      await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      });
    setLoading(false);

    if (signInError) {
      const msg = signInError.message || 'Failed to sign in.';
      if (
        msg.toLowerCase().includes('email not confirmed') ||
        signInError.code === 'email_not_confirmed'
      ) {
        setUnconfirmedEmail(trimmedEmail);
        setError(
          'Your email is not verified yet. Enter your 6-digit verification code to activate your account.'
        );
      } else {
        setError(msg);
      }
      return;
    }

    if (!data?.session || !data?.user) {
      setError('Unable to establish an authenticated session.');
      return;
    }

    onSuccess({
      email: trimmedEmail,
      rememberMe,
      session: data.session,
    });
  };

  const handleResendConfirmation = async () => {
    if (!supabase || !unconfirmedEmail) return;
    setResendingLink(true);
    setInfoMessage('');

    const { error: resendErr } = await supabase.auth.resend({
      type: 'signup',
      email: unconfirmedEmail,
    });

    setResendingLink(false);
    if (resendErr) {
      setError(resendErr.message || 'Could not resend verification code.');
    } else {
      const targetEmail = unconfirmedEmail;
      setError('');
      setUnconfirmedEmail('');
      onRequireSignupVerification?.(targetEmail);
    }
  };

  const handleOpenForgot = () => {
    setError('');
    setInfoMessage('');
    setUnconfirmedEmail('');
    setOtpCode('');
    setResetEmail(email.trim() || initialEmail || '');
    setForgotStep('request');
  };

  const handleSendResetCode = async (e) => {
    e.preventDefault();
    setError('');
    setInfoMessage('');

    const target = resetEmail.trim();
    if (!target || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(target)) {
      setError('Please enter a valid email address.');
      return;
    }

    if (!isSupabaseConfigured || !supabase) {
      setError('Password recovery requires Supabase configuration in .env.');
      return;
    }

    setSendingReset(true);
    const { error: resetErr } = await supabase.auth.resetPasswordForEmail(target);
    setSendingReset(false);

    if (resetErr) {
      setError(resetErr.message || 'Could not send reset code.');
      return;
    }

    setResetEmail(target);
    setOtpCode('');
    setForgotStep('verify');
    setInfoMessage(`A 6-digit verification code was sent to ${target}.`);
  };

  const handleResendOtpCode = async () => {
    if (!supabase || !resetEmail.trim()) return;
    setError('');
    setInfoMessage('');
    setSendingReset(true);

    const { error: resetErr } = await supabase.auth.resetPasswordForEmail(
      resetEmail.trim()
    );
    setSendingReset(false);

    if (resetErr) {
      setError(resetErr.message || 'Could not resend verification code.');
      return;
    }

    setInfoMessage(`New 6-digit code sent to ${resetEmail.trim()}.`);
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setError('');
    setInfoMessage('');

    const token = otpCode.trim();
    if (!/^\d{6}$/.test(token)) {
      setError('Please enter the 6-digit numeric code from your email.');
      return;
    }

    if (!isSupabaseConfigured || !supabase) {
      setError('Password recovery requires Supabase configuration in .env.');
      return;
    }

    onRecoveryVerifyStart?.();
    setVerifyingOtp(true);
    const { data, error: otpErr } = await supabase.auth.verifyOtp({
      email: resetEmail.trim(),
      token,
      type: 'recovery',
    });
    setVerifyingOtp(false);

    if (otpErr) {
      onRecoveryVerifyFail?.();
      setError(
        otpErr.message || 'Invalid or expired code. Please check and try again.'
      );
      return;
    }

    onRecoveryVerified?.(data?.session || null);
  };

  const handleExitForgot = () => {
    onRecoveryVerifyFail?.();
    setForgotStep(null);
    setOtpCode('');
    setError('');
    setInfoMessage('');
  };

  const subtitle =
    forgotStep === 'request'
      ? 'Reset Password'
      : forgotStep === 'verify'
        ? 'Verify 6-Digit Code'
        : 'Welcome Back';

  return (
    <div className="animate-screen-enter flex flex-1 flex-col">
      {/* Top Bar with Theme Toggle at top-right */}
      <div className="flex items-center justify-end px-5 pt-5 sm:px-7 sm:pt-6">
        <ThemeToggle theme={theme} onToggle={onToggleTheme} />
      </div>

      {/* Main Content */}
      <div className="flex flex-1 flex-col justify-center px-6 pt-3 pb-7 sm:px-8 sm:pb-8">
        {/* Brand Header */}
        <div className="mb-7 flex flex-col items-center text-center">
          <WalletBadge />
          <h1 className="mt-4 text-xl font-bold tracking-tight text-slate-900 dark:text-white">
            SA EXPENCE TRACKER
          </h1>
          <p className="mt-1 text-sm font-medium text-slate-500 dark:text-slate-400">
            {subtitle}
          </p>
        </div>

        {/* Validation / Info Banners */}
        {error && (
          <div
            role="alert"
            className="mb-4 space-y-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300"
          >
            <p>{error}</p>
            {unconfirmedEmail && (
              <button
                type="button"
                disabled={resendingLink}
                onClick={handleResendConfirmation}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-rose-700 disabled:opacity-60"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${resendingLink ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>
                  {resendingLink
                    ? 'Sending Code...'
                    : 'Send & Enter 6-Digit Code'}
                </span>
              </button>
            )}
          </div>
        )}

        {infoMessage && (
          <div
            role="status"
            className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300"
          >
            {infoMessage}
          </div>
        )}

        {forgotStep === 'request' && (
          <form onSubmit={handleSendResetCode} noValidate className="space-y-4">
            <div>
              <label
                htmlFor="reset-email"
                className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Account Email
              </label>
              <div className="relative">
                <Mail
                  className="pointer-events-none absolute top-1/2 left-3.5 h-5 w-5 -translate-y-1/2 text-slate-400 dark:text-slate-500"
                  aria-hidden="true"
                />
                <input
                  id="reset-email"
                  type="email"
                  autoComplete="email"
                  inputMode="email"
                  placeholder="you@example.com"
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  required
                  className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/70 pr-4 pl-11 text-base text-slate-900 placeholder-slate-400 transition focus:border-[#059669] focus:bg-white focus:ring-2 focus:ring-[#059669]/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800/70 dark:text-white dark:placeholder-slate-500 dark:focus:border-emerald-500 dark:focus:bg-slate-800"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={sendingReset}
              className="flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#059669] px-5 text-base font-semibold text-white shadow-md shadow-emerald-600/20 transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {sendingReset && (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              )}
              <span>{sendingReset ? 'Sending Code...' : 'Send Reset Code'}</span>
            </button>

            <button
              type="button"
              onClick={handleExitForgot}
              className="flex h-11 w-full cursor-pointer items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Back to Login
            </button>
          </form>
        )}

        {forgotStep === 'verify' && (
          <form onSubmit={handleVerifyOtp} noValidate className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-center text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300">
              Enter the 6-digit code sent to{' '}
              <span className="font-semibold text-slate-900 dark:text-white">
                {resetEmail}
              </span>
            </div>

            <div>
              <label
                htmlFor="otp-code"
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
                  id="otp-code"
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
              disabled={verifyingOtp}
              className="flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#059669] px-5 text-base font-semibold text-white shadow-md shadow-emerald-600/20 transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {verifyingOtp && (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              )}
              <span>{verifyingOtp ? 'Verifying...' : 'Verify Code'}</span>
            </button>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={sendingReset || verifyingOtp}
                onClick={handleResendOtpCode}
                className="flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50/80 px-3 text-xs font-semibold text-[#059669] transition hover:bg-emerald-100 disabled:opacity-60 dark:border-emerald-800/70 dark:bg-emerald-950/50 dark:text-emerald-400"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${sendingReset ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>{sendingReset ? 'Sending...' : 'Resend Code'}</span>
              </button>

              <button
                type="button"
                onClick={handleExitForgot}
                className="flex h-11 cursor-pointer items-center justify-center rounded-full border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                Back to Login
              </button>
            </div>
          </form>
        )}

        {forgotStep === null && (
          <>
            {/* Login Form */}
            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <div>
                <label
                  htmlFor="login-email"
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
                    id="login-email"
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

              <div>
                <label
                  htmlFor="login-password"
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
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="Enter your password"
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

              {/* Remember me & Forgot Password */}
              <div className="flex items-center justify-between pt-0.5 text-sm">
                <label className="inline-flex cursor-pointer items-center gap-2 text-slate-600 select-none dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-4 w-4 cursor-pointer rounded border-slate-300 accent-[#059669] dark:border-slate-600"
                  />
                  <span>Remember me</span>
                </label>

                <button
                  type="button"
                  onClick={handleOpenForgot}
                  className="cursor-pointer font-medium text-[#059669] transition hover:text-emerald-700 hover:underline dark:text-emerald-400 dark:hover:text-emerald-300"
                >
                  Forgot Password?
                </button>
              </div>

              {/* Submit */}
              <button
                type="submit"
                disabled={loading}
                className="mt-2 flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#059669] px-5 text-base font-semibold text-white shadow-md shadow-emerald-600/20 transition hover:bg-emerald-700 active:scale-[0.99] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#059669] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 dark:shadow-emerald-950/50 dark:focus-visible:ring-offset-slate-900"
              >
                {loading && (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                )}
                <span>{loading ? 'Signing In...' : 'Login'}</span>
              </button>
            </form>

            {/* Footer */}
            <p className="mt-7 text-center text-sm text-slate-500 dark:text-slate-400">
              Don&apos;t have an account?{' '}
              <button
                type="button"
                onClick={onSwitchToSignUp}
                className="cursor-pointer font-semibold text-[#059669] transition hover:text-emerald-700 hover:underline dark:text-emerald-400 dark:hover:text-emerald-300"
              >
                Sign Up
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
          </>
        )}
      </div>
    </div>
  );
}
