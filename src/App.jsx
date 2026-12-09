import { Component, useCallback, useEffect, useRef, useState } from 'react';
import CloudAuthModal from './components/CloudAuthModal';
import DashboardScreen from './components/DashboardScreen';
import PrivacyPolicyScreen from './components/PrivacyPolicyScreen';
import ResetPasswordScreen from './components/ResetPasswordScreen';
import { DEFAULT_SLOT_BANKS, normalizeSlotBanks } from './data/bankAccounts';
import { CUSTOM_CATEGORIES_STORAGE_KEY } from './data/categories';
import {
  GUEST_CUSTOMIZED_STORAGE_KEY,
  mapSupabaseUserToProfile,
  migrateGuestDataToCloud,
  syncCloudUserProfile,
} from './data/cloudSync';
import {
  clearOfflineUserStorage,
  enqueueOfflineOperation,
  isLikelyNetworkError,
  readOfflineCache,
  readOfflineQueue,
  writeOfflineCache,
} from './data/offlineStore';
import { TRANSACTIONS_STORAGE_KEY } from './data/transactions';
import { isSupabaseConfigured, supabase } from './lib/supabase';

const THEME_STORAGE_KEY = 'sa_expence_theme';
const USER_STORAGE_KEY = 'sa_expence_user';
const SESSION_STORAGE_KEY = 'sa_expence_session';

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

function createDefaultGuestProfile() {
  return {
    id: null,
    name: 'Guest',
    email: '',
    primaryCurrency: 'KWD',
    secondaryCurrency: 'INR',
    currencyMode: 'dual',
    slotBanks: normalizeSlotBanks(DEFAULT_SLOT_BANKS, null, {
      primaryCurrency: 'KWD',
      secondaryCurrency: 'INR',
    }),
  };
}

function getGuestBootProfile() {
  const stored = readStoredUser();
  if (stored && !stored.id) {
    return {
      ...stored,
      id: null,
      name: stored.name || 'Guest',
      email: '',
    };
  }
  return createDefaultGuestProfile();
}

