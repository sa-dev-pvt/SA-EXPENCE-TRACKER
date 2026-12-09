import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Cloud,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  RefreshCw,
  X,
} from 'lucide-react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function CloudAuthModalContent({
  initialMode = 'signup',
  guestProfile,
  onClose,
  onAuthSuccess,
}) {
  const [mode, setMode] = useState(
    initialMode === 'signin' ? 'signin' : 'signup'
  );
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Forgot Password state
  const [resetEmail, setResetEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const [promptSwitchToSignIn, setPromptSwitchToSignIn] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !loading) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [loading, onClose]);

  const switchAuthTab = (nextMode) => {
    setMode(nextMode);
    setError('');
    setInfoMessage('');
    setPromptSwitchToSignIn(false);
  };

  const handleSignUp = async (e) => {
    e.preventDefault();
    setError('');
    setInfoMessage('');
    setPromptSwitchToSignIn(false);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !EMAIL_REGEX.test(trimmedEmail)) {
      setError('Please enter a valid Gmail or email address.');
      return;
    }
    if (!password || password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    if (!isSupabaseConfigured || !supabase) {
      setError('Cloud storage requires Supabase configuration in .env.');
      return;
    }

    const fallbackName = trimmedEmail.split('@')[0] || 'User';
    setLoading(true);
    const { data, error: signUpError } = await supabase.auth.signUp({
      email: trimmedEmail,
      password,
      options: {
        data: {
          full_name:
            guestProfile?.name && guestProfile.name !== 'Guest'
              ? guestProfile.name
              : fallbackName,
          primary_currency: guestProfile?.primaryCurrency || 'KWD',
          secondary_currency: guestProfile?.secondaryCurrency || 'INR',
          currency_mode:
            guestProfile?.currencyMode === 'single' ? 'single' : 'dual',
          ...(guestProfile?.slotBanks
            ? { slot_banks: guestProfile.slotBanks }
            : {}),
        },
      },
    });

    if (signUpError) {
      setLoading(false);
      const msg = String(signUpError.message || '');
      const lower = msg.toLowerCase();
      if (
        lower.includes('already registered') ||
        lower.includes('already exists') ||
        lower.includes('already been registered')
      ) {
        setPromptSwitchToSignIn(true);
        setError(
          'An account with this email already exists. Please Sign In instead.'
        );
      } else {
        setError(msg || 'Unable to create cloud account.');
      }
      return;
    }

    // Supabase returns empty identities when email already exists
    if (
      data?.user &&
      Array.isArray(data.user.identities) &&
      data.user.identities.length === 0
    ) {
      setLoading(false);
      setPromptSwitchToSignIn(true);
      setError(
        'An account with this email already exists. Please Sign In instead.'
      );
      return;
    }

    let activeSession = data?.session || null;
    if (!activeSession && data?.user) {
      // Attempt immediate password sign-in in case session was not returned directly
      const { data: signInData } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      });
      activeSession = signInData?.session || null;
    }

    if (!activeSession) {
      setLoading(false);
      setPromptSwitchToSignIn(true);
      setError(
        'Account created, but automatic sign-in was blocked by email confirmation settings. Please confirm your email or disable email confirmation in Supabase.'
      );
      return;
    }

    await onAuthSuccess?.(activeSession, { isNewAccount: true });
    setLoading(false);
    onClose();
  };

  const handleSignIn = async (e) => {
    e.preventDefault();
    setError('');
    setInfoMessage('');
    setPromptSwitchToSignIn(false);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !EMAIL_REGEX.test(trimmedEmail)) {
      setError('Please enter a valid Gmail or email address.');
      return;
    }
    if (!password || password.length < 6) {
      setError('Please enter your password (at least 6 characters).');
      return;
    }

    if (!isSupabaseConfigured || !supabase) {
      setError('Cloud storage requires Supabase configuration in .env.');
      return;
    }

    setLoading(true);
    const { data, error: signInError } =
      await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      });

    if (signInError) {
      setLoading(false);
      setError(signInError.message || 'Invalid email or password.');
      return;
    }

    if (!data?.session || !data?.user) {
      setLoading(false);
      setError('Unable to establish an authenticated session.');
      return;
    }

    await onAuthSuccess?.(data.session, { isNewAccount: false });
    setLoading(false);
    onClose();
  };

  const handleOpenForgotPassword = () => {
    setError('');
    setInfoMessage('');
    setPromptSwitchToSignIn(false);
    setOtpCode('');
    setNewPassword('');
    setConfirmPassword('');
    setResetEmail(email.trim());
    setMode('forgot-email');
  };

  const handleSendResetOtp = async (e) => {
    e.preventDefault();
    setError('');
    setInfoMessage('');

    const target = resetEmail.trim();
    if (!target || !EMAIL_REGEX.test(target)) {
      setError('Please enter a valid Gmail or email address.');
      return;
    }
    if (!isSupabaseConfigured || !supabase) {
      setError('Password recovery requires Supabase configuration in .env.');
      return;
    }

    setLoading(true);
    const { error: resetErr } = await supabase.auth.resetPasswordForEmail(target);
    setLoading(false);

    if (resetErr) {
      setError(resetErr.message || 'Could not send reset OTP.');
      return;
    }

    setResetEmail(target);
    setOtpCode('');
    setMode('forgot-otp');
    setInfoMessage(`A 6-digit verification code was sent to ${target}.`);
  };

  const handleResendOtp = async () => {
    if (!supabase || !resetEmail.trim() || loading) return;
    setError('');
    setInfoMessage('');
    setLoading(true);
    const { error: resetErr } = await supabase.auth.resetPasswordForEmail(
      resetEmail.trim()
    );
    setLoading(false);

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

    setLoading(true);
    const { data, error: otpErr } = await supabase.auth.verifyOtp({
      email: resetEmail.trim(),
      token,
      type: 'recovery',
    });

    if (otpErr) {
      setLoading(false);
      setError(
        otpErr.message || 'Invalid or expired code. Please check and try again.'
      );
      return;
    }

    if (data?.session) {
      await onAuthSuccess?.(data.session, { isNewAccount: false });
    }
    setLoading(false);
    setNewPassword('');
    setConfirmPassword('');
    setInfoMessage('');
    setMode('forgot-new-password');
  };

  const handleUpdatePassword = async (e) => {
    e.preventDefault();
    setError('');
    setInfoMessage('');

    if (!newPassword || newPassword.length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (!supabase) {
      setError('Supabase client is not configured.');
      return;
    }

    setLoading(true);
    const { data, error: updateErr } = await supabase.auth.updateUser({
      password: newPassword,
    });
    setLoading(false);

    if (updateErr) {
      setError(updateErr.message || 'Could not update password.');
      return;
    }

    if (data?.user) {
      const { data: sessionRes } = await supabase.auth.getSession();
      if (sessionRes?.session) {
        await onAuthSuccess?.(sessionRes.session, { isNewAccount: false });
      }
    }
    setMode('forgot-success');
  };

  const isForgotMode = mode.startsWith('forgot-');

  const headerTitle =
    mode === 'signup'
      ? 'Create Cloud Account'
      : mode === 'signin'
        ? 'Sign In to Cloud'
        : mode === 'forgot-email'
          ? 'Reset Password'
          : mode === 'forgot-otp'
            ? 'Verify 6-Digit OTP'
            : mode === 'forgot-new-password'
              ? 'Set New Password'
              : 'Password Updated';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cloud-auth-modal-title"
      className="fixed inset-0 z-50 flex w-full max-w-full items-end justify-center overflow-x-hidden bg-slate-950/55 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={() => {
        if (!loading) onClose();
      }}
    >
      <div
        className="animate-screen-enter relative box-border flex max-h-[92dvh] w-full max-w-full flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-2xl sm:max-h-[min(780px,calc(100dvh-3rem))] sm:max-w-[440px] sm:rounded-3xl dark:border-slate-800 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="box-border flex w-full max-w-full shrink-0 items-center justify-between gap-3 border-b border-slate-100 px-4 py-3.5 sm:px-5 dark:border-slate-800">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#059669] dark:bg-emerald-950/60 dark:text-emerald-400">
              {isForgotMode ? (
                <KeyRound className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Cloud className="h-4 w-4" aria-hidden="true" />
              )}
            </span>
            <div className="min-w-0">
              <h2
                id="cloud-auth-modal-title"
                className="truncate text-base font-bold tracking-tight text-slate-900 dark:text-white"
              >
                {headerTitle}
              </h2>
              <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                Cloud Storage &amp; Multi-Device Backup
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={onClose}
            aria-label="Close cloud authentication modal"
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="box-border w-full min-w-0 max-w-full flex-1 overflow-x-hidden overflow-y-auto px-4 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-5">
          {!isForgotMode && (
            <div
              role="tablist"
              aria-label="Cloud Account Mode"
              className="mb-4 grid grid-cols-2 gap-1 rounded-full border border-slate-200 bg-slate-100 p-1 dark:border-slate-700 dark:bg-slate-800"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'signup'}
                onClick={() => switchAuthTab('signup')}
                className={`cursor-pointer rounded-full px-2 py-2 text-xs font-semibold transition ${
                  mode === 'signup'
                    ? 'bg-[#059669] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                Create Account
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'signin'}
                onClick={() => switchAuthTab('signin')}
                className={`cursor-pointer rounded-full px-2 py-2 text-xs font-semibold transition ${
                  mode === 'signin'
                    ? 'bg-[#059669] text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                Sign In
              </button>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs leading-relaxed text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300"
            >
              <p>{error}</p>
              {promptSwitchToSignIn && (
                <button
                  type="button"
                  onClick={() => switchAuthTab('signin')}
                  className="mt-1.5 cursor-pointer font-bold text-[#059669] underline underline-offset-2 dark:text-emerald-400"
                >
                  Switch to Sign In &rarr;
                </button>
              )}
            </div>
          )}

          {infoMessage && (
            <div
              role="status"
              className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs leading-relaxed text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300"
            >
              {infoMessage}
            </div>
          )}

          {/* Create Cloud Account (NO OTP) */}
          {mode === 'signup' && (
            <form onSubmit={handleSignUp} noValidate className="space-y-4">
              <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                Create an instant cloud backup with your Gmail and a password.
                Your local transactions and bank accounts will sync
                automatically.
              </p>

              <div>
                <label
                  htmlFor="cloud-signup-email"
                  className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Gmail / Email
                </label>
                <div className="relative">
                  <Mail
                    className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500"
                    aria-hidden="true"
                  />
                  <input
                    id="cloud-signup-email"
                    type="email"
                    autoComplete="email"
                    placeholder="yourname@gmail.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 pr-4 pl-10 text-base text-slate-900 placeholder-slate-400 transition focus:border-[#059669] focus:bg-white focus:ring-2 focus:ring-[#059669]/20 focus:outline-none sm:text-sm dark:border-slate-700 dark:bg-slate-800/70 dark:text-white dark:placeholder-slate-500 dark:focus:border-emerald-500 dark:focus:bg-slate-800"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="cloud-signup-password"
                  className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock
                    className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500"
                    aria-hidden="true"
                  />
                  <input
                    id="cloud-signup-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="At least 6 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 pr-11 pl-10 text-base text-slate-900 placeholder-slate-400 transition focus:border-[#059669] focus:bg-white focus:ring-2 focus:ring-[#059669]/20 focus:outline-none sm:text-sm dark:border-slate-700 dark:bg-slate-800/70 dark:text-white dark:placeholder-slate-500 dark:focus:border-emerald-500 dark:focus:bg-slate-800"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword ? 'Hide password' : 'Show password'
                    }
                    className="absolute top-1/2 right-2 flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-200/60 hover:text-slate-600 dark:text-slate-500 dark:hover:bg-slate-700/60 dark:hover:text-slate-300"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#059669] px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading && (
                  <Loader2
                    className="h-4 w-4 animate-spin"
                    aria-hidden="true"
                  />
                )}
                <span>
                  {loading
                    ? 'Connecting Cloud Storage...'
                    : 'Create Cloud Account'}
                </span>
              </button>
            </form>
          )}

          {/* Sign In */}
          {mode === 'signin' && (
            <form onSubmit={handleSignIn} noValidate className="space-y-4">
              <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                Sign in with your Gmail to restore cloud transactions and sync
                across devices.
              </p>

              <div>
                <label
                  htmlFor="cloud-signin-email"
                  className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Gmail / Email
                </label>
                <div className="relative">
                  <Mail
                    className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500"
                    aria-hidden="true"
                  />
                  <input
                    id="cloud-signin-email"
                    type="email"
                    autoComplete="email"
                    placeholder="yourname@gmail.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 pr-4 pl-10 text-base text-slate-900 placeholder-slate-400 transition focus:border-[#059669] focus:bg-white focus:ring-2 focus:ring-[#059669]/20 focus:outline-none sm:text-sm dark:border-slate-700 dark:bg-slate-800/70 dark:text-white dark:placeholder-slate-500 dark:focus:border-emerald-500 dark:focus:bg-slate-800"
                  />
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="cloud-signin-password"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={handleOpenForgotPassword}
                    className="cursor-pointer text-xs font-semibold text-[#059669] transition hover:underline dark:text-emerald-400"
                  >
                    Forgot Password?
                  </button>
                </div>
                <div className="relative">
                  <Lock
                    className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500"
                    aria-hidden="true"
                  />
                  <input
                    id="cloud-signin-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 pr-11 pl-10 text-base text-slate-900 placeholder-slate-400 transition focus:border-[#059669] focus:bg-white focus:ring-2 focus:ring-[#059669]/20 focus:outline-none sm:text-sm dark:border-slate-700 dark:bg-slate-800/70 dark:text-white dark:placeholder-slate-500 dark:focus:border-emerald-500 dark:focus:bg-slate-800"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword ? 'Hide password' : 'Show password'
                    }
                    className="absolute top-1/2 right-2 flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-200/60 hover:text-slate-600 dark:text-slate-500 dark:hover:bg-slate-700/60 dark:hover:text-slate-300"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#059669] px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading && (
                  <Loader2
                    className="h-4 w-4 animate-spin"
                    aria-hidden="true"
                  />
                )}
                <span>{loading ? 'Signing In...' : 'Sign In'}</span>
              </button>
            </form>
          )}

          {/* Forgot Password Step 1: Enter Email */}
          {mode === 'forgot-email' && (
            <form
              onSubmit={handleSendResetOtp}
              noValidate
              className="space-y-4"
            >
              <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                Enter your registered Gmail address and we will send a 6-digit
                verification code to reset your password.
              </p>

              <div>
                <label
                  htmlFor="cloud-reset-email"
                  className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Gmail / Email
                </label>
                <div className="relative">
                  <Mail
                    className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500"
                    aria-hidden="true"
                  />
                  <input
                    id="cloud-reset-email"
                    type="email"
                    autoComplete="email"
                    placeholder="yourname@gmail.com"
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    required
                    className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 pr-4 pl-10 text-base text-slate-900 placeholder-slate-400 transition focus:border-[#059669] focus:bg-white focus:ring-2 focus:ring-[#059669]/20 focus:outline-none sm:text-sm dark:border-slate-700 dark:bg-slate-800/70 dark:text-white dark:placeholder-slate-500 dark:focus:border-emerald-500 dark:focus:bg-slate-800"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#059669] px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading && (
                  <Loader2
                    className="h-4 w-4 animate-spin"
                    aria-hidden="true"
                  />
                )}
                <span>{loading ? 'Sending OTP...' : 'Send Reset OTP'}</span>
              </button>

              <button
                type="button"
                onClick={() => switchAuthTab('signin')}
                className="flex h-10 w-full cursor-pointer items-center justify-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Back to Sign In</span>
              </button>
            </form>
          )}

          {/* Forgot Password Step 2: Verify 6-Digit OTP */}
          {mode === 'forgot-otp' && (
            <form onSubmit={handleVerifyOtp} noValidate className="space-y-4">
              <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                Enter the 6-digit verification code sent to{' '}
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {resetEmail}
                </span>
                .
              </p>

              <div>
                <label
                  htmlFor="cloud-reset-otp"
                  className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  6-Digit OTP Code
                </label>
                <div className="relative">
                  <KeyRound
                    className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500"
                    aria-hidden="true"
                  />
                  <input
                    id="cloud-reset-otp"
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
                    className="h-12 w-full rounded-xl border border-slate-200 bg-slate-50/70 pr-4 pl-10 text-center font-mono text-lg font-bold tracking-[0.45em] text-slate-900 placeholder-slate-300 transition focus:border-[#059669] focus:bg-white focus:ring-2 focus:ring-[#059669]/20 focus:outline-none dark:border-slate-700 dark:bg-slate-800/70 dark:text-white dark:placeholder-slate-600 dark:focus:border-emerald-500 dark:focus:bg-slate-800"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between text-xs">
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleResendOtp}
                  className="inline-flex cursor-pointer items-center gap-1 font-semibold text-[#059669] transition hover:underline disabled:opacity-50 dark:text-emerald-400"
                >
                  <RefreshCw className="h-3 w-3" aria-hidden="true" />
                  <span>Resend OTP</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setInfoMessage('');
                    setMode('forgot-email');
                  }}
                  className="cursor-pointer font-medium text-slate-500 transition hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                >
                  Change Email
                </button>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#059669] px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading && (
                  <Loader2
                    className="h-4 w-4 animate-spin"
                    aria-hidden="true"
                  />
                )}
                <span>{loading ? 'Verifying...' : 'Verify Code'}</span>
              </button>
            </form>
          )}

          {/* Forgot Password Step 3: Set New Password */}
          {mode === 'forgot-new-password' && (
            <form
              onSubmit={handleUpdatePassword}
              noValidate
              className="space-y-4"
            >
              <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                Code verified! Create a new password for{' '}
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {resetEmail}
                </span>
                .
              </p>

              <div>
                <label
                  htmlFor="cloud-new-password"
                  className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  New Password
                </label>
                <div className="relative">
                  <Lock
                    className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500"
                    aria-hidden="true"
                  />
                  <input
                    id="cloud-new-password"
                    type={showNewPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="At least 6 characters"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                    className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 pr-11 pl-10 text-base text-slate-900 placeholder-slate-400 transition focus:border-[#059669] focus:bg-white focus:ring-2 focus:ring-[#059669]/20 focus:outline-none sm:text-sm dark:border-slate-700 dark:bg-slate-800/70 dark:text-white dark:placeholder-slate-500 dark:focus:border-emerald-500 dark:focus:bg-slate-800"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((prev) => !prev)}
                    aria-label={
                      showNewPassword ? 'Hide password' : 'Show password'
                    }
                    className="absolute top-1/2 right-2 flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-200/60 hover:text-slate-600 dark:text-slate-500 dark:hover:bg-slate-700/60 dark:hover:text-slate-300"
                  >
                    {showNewPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="cloud-confirm-password"
                  className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Confirm New Password
                </label>
                <div className="relative">
                  <Lock
                    className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400 dark:text-slate-500"
                    aria-hidden="true"
                  />
                  <input
                    id="cloud-confirm-password"
                    type={showNewPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="Re-enter new password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 pr-4 pl-10 text-base text-slate-900 placeholder-slate-400 transition focus:border-[#059669] focus:bg-white focus:ring-2 focus:ring-[#059669]/20 focus:outline-none sm:text-sm dark:border-slate-700 dark:bg-slate-800/70 dark:text-white dark:placeholder-slate-500 dark:focus:border-emerald-500 dark:focus:bg-slate-800"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#059669] px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading && (
                  <Loader2
                    className="h-4 w-4 animate-spin"
                    aria-hidden="true"
                  />
                )}
                <span>{loading ? 'Updating...' : 'Update Password'}</span>
              </button>
            </form>
          )}

          {/* Forgot Password Success Confirmation */}
          {mode === 'forgot-success' && (
            <div className="space-y-4 py-2 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-[#059669] dark:bg-emerald-950/60 dark:text-emerald-400">
                <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
              </div>

              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Password Updated!
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  Your password has been reset and your Cloud Storage session is
                  active.
                </p>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="flex h-11 w-full cursor-pointer items-center justify-center rounded-full bg-[#059669] px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700"
              >
                Continue to App
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function CloudAuthModal({
  isOpen,
  initialMode = 'signup',
  guestProfile,
  onClose,
  onAuthSuccess,
}) {
  if (!isOpen) return null;
  return (
    <CloudAuthModalContent
      key={initialMode}
      initialMode={initialMode}
      guestProfile={guestProfile}
      onClose={onClose}
      onAuthSuccess={onAuthSuccess}
    />
  );
}
