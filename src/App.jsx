import { Component, useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import DashboardScreen from './components/DashboardScreen';
import LoginScreen from './components/LoginScreen';
import PrivacyPolicyScreen from './components/PrivacyPolicyScreen';
import ResetPasswordScreen from './components/ResetPasswordScreen';
import SignUpScreen from './components/SignUpScreen';
import VerifyEmailScreen from './components/VerifyEmailScreen';
import { DEFAULT_SLOT_BANKS, normalizeSlotBanks } from './data/bankAccounts';
import { CUSTOM_CATEGORIES_STORAGE_KEY } from './data/categories';
import { syncCloudUserProfile } from './data/cloudSync';
import {
  clearOfflineUserStorage,
  enqueueOfflineOperation,
  isLikelyNetworkError,
  readOfflineCache,
  readOfflineQueue,
  writeOfflineCache,
} from './data/offlineStore';
import {
  TRANSACTIONS_STORAGE_KEY,
  resetSampleTransactions,
} from './data/transactions';
import { isSupabaseConfigured, supabase } from './lib/supabase';

const THEME_STORAGE_KEY = 'sa_expence_theme';
const USER_STORAGE_KEY = 'sa_expence_user';
const SESSION_STORAGE_KEY = 'sa_expence_session';
const REMEMBER_EMAIL_KEY = 'sa_expence_remember_email';

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || 'An unexpected rendering error occurred.',
    };
  }

  handleResetAndReload = () => {
    try {
      localStorage.removeItem(SESSION_STORAGE_KEY);
      localStorage.removeItem(USER_STORAGE_KEY);
      localStorage.removeItem(TRANSACTIONS_STORAGE_KEY);
      localStorage.removeItem(CUSTOM_CATEGORIES_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-dvh w-full items-center justify-center bg-slate-100 p-4 dark:bg-slate-950">
          <div className="w-full max-w-md rounded-3xl border border-rose-200 bg-white p-6 text-center shadow-xl dark:border-rose-900/60 dark:bg-slate-900">
            <h1 className="text-lg font-extrabold text-slate-900 dark:text-white">
              SA EXPENCE TRACKER
            </h1>
            <p className="mt-2 text-sm font-semibold text-rose-600 dark:text-rose-400">
              Something went wrong while loading the app.
            </p>
            <p className="mt-2 rounded-xl bg-slate-100 p-3 text-left font-mono text-xs break-words text-slate-700 dark:bg-slate-800 dark:text-slate-300">
              {this.state.errorMessage}
            </p>
            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() =>
                  this.setState({ hasError: false, errorMessage: '' })
                }
                className="h-11 w-full cursor-pointer rounded-full bg-[#059669] text-sm font-semibold text-white transition hover:bg-emerald-700"
              >
                Try Again
              </button>
              <button
                type="button"
                onClick={this.handleResetAndReload}
                className="h-11 w-full cursor-pointer rounded-full border border-slate-200 bg-slate-50 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                Reset Local Data &amp; Reload
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

function getInitialTheme() {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
    if (
      window.matchMedia &&
      window.matchMedia('(prefers-color-scheme: dark)').matches
    ) {
      return 'dark';
    }
  } catch {
    // Ignore storage errors
  }
  return 'light';
}

function readStoredUser() {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const primaryCurrency =
        typeof parsed.primaryCurrency === 'string' && parsed.primaryCurrency
          ? parsed.primaryCurrency
          : 'KWD';
      const secondaryCurrency =
        typeof parsed.secondaryCurrency === 'string' &&
        parsed.secondaryCurrency
          ? parsed.secondaryCurrency
          : 'INR';
      return {
        id: typeof parsed.id === 'string' ? parsed.id : null,
        name:
          typeof parsed.name === 'string' && parsed.name ? parsed.name : 'User',
        email: typeof parsed.email === 'string' ? parsed.email : '',
        primaryCurrency,
        secondaryCurrency,
        currencyMode:
          parsed.currencyMode === 'single' ? 'single' : 'dual',
        slotBanks: normalizeSlotBanks(parsed.slotBanks, parsed.inrBanks, {
          primaryCurrency,
          secondaryCurrency,
        }),
      };
    }
  } catch {
    return null;
  }
  return null;
}

function hasActiveSession() {
  try {
    return localStorage.getItem(SESSION_STORAGE_KEY) === 'active';
  } catch {
    return false;
  }
}

function readRememberedEmail() {
  try {
    return localStorage.getItem(REMEMBER_EMAIL_KEY) || '';
  } catch {
    return '';
  }
}