function persistUserProfile(profile) {
  try {
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(profile));
    if (profile?.id) {
      localStorage.setItem(SESSION_STORAGE_KEY, 'active');
      writeOfflineCache(profile.id, { profile });
    } else {
      localStorage.removeItem(SESSION_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

function getCachedBootUser() {
  if (!hasActiveSession()) return null;
  const stored = readStoredUser();
  if (!stored || !stored.id) return null;
  const cached = readOfflineCache(stored.id);
  if (cached?.profile) {
    return { ...stored, ...cached.profile, id: stored.id };
  }
  return stored;
}

function getInitialBootUser() {
  return getCachedBootUser() || getGuestBootProfile();
}

function isBrowserOffline() {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

function isPrivacyPath() {
  if (typeof window === 'undefined') return false;
  return window.location.pathname.replace(/\/+$/, '') === '/privacy';
}

function AppContent() {
  const [theme, setTheme] = useState(getInitialTheme);
  const [showPrivacyRoute, setShowPrivacyRoute] = useState(() => isPrivacyPath());
  const [activeUser, setActiveUser] = useState(() => getInitialBootUser());
  const [screen, setScreen] = useState('dashboard');
  const [activeTab, setActiveTab] = useState('home');
  const [isCloudAuthOpen, setIsCloudAuthOpen] = useState(false);
  const [cloudAuthInitialMode, setCloudAuthInitialMode] = useState('signup');

  const activeUserRef = useRef(activeUser);
  const cloudAuthOpenRef = useRef(isCloudAuthOpen);
  const recoveryFlowActiveRef = useRef(false);
  const migrationInFlightRef = useRef(null);

  useEffect(() => {
    activeUserRef.current = activeUser;
  }, [activeUser]);

  useEffect(() => {
    cloudAuthOpenRef.current = isCloudAuthOpen;
  }, [isCloudAuthOpen]);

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

  const resolveAndMigrateCloudSession = useCallback(
    async (supabaseUser, { preferGuestSettings = false } = {}) => {
      if (!supabaseUser?.id) return null;

      let profile;
      const currentUser = activeUserRef.current;

      if (currentUser?.id === supabaseUser.id) {
        profile = mapSupabaseUserToProfile(supabaseUser);
      } else {
        if (migrationInFlightRef.current?.userId === supabaseUser.id) {
          const res = await migrationInFlightRef.current.promise;
          profile = res.profile;
        } else {
          const guestProfile =
            currentUser && !currentUser.id ? currentUser : null;
          const promise = migrateGuestDataToCloud(supabaseUser, {
            guestProfile,
            preferGuestSettings,
          });
          migrationInFlightRef.current = {
            userId: supabaseUser.id,
            promise,
          };
          try {
            const res = await promise;
            profile = res.profile;
          } finally {
            if (migrationInFlightRef.current?.userId === supabaseUser.id) {
              migrationInFlightRef.current = null;
            }
          }
        }
      }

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
      activeUserRef.current = profile;
      setActiveUser(profile);
      return profile;
    },
    []
  );

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return undefined;

    let mounted = true;

    const applySession = async (session, eventName) => {
      if (!mounted) return;
      const isRecoveryUrl =
        window.location.hash.includes('type=recovery') ||
        window.location.search.includes('type=recovery');

      const isExternalRecovery =
        isRecoveryUrl ||
        ((eventName === 'PASSWORD_RECOVERY' || recoveryFlowActiveRef.current) &&
          !cloudAuthOpenRef.current);

      if (isExternalRecovery && session?.user) {
        recoveryFlowActiveRef.current = true;
        await resolveAndMigrateCloudSession(session.user);
        if (!mounted) return;
        setScreen('reset-password');
        return;
      }

      if (session?.user) {
        await resolveAndMigrateCloudSession(session.user);
        if (!mounted) return;
        setScreen((prev) =>
          prev === 'reset-password' ? 'reset-password' : 'dashboard'
        );
      } else {
        const cachedUser = getCachedBootUser();
        const keepOfflineSession =
          eventName !== 'SIGNED_OUT' &&
          Boolean(cachedUser) &&
          isBrowserOffline();

        if (keepOfflineSession) {
          setActiveUser(cachedUser);
          setScreen('dashboard');
        } else if (activeUserRef.current?.id) {
          // Signed out or expired cloud session -> return cleanly to Guest Mode
          try {
            localStorage.removeItem(SESSION_STORAGE_KEY);
          } catch {
            // Ignore storage errors
          }
          const guest = getGuestBootProfile();
          activeUserRef.current = guest;
          setActiveUser(guest);
          setScreen('dashboard');
        }
      }
    };

    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (error && isLikelyNetworkError(error)) {
          const cachedUser = getCachedBootUser();
          if (cachedUser && mounted) {
            setActiveUser(cachedUser);
            setScreen('dashboard');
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
        } else {
          setActiveUser(getGuestBootProfile());
        }
        setScreen('dashboard');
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
  }, [resolveAndMigrateCloudSession]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const handleOpenCloudAuth = (initialMode = 'signup') => {
    setCloudAuthInitialMode(initialMode === 'signin' ? 'signin' : 'signup');
    setIsCloudAuthOpen(true);
  };

  const handleCloudAuthSuccess = async (session, { isNewAccount = false } = {}) => {
    if (!session?.user) return;
    await resolveAndMigrateCloudSession(session.user, {
      preferGuestSettings: isNewAccount,
    });
    setScreen('dashboard');
  };

  const handleUpdateUser = async (updatedProfile) => {
    persistUserProfile(updatedProfile);
    activeUserRef.current = updatedProfile;
    setActiveUser(updatedProfile);

    if (!updatedProfile?.id) {
      try {
        localStorage.setItem(GUEST_CUSTOMIZED_STORAGE_KEY, 'true');
      } catch {
        // Ignore storage errors
      }
      return;
    }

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
    const closingUserId = activeUserRef.current?.id || readStoredUser()?.id || null;
    if (isSupabaseConfigured && supabase && !isBrowserOffline()) {
      try {
        await supabase.auth.signOut();
      } catch {
        // Ignore network errors during sign out
      }
    }
    try {
      localStorage.removeItem(SESSION_STORAGE_KEY);
      localStorage.removeItem(GUEST_CUSTOMIZED_STORAGE_KEY);
      if (closingUserId) {
        clearOfflineUserStorage(closingUserId);
      }
      localStorage.removeItem(USER_STORAGE_KEY);
      localStorage.removeItem(TRANSACTIONS_STORAGE_KEY);
      localStorage.removeItem(CUSTOM_CATEGORIES_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    const guestProfile = createDefaultGuestProfile();
    persistUserProfile(guestProfile);
    activeUserRef.current = guestProfile;
    setActiveUser(guestProfile);
    setScreen('dashboard');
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

  const isDashboardScreen = !showPrivacyRoute && screen === 'dashboard';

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
        ) : screen === 'reset-password' ? (
          <ResetPasswordScreen
            theme={theme}
            onToggleTheme={toggleTheme}
            onComplete={() => {
              recoveryFlowActiveRef.current = false;
              window.history.replaceState(null, '', window.location.pathname);
              setScreen('dashboard');
            }}
            onCancel={() => {
              recoveryFlowActiveRef.current = false;
              handleLogout();
            }}
          />
        ) : (
          <DashboardScreen
            key={activeUser?.id || 'guest'}
            theme={theme}
            onToggleTheme={toggleTheme}
            user={activeUser}
            activeTab={activeTab}
            onTabChange={setActiveTab}
            onUpdateUser={handleUpdateUser}
            onLogout={handleLogout}
            onOpenCloudAuth={handleOpenCloudAuth}
            onOpenPrivacyPolicy={openPrivacyPolicy}
          />
        )}
      </main>

      <CloudAuthModal
        isOpen={isCloudAuthOpen}
        initialMode={cloudAuthInitialMode}
        guestProfile={activeUser?.id ? null : activeUser}
        onClose={() => setIsCloudAuthOpen(false)}
        onAuthSuccess={handleCloudAuthSuccess}
      />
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
