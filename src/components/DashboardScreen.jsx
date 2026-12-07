import { useEffect, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  History,
  Home,
  Loader2,
  Plus,
  Settings,
} from 'lucide-react';
import {
  loadCustomCategories,
  saveCustomCategories,
} from '../data/categories';
import {
  clearAllCloudUserData,
  deleteCloudTransaction,
  fetchCloudCustomCategories,
  fetchCloudTransactions,
  insertCloudCustomCategory,
  insertCloudTransaction,
  updateCloudTransaction,
} from '../data/cloudSync';
import {
  computePocketMetrics,
  createUuid,
  loadOrSeedTransactions,
  resolveTransactionSlot,
  saveTransactions,
} from '../data/transactions';
import { isSupabaseConfigured } from '../lib/supabase';
import AddTransactionModal from './AddTransactionModal';
import AnalyticsTab from './AnalyticsTab';
import DashboardHome from './DashboardHome';
import HistoryTab from './HistoryTab';
import SettingsTab from './SettingsTab';
import ThemeToggle from './ThemeToggle';
import TransferModal from './TransferModal';
import WalletBadge from './WalletBadge';

function readUserProfile(fallbackUser) {
  try {
    const raw = localStorage.getItem('sa_expence_user');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return {
          id: parsed.id || fallbackUser?.id || null,
          name: parsed.name || fallbackUser?.name || 'User',
          email: parsed.email || fallbackUser?.email || '',
          primaryCurrency:
            parsed.primaryCurrency || fallbackUser?.primaryCurrency || 'KWD',
          secondaryCurrency:
            parsed.secondaryCurrency ||
            fallbackUser?.secondaryCurrency ||
            'INR',
          currencyMode:
            parsed.currencyMode === 'single'
              ? 'single'
              : fallbackUser?.currencyMode === 'single'
                ? 'single'
                : 'dual',
        };
      }
    }
  } catch {
    // Ignore storage errors
  }
  return {
    id: fallbackUser?.id || null,
    name: fallbackUser?.name || 'User',
    email: fallbackUser?.email || '',
    primaryCurrency: fallbackUser?.primaryCurrency || 'KWD',
    secondaryCurrency: fallbackUser?.secondaryCurrency || 'INR',
    currencyMode: fallbackUser?.currencyMode === 'single' ? 'single' : 'dual',
  };
}