function mapSupabaseUserToProfile(supabaseUser) {
  const meta = supabaseUser.user_metadata || {};
  const email = supabaseUser.email || '';
  const fallbackName = email.split('@')[0] || 'User';
  const primaryCurrency = meta.primary_currency || 'KWD';
  const secondaryCurrency = meta.secondary_currency || 'INR';
  return {
    id: supabaseUser.id,
    name: meta.full_name || fallbackName,
    email,
    primaryCurrency,
    secondaryCurrency,
    currencyMode: meta.currency_mode === 'single' ? 'single' : 'dual',
    slotBanks: normalizeSlotBanks(meta.slot_banks, meta.inr_banks, {
      primaryCurrency,
      secondaryCurrency,
    }),
  };
}

function persistUserProfile(profile) {
  try {
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(profile));
    localStorage.setItem(SESSION_STORAGE_KEY, 'active');
    if (profile?.id) {
      writeOfflineCache(profile.id, { profile });
    }
  } catch {
    // Ignore storage errors
  }
}

function getCachedBootUser() {
  if (!hasActiveSession()) return null;
  const stored = readStoredUser();
  if (!stored) return null;
  if (stored.id) {
    const cached = readOfflineCache(stored.id);
    if (cached?.profile) {
      return { ...stored, ...cached.profile, id: stored.id };
    }
  }
  return stored;
}