export default function DashboardScreen({
  theme,
  onToggleTheme,
  user,
  onUpdateUser,
  onLogout,
}) {
  const profile = readUserProfile(user);
  const isCloudMode = Boolean(isSupabaseConfigured && profile.id);

  const [activeTab, setActiveTab] = useState('home');
  const [selectedMonth, setSelectedMonth] = useState('2026-12');
  const [activeCurrencySlot, setActiveCurrencySlot] = useState('primary');
  const effectiveCurrencySlot =
    profile.currencyMode === 'single' ? 'primary' : activeCurrencySlot;
  const [transactions, setTransactions] = useState(() =>
    isCloudMode
      ? []
      : loadOrSeedTransactions(
          profile.primaryCurrency,
          profile.secondaryCurrency
        )
  );
  const [customCategories, setCustomCategories] = useState(() =>
    isCloudMode ? { expense: [], income: [] } : loadCustomCategories()
  );
  const [isSyncing, setIsSyncing] = useState(isCloudMode);
  const [syncError, setSyncError] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState(null);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [editingTransfer, setEditingTransfer] = useState(null);

  useEffect(() => {
    if (!isCloudMode || !profile.id) return undefined;

    let cancelled = false;
    async function loadCloudData() {
      setIsSyncing(true);
      setSyncError('');

      const [txRes, catRes] = await Promise.all([
        fetchCloudTransactions(profile.id),
        fetchCloudCustomCategories(profile.id),
      ]);

      if (cancelled) return;

      if (txRes.error) {
        setSyncError(
          `Cloud sync error: ${txRes.error.message}. Make sure the Supabase tables are created.`
        );
      } else if (txRes.data) {
        setTransactions(txRes.data);
        saveTransactions(txRes.data);
      }

      if (catRes.error) {
        setSyncError((prev) =>
          prev || `Category sync error: ${catRes.error.message}`
        );
      } else if (catRes.data) {
        setCustomCategories(catRes.data);
        saveCustomCategories(catRes.data);
      }

      setIsSyncing(false);
    }

    loadCloudData();
    return () => {
      cancelled = true;
    };
  }, [isCloudMode, profile.id]);

  const handleOpenAddModal = () => {
    setEditingTransaction(null);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (transaction) => {
    if (transaction?.type === 'transfer') {
      setEditingTransfer(transaction);
      setIsTransferModalOpen(true);
      return;
    }
    setEditingTransaction(transaction);
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingTransaction(null);
  };

  const handleOpenTransferModal = () => {
    setEditingTransfer(null);
    setIsTransferModalOpen(true);
  };

  const handleCloseTransferModal = () => {
    setIsTransferModalOpen(false);
    setEditingTransfer(null);
  };

  const handleAddCustomCategory = (type, { name, icon }) => {
    const newCategory = {
      id: createUuid(),
      name,
      icon,
      badgeClass:
        type === 'expense'
          ? 'bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400'
          : 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400',
    };

    const nextCategories = {
      ...customCategories,
      [type]: [...(customCategories[type] || []), newCategory],
    };
    setCustomCategories(nextCategories);
    saveCustomCategories(nextCategories);

    if (isCloudMode && profile.id) {
      insertCloudCustomCategory(newCategory, type, profile.id).then(
        ({ error }) => {
          if (error) {
            setSyncError(`Failed to sync category: ${error.message}`);
          }
        }
      );
    }

    return newCategory;
  };

  const handleSaveTransaction = (savedTx) => {
    const isUpdate = Boolean(savedTx.id);
    const resolvedTx = isUpdate ? savedTx : { ...savedTx, id: createUuid() };

    const updatedList = isUpdate
      ? transactions.map((tx) => (tx.id === resolvedTx.id ? resolvedTx : tx))
      : [resolvedTx, ...transactions];

    const sorted = [...updatedList].sort((a, b) => b.date.localeCompare(a.date));
    setTransactions(sorted);
    saveTransactions(sorted);

    // Sync month & currency slot so the saved transaction is visible immediately
    const txMonth = resolvedTx.date.slice(0, 7);
    if (txMonth !== selectedMonth) {
      setSelectedMonth(txMonth);
    }
    const resolvedSlot =
      profile.currencyMode === 'single'
        ? 'primary'
        : resolvedTx.slot ||
          resolveTransactionSlot(
            resolvedTx,
            profile.primaryCurrency,
            profile.secondaryCurrency
          );
    setActiveCurrencySlot(
      resolvedSlot === 'secondary' ? 'secondary' : 'primary'
    );

    handleCloseModal();
    handleCloseTransferModal();

    if (isCloudMode && profile.id) {
      setSyncError('');
      const op = isUpdate
        ? updateCloudTransaction(resolvedTx, profile.id)
        : insertCloudTransaction(resolvedTx, profile.id);
      op.then(({ error }) => {
        if (error) {
          setSyncError(`Failed to sync transaction: ${error.message}`);
        }
      });
    }
  };

  const handleDeleteTransaction = (txId) => {
    const updated = transactions.filter((tx) => tx.id !== txId);
    setTransactions(updated);
    saveTransactions(updated);
    handleCloseModal();
    handleCloseTransferModal();

    if (isCloudMode && profile.id) {
      setSyncError('');
      deleteCloudTransaction(txId, profile.id).then(({ error }) => {
        if (error) {
          setSyncError(`Failed to delete cloud transaction: ${error.message}`);
        }
      });
    }
  };

  const handleUpdateCurrencyPreferences = ({
    primaryCurrency,
    secondaryCurrency,
    currencyMode,
  }) => {
    const updatedProfile = {
      ...profile,
      primaryCurrency: primaryCurrency ?? profile.primaryCurrency,
      secondaryCurrency: secondaryCurrency ?? profile.secondaryCurrency,
      currencyMode: currencyMode ?? profile.currencyMode,
    };
    if (updatedProfile.currencyMode === 'single') {
      setActiveCurrencySlot('primary');
    }
    onUpdateUser(updatedProfile);
  };

  const handleClearAllData = async () => {
    const emptyCategories = { expense: [], income: [] };
    setTransactions([]);
    saveTransactions([]);
    setCustomCategories(emptyCategories);
    saveCustomCategories(emptyCategories);
    setSyncError('');

    if (isCloudMode && profile.id) {
      const { error } = await clearAllCloudUserData(profile.id);
      if (error) {
        setSyncError(`Failed to clear cloud data: ${error.message}`);
        return { error };
      }
    }

    return { error: null };
  };

  const navButtonClass = (tabKey) =>
    `flex flex-1 cursor-pointer flex-col items-center justify-center gap-1 py-0.5 text-[11px] leading-tight font-semibold transition-colors ${
      activeTab === tabKey
        ? 'text-[#059669] dark:text-emerald-400'
        : 'text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300'
    }`;

  const showAppHeader = activeTab === 'home' || activeTab === 'settings';

  return (
    <div className="flex h-full min-h-0 flex-col overflow-hidden sm:h-[min(840px,calc(100dvh-3rem))]">
      {/* App Header for Home & Settings */}
      {showAppHeader && (
        <header className="shrink-0 border-b border-slate-100 bg-white/95 px-3.5 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2 backdrop-blur-sm sm:px-5 sm:py-3 dark:border-slate-800/80 dark:bg-slate-900/95">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <WalletBadge compact />
              <div className="min-w-0">
                <h1 className="truncate text-sm font-extrabold tracking-tight text-slate-900 dark:text-white">
                  SA EXPENCE TRACKER
                </h1>
                <p className="flex items-center gap-1.5 truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  <span>Hi, {profile.name}</span>
                  {isSyncing && (
                    <Loader2
                      className="h-3 w-3 animate-spin text-[#059669]"
                      aria-label="Syncing with Supabase"
                    />
                  )}
                </p>
              </div>
            </div>

            <ThemeToggle theme={theme} onToggle={onToggleTheme} />
          </div>
        </header>
      )}

      {syncError && (
        <div
          role="alert"
          className="flex shrink-0 items-center gap-2 border-b border-rose-200 bg-rose-50 px-4 py-2 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/60 dark:text-rose-300"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="flex-1">{syncError}</span>
          <button
            type="button"
            onClick={() => setSyncError('')}
            className="cursor-pointer font-semibold underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main View Area */}
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        {activeTab === 'home' && (
          <div className="min-h-0 flex-1 overflow-y-auto">
            <DashboardHome
              selectedMonth={selectedMonth}
              onChangeMonth={setSelectedMonth}
              primaryCurrency={profile.primaryCurrency}
              secondaryCurrency={profile.secondaryCurrency}
              currencyMode={profile.currencyMode}
              activeCurrencySlot={effectiveCurrencySlot}
              onSelectCurrencySlot={setActiveCurrencySlot}
              transactions={transactions}
              customCategories={customCategories}
              onEditTransaction={handleOpenEditModal}
              onOpenTransferModal={handleOpenTransferModal}
              onViewAllTransactions={() => setActiveTab('history')}
            />
          </div>
        )}

        {activeTab === 'history' && (
          <HistoryTab
            theme={theme}
            onToggleTheme={onToggleTheme}
            primaryCurrency={profile.primaryCurrency}
            secondaryCurrency={profile.secondaryCurrency}
            currencyMode={profile.currencyMode}
            transactions={transactions}
            customCategories={customCategories}
            onEditTransaction={handleOpenEditModal}
          />
        )}

        {activeTab === 'analytics' && (
          <AnalyticsTab
            theme={theme}
            onToggleTheme={onToggleTheme}
            selectedMonth={selectedMonth}
            onChangeMonth={setSelectedMonth}
            primaryCurrency={profile.primaryCurrency}
            secondaryCurrency={profile.secondaryCurrency}
            currencyMode={profile.currencyMode}
            activeCurrencySlot={effectiveCurrencySlot}
            onSelectCurrencySlot={setActiveCurrencySlot}
            transactions={transactions}
            customCategories={customCategories}
          />
        )}

        {activeTab === 'settings' && (
          <div className="min-h-0 flex-1 overflow-y-auto pb-6">
            <SettingsTab
              user={profile}
              selectedMonth={selectedMonth}
              transactions={transactions}
              customCategories={customCategories}
              onUpdateCurrencyPreferences={handleUpdateCurrencyPreferences}
              onClearAllData={handleClearAllData}
              onLogout={onLogout}
            />
          </div>
        )}
      </div>

      {/* Pinned Bottom Navigation Bar (5 items) */}
      <nav
        aria-label="Primary Navigation"
        className="relative z-20 h-auto shrink-0 border-t border-slate-200/80 bg-white/95 px-2 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/95"
      >
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className={navButtonClass('home')}
            aria-current={activeTab === 'home' ? 'page' : undefined}
          >
            <Home className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>Home</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={navButtonClass('history')}
            aria-current={activeTab === 'history' ? 'page' : undefined}
          >
            <History className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>History</span>
          </button>

          {/* Central Circular + Button */}
          <div className="flex flex-1 items-center justify-center">
            <button
              type="button"
              onClick={handleOpenAddModal}
              aria-label="Add Income or Expense"
              className="relative z-30 -mt-6 flex h-12 w-12 cursor-pointer items-center justify-center rounded-full bg-[#059669] text-white shadow-lg shadow-emerald-600/35 ring-4 ring-white transition hover:bg-emerald-700 active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 sm:-mt-7 sm:h-14 sm:w-14 dark:ring-slate-900 dark:shadow-emerald-950/80"
            >
              <Plus className="h-6 w-6 sm:h-7 sm:w-7" strokeWidth={2.5} aria-hidden="true" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setActiveTab('analytics')}
            className={navButtonClass('analytics')}
            aria-current={activeTab === 'analytics' ? 'page' : undefined}
          >
            <BarChart3 className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>Analytics</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            className={navButtonClass('settings')}
            aria-current={activeTab === 'settings' ? 'page' : undefined}
          >
            <Settings className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>Settings</span>
          </button>
        </div>
      </nav>

      <AddTransactionModal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        theme={theme}
        onToggleTheme={onToggleTheme}
        primaryCurrency={profile.primaryCurrency}
        secondaryCurrency={profile.secondaryCurrency}
        currencyMode={profile.currencyMode}
        defaultCurrencySlot={effectiveCurrencySlot}
        customCategories={customCategories}
        editingTransaction={editingTransaction}
        onAddCustomCategory={handleAddCustomCategory}
        onSave={handleSaveTransaction}
        onDelete={handleDeleteTransaction}
      />

      {(() => {
        const activeSlotCurrency =
          effectiveCurrencySlot === 'secondary'
            ? profile.secondaryCurrency
            : profile.primaryCurrency;
        const transferSlot = editingTransfer
          ? resolveTransactionSlot(
              editingTransfer,
              profile.primaryCurrency,
              profile.secondaryCurrency
            )
          : effectiveCurrencySlot;
        const transferCurrency =
          editingTransfer?.currency || activeSlotCurrency;
        const hasSameCurrencies =
          profile.currencyMode !== 'single' &&
          profile.primaryCurrency === profile.secondaryCurrency;
        const transferSlotLabel =
          profile.currencyMode === 'single'
            ? transferCurrency
            : hasSameCurrencies
              ? `${transferSlot === 'secondary' ? 'Secondary' : 'Primary'} (${transferCurrency})`
              : transferCurrency;
        const transferMonth = editingTransfer
          ? editingTransfer.date.slice(0, 7)
          : selectedMonth;
        const transferMetrics = computePocketMetrics(
          transactions.filter(
            (tx) =>
              resolveTransactionSlot(
                tx,
                profile.primaryCurrency,
                profile.secondaryCurrency
              ) === transferSlot &&
              tx.currency === transferCurrency &&
              tx.date.startsWith(transferMonth)
          )
        );

        return (
          <TransferModal
            isOpen={isTransferModalOpen}
            onClose={handleCloseTransferModal}
            theme={theme}
            onToggleTheme={onToggleTheme}
            currency={transferCurrency}
            slot={transferSlot}
            slotLabel={transferSlotLabel}
            bankBalance={transferMetrics.bankBalance}
            walletBalance={transferMetrics.walletBalance}
            editingTransfer={editingTransfer}
            onSave={handleSaveTransaction}
            onDelete={handleDeleteTransaction}
          />
        );
      })()}
    </div>
  );
}