function isBrowserOffline() {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

function isPrivacyPath() {
  if (typeof window === 'undefined') return false;
  return window.location.pathname.replace(/\/+$/, '') === '/privacy';
}

function AppContent() {
  const initialCachedUser = getCachedBootUser();
  const [theme, setTheme] = useState(getInitialTheme);
  const [showPrivacyRoute, setShowPrivacyRoute] = useState(() => isPrivacyPath());
  const [authChecking, setAuthChecking] = useState(
    () => isSupabaseConfigured && !initialCachedUser
  );
  const [activeUser, setActiveUser] = useState(() => initialCachedUser);
  const [screen, setScreen] = useState(() =>
    initialCachedUser ? 'dashboard' : 'login'
  );
  const [pendingVerificationEmail, setPendingVerificationEmail] = useState('');
  const [rememberedEmail, setRememberedEmail] = useState(readRememberedEmail);
  const recoveryFlowActiveRef = useRef(false);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const meta = document.getElementById('theme-color-meta');
    if (meta) {
      meta.setAttribute('content', theme === 'dark' ? '#020617' : '#f8fafc');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return undefined;

    let mounted = true;

    const applySession = (session, eventName) => {
      if (!mounted) return;
      const isRecoveryUrl =
        window.location.hash.includes('type=recovery') ||
        window.location.search.includes('type=recovery');

      if (
        eventName === 'PASSWORD_RECOVERY' ||
        recoveryFlowActiveRef.current ||
        (isRecoveryUrl && session?.user)
      ) {
        if (session?.user) {
          const profile = mapSupabaseUserToProfile(session.user);
          persistUserProfile(profile);
          setActiveUser(profile);
        }
        setScreen('reset-password');
        setAuthChecking(false);
        return;
      }

      if (session?.user) {
        if (!session.user.email_confirmed_at) {
          setPendingVerificationEmail(session.user.email || '');
          setActiveUser(null);
          setScreen('verify-email');
        } else {
          let profile = mapSupabaseUserToProfile(session.user);
          const hasPendingProfileSync = readOfflineQueue(profile.id).some(
            (item) => item.op === 'profile_update'
          );
          if (hasPendingProfileSync) {
            const cached = readOfflineCache(profile.id);
            if (cached?.profile) {
              profile = { ...profile, ...cached.profile, id: profile.id };
            }
          }
          persistUserProfile(profile);
          setActiveUser(profile);
          setScreen((prev) =>
            prev === 'reset-password' ? 'reset-password' : 'dashboard'
          );
        }
      } else {
        const cachedUser = getCachedBootUser();
        const keepOfflineSession =
          eventName !== 'SIGNED_OUT' &&
          Boolean(cachedUser) &&
          isBrowserOffline();

        if (keepOfflineSession) {
          setActiveUser(cachedUser);
          setScreen('dashboard');
        } else {
          setActiveUser(null);
          setScreen((prev) =>
            prev === 'signup' || prev === 'verify-email' ? prev : 'login'
          );
        }
      }
      setAuthChecking(false);
    };

    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (error && isLikelyNetworkError(error)) {
          const cachedUser = getCachedBootUser();
          if (cachedUser && mounted) {
            setActiveUser(cachedUser);
            setScreen('dashboard');
            setAuthChecking(false);
            return;
          }
        }
        applySession(data?.session || null, 'INITIAL_SESSION');
      })
      .catch(() => {
        if (!mounted) return;
        const cachedUser = getCachedBootUser();
        if (cachedUser) {
          setActiveUser(cachedUser);
          setScreen('dashboard');
        } else {
          setActiveUser(null);
          setScreen('login');
        }
        setAuthChecking(false);
      });

    const { data: authListener } = supabase.auth.onAuthStateChange(
      (event, session) => {
        applySession(session, event);
      }
    );

    return () => {
      mounted = false;
      authListener?.subscription?.unsubscribe();
    };
  }, []);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const handleLoginSuccess = ({ email, rememberMe, session }) => {
    try {
      if (rememberMe) {
        localStorage.setItem(REMEMBER_EMAIL_KEY, email);
        setRememberedEmail(email);
      } else {
        localStorage.removeItem(REMEMBER_EMAIL_KEY);
        setRememberedEmail('');
      }
    } catch {
      // Ignore storage errors
    }

    if (isSupabaseConfigured && session?.user) {
      const profile = mapSupabaseUserToProfile(session.user);
      persistUserProfile(profile);
      setActiveUser(profile);
      setScreen('dashboard');
      return;
    }

    if (isSupabaseConfigured) {
      return;
    }

    const stored = readStoredUser();
    const fallbackName = email.split('@')[0] || 'User';
    const userPayload =
      stored && stored.email?.toLowerCase() === email.toLowerCase()
        ? stored
        : {
            id: null,
            name: fallbackName,
            email,
            primaryCurrency: stored?.primaryCurrency || 'KWD',
            secondaryCurrency: stored?.secondaryCurrency || 'INR',
            currencyMode:
              stored?.currencyMode === 'single' ? 'single' : 'dual',
            slotBanks: stored?.slotBanks
              ? normalizeSlotBanks(stored.slotBanks, stored.inrBanks, {
                  primaryCurrency: stored?.primaryCurrency || 'KWD',
                  secondaryCurrency: stored?.secondaryCurrency || 'INR',
                })
              : DEFAULT_SLOT_BANKS,
          };

    persistUserProfile(userPayload);
    setActiveUser(userPayload);
    setScreen('dashboard');
  };

  const handleVerificationRequired = (email) => {
    setPendingVerificationEmail(email);
    setScreen('verify-email');
  };

  const handleSignUpSuccess = ({
    name,
    email,
    primaryCurrency,
    secondaryCurrency,
    currencyMode = 'single',
    session,
  }) => {
    if (isSupabaseConfigured && session?.user) {
      const profile = mapSupabaseUserToProfile(session.user);
      persistUserProfile(profile);
      setActiveUser(profile);
      setScreen('dashboard');
      return;
    }

    if (isSupabaseConfigured) {
      return;
    }

    const userPayload = {
      id: null,
      name,
      email,
      primaryCurrency,
      secondaryCurrency,
      currencyMode: currencyMode === 'single' ? 'single' : 'dual',
      slotBanks: DEFAULT_SLOT_BANKS,
    };
    persistUserProfile(userPayload);
    resetSampleTransactions(primaryCurrency, secondaryCurrency);
    setActiveUser(userPayload);
    setScreen('dashboard');
  };

  const handleUpdateUser = async (updatedProfile) => {
    persistUserProfile(updatedProfile);
    setActiveUser(updatedProfile);

    if (isSupabaseConfigured && supabase && updatedProfile?.id) {
      if (isBrowserOffline()) {
        enqueueOfflineOperation(updatedProfile.id, {
          op: 'profile_update',
          entityId: updatedProfile.id,
          payload: updatedProfile,
        });
        return;
      }

      const { error } = await syncCloudUserProfile(updatedProfile);
      if (error && isLikelyNetworkError(error)) {
        enqueueOfflineOperation(updatedProfile.id, {
          op: 'profile_update',
          entityId: updatedProfile.id,
          payload: updatedProfile,
        });
      }
    }
  };

  const handleLogout = async () => {
    const closingUserId = activeUser?.id || readStoredUser()?.id || null;
    if (isSupabaseConfigured && supabase && !isBrowserOffline()) {
      try {
        await supabase.auth.signOut();
      } catch {
        // Ignore network errors during sign out
      }
    }
    try {
      localStorage.removeItem(SESSION_STORAGE_KEY);
      if (closingUserId) {
        clearOfflineUserStorage(closingUserId);
      }
      if (isSupabaseConfigured) {
        localStorage.removeItem(USER_STORAGE_KEY);
        localStorage.removeItem(TRANSACTIONS_STORAGE_KEY);
        localStorage.removeItem(CUSTOM_CATEGORIES_STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors
    }
    setActiveUser(null);
    setScreen('login');
  };

  useEffect(() => {
    const handlePopState = () => {
      setShowPrivacyRoute(isPrivacyPath());
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const openPrivacyPolicy = () => {
    if (window.location.pathname !== '/privacy') {
      window.history.pushState({ privacy: true }, '', '/privacy');
    }
    setShowPrivacyRoute(true);
  };

  const closePrivacyPolicy = () => {
    if (isPrivacyPath()) {
      window.history.pushState(null, '', '/');
    }
    setShowPrivacyRoute(false);
  };

  const isDashboardScreen =
    !showPrivacyRoute && !authChecking && screen === 'dashboard' && activeUser;

  return (
    <div
      className={`flex w-full flex-col bg-slate-100 transition-colors duration-200 sm:min-h-dvh sm:items-center sm:justify-center sm:p-6 dark:bg-slate-950 ${
        isDashboardScreen
          ? 'h-[100dvh] overflow-hidden sm:h-auto'
          : 'min-h-dvh pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] sm:pt-6 sm:pb-6'
      }`}
    >
      <main
        className={`flex w-full flex-col overflow-hidden bg-white transition-colors duration-200 sm:h-auto sm:min-h-0 sm:max-w-[440px] sm:rounded-3xl sm:border sm:border-slate-200/90 sm:shadow-xl sm:shadow-slate-200/70 dark:bg-slate-900 sm:dark:border-slate-800 sm:dark:shadow-black/50 ${
          isDashboardScreen ? 'h-full min-h-0' : 'min-h-dvh'
        }`}
      >
        {showPrivacyRoute ? (
          <PrivacyPolicyScreen
            theme={theme}
            onToggleTheme={toggleTheme}
            onBackToApp={closePrivacyPolicy}
          />
        ) : authChecking ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 py-20">
            <Loader2
              className="h-8 w-8 animate-spin text-[#059669]"
              aria-hidden="true"
            />
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Restoring secure session...
            </p>
          </div>
        ) : (
          <>
            {screen === 'login' && (
              <LoginScreen
                theme={theme}
                onToggleTheme={toggleTheme}
                onSwitchToSignUp={() => setScreen('signup')}
                onSuccess={handleLoginSuccess}
                onRequireSignupVerification={(unverifiedEmail) => {
                  setPendingVerificationEmail(unverifiedEmail);
                  setScreen('verify-email');
                }}
                onRecoveryVerifyStart={() => {
                  recoveryFlowActiveRef.current = true;
                }}
                onRecoveryVerifyFail={() => {
                  recoveryFlowActiveRef.current = false;
                }}
                onRecoveryVerified={(session) => {
                  recoveryFlowActiveRef.current = true;
                  if (session?.user) {
                    const profile = mapSupabaseUserToProfile(session.user);
                    persistUserProfile(profile);
                    setActiveUser(profile);
                  }
                  setScreen('reset-password');
                }}
                initialEmail={rememberedEmail}
                initialRemember={Boolean(rememberedEmail)}
                onOpenPrivacyPolicy={openPrivacyPolicy}
              />
            )}

            {screen === 'signup' && (
              <SignUpScreen
                theme={theme}
                onToggleTheme={toggleTheme}
                onBackToLogin={() => setScreen('login')}
                onVerificationRequired={handleVerificationRequired}
                onSuccess={handleSignUpSuccess}
                onOpenPrivacyPolicy={openPrivacyPolicy}
              />
            )}

            {screen === 'verify-email' && (
              <VerifyEmailScreen
                theme={theme}
                onToggleTheme={toggleTheme}
                email={pendingVerificationEmail}
                onVerified={(session) => {
                  if (session?.user) {
                    const profile = mapSupabaseUserToProfile(session.user);
                    persistUserProfile(profile);
                    setActiveUser(profile);
                    setScreen('dashboard');
                  }
                }}
                onBackToLogin={() => setScreen('login')}
              />
            )}

            {screen === 'reset-password' && (
              <ResetPasswordScreen
                theme={theme}
                onToggleTheme={toggleTheme}
                onComplete={() => {
                  recoveryFlowActiveRef.current = false;
                  window.history.replaceState(
                    null,
                    '',
                    window.location.pathname
                  );
                  if (activeUser) {
                    setScreen('dashboard');
                  } else {
                    setScreen('login');
                  }
                }}
                onCancel={() => {
                  recoveryFlowActiveRef.current = false;
                  handleLogout();
                }}
              />
            )}

            {screen === 'dashboard' && activeUser && (
              <DashboardScreen
                key={activeUser.id || activeUser.email}
                theme={theme}
                onToggleTheme={toggleTheme}
                user={activeUser}
                onUpdateUser={handleUpdateUser}
                onLogout={handleLogout}
                onOpenPrivacyPolicy={openPrivacyPolicy}
              />
            )}
          </>
        )}
      </main>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}
