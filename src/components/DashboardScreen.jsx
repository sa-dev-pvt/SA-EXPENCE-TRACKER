import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  Check,
  History,
  Home,
  Loader2,
  Plus,
  Settings,
  WifiOff,
} from 'lucide-react';
import {
  DEFAULT_SLOT_BANKS,
  getBanksForSlot,
  normalizeBankAccounts,
  normalizeSlotBanks,
} from '../data/bankAccounts';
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
  syncCloudUserProfile,
  updateCloudTransaction,
} from '../data/cloudSync';
import {
  applyPendingStatusMarkers,
  createOfflineTempId,
  enqueueOfflineOperation,
  isLikelyNetworkError,
  isOfflineTempId,
  mergeQueuedChangesIntoTransactions,
  readOfflineCache,
  readOfflineQueue,
  remapQueuedIds,
  writeOfflineCache,
  writeOfflineQueue,
} from '../data/offlineStore';
import {
  computePocketMetrics,
  createUuid,
  getSlotBankUsage,
  loadStoredTransactions,
  resolveTransactionSlot,
  saveTransactions,
} from '../data/transactions';
import { isSupabaseConfigured } from '../lib/supabase';
import { getTodayIsoDate } from '../utils/dateUtils';
import AddTransactionModal from './AddTransactionModal';
import AnalyticsTab from './AnalyticsTab';
import BankAccountsModal from './BankAccountsModal';
import CloudPromptModal from './CloudPromptModal';
import DashboardHome from './DashboardHome';
import HistoryTab from './HistoryTab';
import SettingsTab from './SettingsTab';
import ThemeToggle from './ThemeToggle';
import TransferModal from './TransferModal';
import WalletBadge from './WalletBadge';

const CLOUD_PROMPT_DISMISSED_KEY = 'sa_expence_cloud_prompt_dismissed';

function hasDismissedCloudPrompt() {
  try {
    return localStorage.getItem(CLOUD_PROMPT_DISMISSED_KEY) === 'true';
  } catch {
    return false;
  }
}

function markCloudPromptDismissed() {
  try {
    localStorage.setItem(CLOUD_PROMPT_DISMISSED_KEY, 'true');
  } catch {
    // Ignore storage errors
  }
}

function readUserProfile(fallbackUser) {
  const primaryCurrency = fallbackUser?.primaryCurrency || 'KWD';
  const secondaryCurrency = fallbackUser?.secondaryCurrency || 'INR';
  if (fallbackUser && typeof fallbackUser === 'object') {
    return {
      id: fallbackUser.id || null,
      name: fallbackUser.name || (fallbackUser.id ? 'User' : 'Guest'),
      email: fallbackUser.email || '',
      primaryCurrency,
      secondaryCurrency,
      currencyMode: fallbackUser.currencyMode === 'single' ? 'single' : 'dual',
      slotBanks: normalizeSlotBanks(
        fallbackUser.slotBanks,
        fallbackUser.inrBanks,
        { primaryCurrency, secondaryCurrency }
      ),
    };
  }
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

export default function DashboardScreen({
  theme,
  onToggleTheme,
  user,
  activeTab: controlledTab,
  onTabChange,
  onUpdateUser,
  onLogout,
  onOpenCloudAuth,
  onOpenPrivacyPolicy,
}) {
  const profile = readUserProfile(user);
  const isCloudMode = Boolean(isSupabaseConfigured && profile.id);
  const profileRef = useRef(profile);

  const [internalTab, setInternalTab] = useState('home');
  const activeTab = controlledTab ?? internalTab;
  const setActiveTab = onTabChange ?? setInternalTab;
  const [selectedMonth, setSelectedMonth] = useState(() =>
    getTodayIsoDate().slice(0, 7)
  );
  const [activeCurrencySlot, setActiveCurrencySlot] = useState('primary');
  const effectiveCurrencySlot =
    profile.currencyMode === 'single' ? 'primary' : activeCurrencySlot;

  const [transactions, setTransactions] = useState(() => {
    if (!isCloudMode) {
      return loadStoredTransactions();
    }
    const cached = readOfflineCache(profile.id);
    const queue = readOfflineQueue(profile.id);
    if (cached?.transactions) {
      return mergeQueuedChangesIntoTransactions(cached.transactions, queue);
    }
    return mergeQueuedChangesIntoTransactions([], queue);
  });

  const [customCategories, setCustomCategories] = useState(() => {
    if (!isCloudMode) {
      return loadCustomCategories();
    }
    const cached = readOfflineCache(profile.id);
    return cached?.customCategories || { expense: [], income: [] };
  });

  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [pendingCount, setPendingCount] = useState(() =>
    isCloudMode ? readOfflineQueue(profile.id).length : 0
  );
  const [isSyncing, setIsSyncing] = useState(
    () =>
      isCloudMode &&
      (typeof navigator === 'undefined' || navigator.onLine !== false)
  );
  const [syncPillMode, setSyncPillMode] = useState('idle'); // 'idle' | 'syncing' | 'synced'
  const [syncError, setSyncError] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState(null);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [editingTransfer, setEditingTransfer] = useState(null);
  const [bankEditorSlot, setBankEditorSlot] = useState(null);
  const [isCloudPromptOpen, setIsCloudPromptOpen] = useState(false);

  const isSyncingRef = useRef(false);
  const syncedTimerRef = useRef(null);
  const transactionsRef = useRef(transactions);
  const customCategoriesRef = useRef(customCategories);
  const inFlightMutationsRef = useRef(new Map());

  useEffect(() => {
    profileRef.current = profile;
    transactionsRef.current = transactions;
    customCategoriesRef.current = customCategories;
  });

  const syncCloudAndFlushQueue = useCallback(async () => {
    const userId = profileRef.current?.id;
    if (!isCloudMode || !userId || isSyncingRef.current) return;

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setIsOnline(false);
      setIsSyncing(false);
      setSyncPillMode('idle');
      return;
    }

    isSyncingRef.current = true;
    const initialQueue = readOfflineQueue(userId);
    const hadPendingWrites = initialQueue.length > 0;
    setIsSyncing(true);
    if (hadPendingWrites) {
      setSyncPillMode('syncing');
    }
    setSyncError('');

    let networkInterrupted = false;
    let nonNetworkErrorMsg = '';

    try {
      for (const queuedItem of initialQueue) {
        // Re-read item from latest queue in case prior step remapped IDs
        const currentQueue = readOfflineQueue(userId);
        const item = currentQueue.find((q) => q.queueId === queuedItem.queueId);
        if (!item) continue;

        let opError = null;

        if (item.op === 'profile_update' && item.payload) {
          const res = await syncCloudUserProfile(item.payload);
          opError = res.error;
        } else if (item.op === 'create_category' && item.payload) {
          const catType = item.payload.categoryType || 'expense';
          const res = await insertCloudCustomCategory(
            item.payload,
            catType,
            userId
          );
          opError = res.error;
          if (!opError && res.data && isOfflineTempId(item.entityId)) {
            const confirmedCat = res.data;
            remapQueuedIds(userId, item.entityId, confirmedCat.id, 'category');
            const updatedCats = {
              ...customCategoriesRef.current,
              [catType]: (customCategoriesRef.current[catType] || []).map(
                (c) => (c.id === item.entityId ? confirmedCat : c)
              ),
            };
            customCategoriesRef.current = updatedCats;
            setCustomCategories(updatedCats);

            const remappedTxs = transactionsRef.current.map((tx) =>
              tx.category === item.entityId
                ? { ...tx, category: confirmedCat.id }
                : tx
            );
            transactionsRef.current = remappedTxs;
            setTransactions(remappedTxs);
            writeOfflineCache(userId, {
              profile: profileRef.current,
              transactions: remappedTxs,
              customCategories: updatedCats,
            });
          }
        } else if (item.op === 'create' && item.payload) {
          const res = await insertCloudTransaction(item.payload, userId);
          opError = res.error;
          if (!opError && res.data) {
            const confirmedTx = {
              ...res.data,
              pocket: res.data.pocket || item.payload.pocket,
              slot: res.data.slot || item.payload.slot,
            };
            remapQueuedIds(
              userId,
              item.entityId,
              confirmedTx.id,
              'transaction'
            );
            const updatedTxs = transactionsRef.current.map((tx) =>
              tx.id === item.entityId ? confirmedTx : tx
            );
            transactionsRef.current = updatedTxs;
            setTransactions(updatedTxs);
            writeOfflineCache(userId, {
              profile: profileRef.current,
              transactions: updatedTxs,
            });
          }
        } else if (item.op === 'update' && item.payload) {
          const res = await updateCloudTransaction(item.payload, userId);
          opError = res.error;
        } else if (item.op === 'delete' && item.entityId) {
          const res = await deleteCloudTransaction(item.entityId, userId);
          opError = res.error;
        } else if (item.op === 'clear_all') {
          const res = await clearAllCloudUserData(userId);
          opError = res.error;
        }

        if (opError) {
          if (isLikelyNetworkError(opError)) {
            networkInterrupted = true;
            setIsOnline(false);
          } else {
            nonNetworkErrorMsg = `Sync error: ${opError.message}`;
          }
          break;
        }

        const remaining = readOfflineQueue(userId).filter(
          (q) => q.queueId !== item.queueId
        );
        writeOfflineQueue(userId, remaining);
        setPendingCount(remaining.length);
      }

      if (!networkInterrupted && !nonNetworkErrorMsg) {
        const [txRes, catRes] = await Promise.all([
          fetchCloudTransactions(userId),
          fetchCloudCustomCategories(userId),
        ]);

        if (txRes.error) {
          if (isLikelyNetworkError(txRes.error)) {
            setIsOnline(false);
          } else {
            setSyncError(
              `Cloud sync error: ${txRes.error.message}. Make sure the Supabase tables are created.`
            );
          }
        } else if (txRes.data) {
          const latestQueue = readOfflineQueue(userId);
          const mergedTxs = mergeQueuedChangesIntoTransactions(
            txRes.data,
            latestQueue,
            {
              localTransactions: transactionsRef.current,
              inFlightMutations: inFlightMutationsRef.current,
            }
          );
          setTransactions(mergedTxs);
          saveTransactions(mergedTxs);
          setPendingCount(latestQueue.length);

          let nextCats = customCategoriesRef.current;
          if (!catRes.error && catRes.data) {
            nextCats = catRes.data;
            setCustomCategories(catRes.data);
            saveCustomCategories(catRes.data);
          } else if (catRes.error && !isLikelyNetworkError(catRes.error)) {
            setSyncError((prev) =>
              prev || `Category sync error: ${catRes.error.message}`
            );
          }

          writeOfflineCache(userId, {
            profile: profileRef.current,
            transactions: mergedTxs,
            customCategories: nextCats,
          });
          setIsOnline(true);

          if (hadPendingWrites && latestQueue.length === 0) {
            setSyncPillMode('synced');
            if (syncedTimerRef.current) {
              clearTimeout(syncedTimerRef.current);
            }
            syncedTimerRef.current = setTimeout(() => {
              setSyncPillMode('idle');
            }, 2500);
          } else {
            setSyncPillMode('idle');
          }
        }
      } else if (nonNetworkErrorMsg) {
        setSyncError(nonNetworkErrorMsg);
        setSyncPillMode('idle');
      } else {
        setSyncPillMode('idle');
      }
    } finally {
      isSyncingRef.current = false;
      setIsSyncing(false);
    }
  }, [isCloudMode]);

  useEffect(() => {
    if (!isCloudMode || !profile.id) return undefined;

    writeOfflineCache(profile.id, { profile: profileRef.current });
    const initTimer = window.setTimeout(() => {
      syncCloudAndFlushQueue();
    }, 0);

    const handleOnline = () => {
      setIsOnline(true);
      syncCloudAndFlushQueue();
    };

    const handleOffline = () => {
      setIsOnline(false);
      setSyncPillMode('idle');
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        if (typeof navigator !== 'undefined' && navigator.onLine === false) {
          setIsOnline(false);
        } else {
          setIsOnline(true);
          syncCloudAndFlushQueue();
        }
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.clearTimeout(initTimer);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (syncedTimerRef.current) {
        clearTimeout(syncedTimerRef.current);
      }
    };
  }, [isCloudMode, profile.id, syncCloudAndFlushQueue]);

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
    const offlineNow =
      isCloudMode &&
      typeof navigator !== 'undefined' &&
      navigator.onLine === false;
    const newCategory = {
      id: offlineNow ? createOfflineTempId() : createUuid(),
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
      writeOfflineCache(profile.id, {
        profile,
        customCategories: nextCategories,
      });
    }

    if (isCloudMode && profile.id) {
      if (offlineNow) {
        const nextQueue = enqueueOfflineOperation(profile.id, {
          op: 'create_category',
          entityId: newCategory.id,
          payload: { ...newCategory, categoryType: type },
        });
        setPendingCount(nextQueue.length);
        setIsOnline(false);
      } else {
        insertCloudCustomCategory(newCategory, type, profile.id).then(
          ({ data: confirmedCat, error }) => {
            if (error) {
              if (isLikelyNetworkError(error)) {
                const nextQueue = enqueueOfflineOperation(profile.id, {
                  op: 'create_category',
                  entityId: newCategory.id,
                  payload: { ...newCategory, categoryType: type },
                });
                setPendingCount(nextQueue.length);
                setIsOnline(false);
              } else {
                setSyncError(`Failed to sync category: ${error.message}`);
              }
            } else if (confirmedCat && confirmedCat.id !== newCategory.id) {
              setCustomCategories((prev) => {
                const updated = {
                  ...prev,
                  [type]: (prev[type] || []).map((c) =>
                    c.id === newCategory.id ? confirmedCat : c
                  ),
                };
                writeOfflineCache(profile.id, { customCategories: updated });
                return updated;
              });
            }
          }
        );
      }
    }

    return newCategory;
  };

  const handleSaveTransaction = (savedTx) => {
    const isUpdate = Boolean(savedTx.id);
    const offlineNow =
      isCloudMode &&
      typeof navigator !== 'undefined' &&
      navigator.onLine === false;

    const assignedId = isUpdate
      ? savedTx.id
      : offlineNow
        ? createOfflineTempId()
        : createUuid();

    const resolvedTx = {
      ...savedTx,
      id: assignedId,
      ...(offlineNow ? { syncStatus: 'pending' } : {}),
    };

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

    if (!isCloudMode && !isUpdate && !hasDismissedCloudPrompt()) {
      setIsCloudPromptOpen(true);
    }

    if (isCloudMode && profile.id) {
      setSyncError('');

      if (offlineNow || (isUpdate && isOfflineTempId(resolvedTx.id))) {
        const nextQueue = enqueueOfflineOperation(profile.id, {
          op: isUpdate ? 'update' : 'create',
          entityId: resolvedTx.id,
          payload: resolvedTx,
        });
        const marked = applyPendingStatusMarkers(sorted, nextQueue);
        setTransactions(marked);
        saveTransactions(marked);
        writeOfflineCache(profile.id, { profile, transactions: marked });
        setPendingCount(nextQueue.length);
        if (offlineNow) {
          setIsOnline(false);
        } else {
          syncCloudAndFlushQueue();
        }
        return;
      }

      writeOfflineCache(profile.id, { profile, transactions: sorted });
      inFlightMutationsRef.current.set(resolvedTx.id, {
        op: isUpdate ? 'update' : 'create',
        tx: resolvedTx,
      });

      const op = isUpdate
        ? updateCloudTransaction(resolvedTx, profile.id)
        : insertCloudTransaction(resolvedTx, profile.id);

      op.then(({ data: confirmedTx, error }) => {
        inFlightMutationsRef.current.delete(resolvedTx.id);

        if (error) {
          const fallbackId = isUpdate ? resolvedTx.id : createOfflineTempId();
          const queuedTx = {
            ...resolvedTx,
            id: fallbackId,
            syncStatus: 'pending',
          };
          const nextQueue = enqueueOfflineOperation(profile.id, {
            op: isUpdate ? 'update' : 'create',
            entityId: fallbackId,
            payload: queuedTx,
          });
          setTransactions((prev) => {
            const swapped = prev.map((tx) =>
              tx.id === resolvedTx.id ? queuedTx : tx
            );
            const marked = applyPendingStatusMarkers(swapped, nextQueue);
            saveTransactions(marked);
            writeOfflineCache(profile.id, {
              profile: profileRef.current,
              transactions: marked,
            });
            return marked;
          });
          setPendingCount(nextQueue.length);

          if (isLikelyNetworkError(error)) {
            setIsOnline(false);
          } else {
            setSyncError(
              `Failed to sync transaction: ${error.message}. Saved locally in Pending Sync.`
            );
          }
          return;
        }

        const resolvedConfirmed = confirmedTx
          ? {
              ...confirmedTx,
              pocket: confirmedTx.pocket || resolvedTx.pocket,
              slot: confirmedTx.slot || resolvedTx.slot,
            }
          : resolvedTx;

        setTransactions((prev) => {
          const updated = prev.map((tx) =>
            tx.id === resolvedTx.id ? resolvedConfirmed : tx
          );
          const marked = applyPendingStatusMarkers(
            updated,
            readOfflineQueue(profile.id)
          );
          saveTransactions(marked);
          writeOfflineCache(profile.id, {
            profile: profileRef.current,
            transactions: marked,
          });
          return marked;
        });
      });
    }
  };

  const handleDeleteTransaction = (txId) => {
    const updated = transactions.filter((tx) => tx.id !== txId);
    setTransactions(updated);
    saveTransactions(updated);
    handleCloseModal();
    handleCloseTransferModal();

    if (!isCloudMode && !isUpdate && !hasDismissedCloudPrompt()) {
      setIsCloudPromptOpen(true);
    }

    if (isCloudMode && profile.id) {
      setSyncError('');
      writeOfflineCache(profile.id, { profile, transactions: updated });

      const offlineNow =
        typeof navigator !== 'undefined' && navigator.onLine === false;

      if (offlineNow || isOfflineTempId(txId)) {
        const nextQueue = enqueueOfflineOperation(profile.id, {
          op: 'delete',
          entityId: txId,
          payload: null,
        });
        setPendingCount(nextQueue.length);
        if (offlineNow) {
          setIsOnline(false);
        }
        return;
      }

      inFlightMutationsRef.current.set(txId, { op: 'delete' });

      deleteCloudTransaction(txId, profile.id).then(({ error }) => {
        inFlightMutationsRef.current.delete(txId);

        if (error) {
          const nextQueue = enqueueOfflineOperation(profile.id, {
            op: 'delete',
            entityId: txId,
            payload: null,
          });
          setPendingCount(nextQueue.length);

          if (isLikelyNetworkError(error)) {
            setIsOnline(false);
          } else {
            setSyncError(
              `Failed to delete cloud transaction: ${error.message}. Queued for retry.`
            );
          }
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

  const handleUpdateSlotBanks = (slotKey, nextSlotBanks) => {
    const resolvedSlotKey = slotKey === 'secondary' ? 'secondary' : 'primary';
    const baseSlotBanks = normalizeSlotBanks(
      profile.slotBanks || DEFAULT_SLOT_BANKS,
      profile.inrBanks,
      {
        primaryCurrency: profile.primaryCurrency,
        secondaryCurrency: profile.secondaryCurrency,
      }
    );
    onUpdateUser({
      ...profile,
      slotBanks: {
        ...baseSlotBanks,
        [resolvedSlotKey]: normalizeBankAccounts(nextSlotBanks),
      },
    });
  };

  const handleClearAllData = async () => {
    const emptyCategories = { expense: [], income: [] };
    setTransactions([]);
    saveTransactions([]);
    setCustomCategories(emptyCategories);
    saveCustomCategories(emptyCategories);
    setSyncError('');

    if (isCloudMode && profile.id) {
      writeOfflineCache(profile.id, {
        profile,
        transactions: [],
        customCategories: emptyCategories,
      });

      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        const nextQueue = enqueueOfflineOperation(profile.id, {
          op: 'clear_all',
          entityId: profile.id,
          payload: null,
        });
        setPendingCount(nextQueue.length);
        setIsOnline(false);
        return { error: null };
      }

      const { error } = await clearAllCloudUserData(profile.id);
      if (error) {
        if (isLikelyNetworkError(error)) {
          const nextQueue = enqueueOfflineOperation(profile.id, {
            op: 'clear_all',
            entityId: profile.id,
            payload: null,
          });
          setPendingCount(nextQueue.length);
          setIsOnline(false);
          return { error: null };
        }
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

      {/* Compact Offline / Sync Status Pill (Hidden during normal online state) */}
      {isCloudMode &&
        (!isOnline || syncPillMode === 'syncing' || syncPillMode === 'synced') && (
          <div className="flex shrink-0 justify-center border-b border-slate-100 bg-white/95 px-3.5 py-1 dark:border-slate-800/80 dark:bg-slate-900/95">
            {!isOnline ? (
              <span
                role="status"
                className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 dark:border-amber-800/70 dark:bg-amber-950/60 dark:text-amber-300"
              >
                <WifiOff className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>
                  Offline • Saved locally
                  {pendingCount > 0 ? ` (${pendingCount})` : ''}
                </span>
              </span>
            ) : syncPillMode === 'syncing' ? (
              <span
                role="status"
                className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700 dark:border-sky-800/70 dark:bg-sky-950/60 dark:text-sky-300"
              >
                <Loader2
                  className="h-3 w-3 shrink-0 animate-spin"
                  aria-hidden="true"
                />
                <span>Syncing...</span>
              </span>
            ) : (
              <span
                role="status"
                className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#059669] dark:border-emerald-800/70 dark:bg-emerald-950/60 dark:text-emerald-400"
              >
                <Check className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>Synced</span>
              </span>
            )}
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
              slotBanks={profile.slotBanks}
              onEditTransaction={handleOpenEditModal}
              onOpenTransferModal={handleOpenTransferModal}
              onOpenBankEditor={() => setBankEditorSlot(effectiveCurrencySlot)}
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
            slotBanks={profile.slotBanks}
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
              onUpdateSlotBanks={handleUpdateSlotBanks}
              onClearAllData={handleClearAllData}
              onLogout={onLogout}
              onOpenCloudAuth={onOpenCloudAuth}
              onOpenPrivacyPolicy={onOpenPrivacyPolicy}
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
        slotBanks={profile.slotBanks}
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
        const transferBanks = getBanksForSlot(profile.slotBanks, transferSlot);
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
          ),
          transferBanks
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
            bankAccounts={transferBanks}
            pocketBalances={transferMetrics.pocketBalances}
            bankBalance={transferMetrics.bankBalance}
            walletBalance={transferMetrics.walletBalance}
            editingTransfer={editingTransfer}
            onSave={handleSaveTransaction}
            onDelete={handleDeleteTransaction}
          />
        );
      })()}

      {(() => {
        const activeEditSlot =
          bankEditorSlot === 'secondary' && profile.currencyMode !== 'single'
            ? 'secondary'
            : 'primary';
        const activeEditCurrency =
          activeEditSlot === 'secondary'
            ? profile.secondaryCurrency
            : profile.primaryCurrency;
        const hasSameCurrencies =
          profile.currencyMode !== 'single' &&
          profile.primaryCurrency === profile.secondaryCurrency;
        const activeEditLabel = hasSameCurrencies
          ? `${activeEditSlot === 'secondary' ? 'Secondary' : 'Primary'} (${activeEditCurrency})`
          : activeEditCurrency;

        const activeEditBanks = getBanksForSlot(
          profile.slotBanks,
          activeEditSlot
        );
        const activeEditUsage = getSlotBankUsage(
          transactions,
          activeEditSlot,
          profile.primaryCurrency,
          profile.secondaryCurrency,
          activeEditBanks
        );

        return (
          <BankAccountsModal
            isOpen={Boolean(bankEditorSlot)}
            onClose={() => setBankEditorSlot(null)}
            theme={theme}
            onToggleTheme={onToggleTheme}
            slotLabel={activeEditLabel}
            currencyCode={activeEditCurrency}
            bankAccounts={activeEditBanks}
            slotUsage={activeEditUsage}
            onSave={(nextBanks) =>
              handleUpdateSlotBanks(activeEditSlot, nextBanks)
            }
          />
        );
      })()}

      <CloudPromptModal
        isOpen={isCloudPromptOpen}
        onEnableCloud={() => {
          markCloudPromptDismissed();
          setIsCloudPromptOpen(false);
          onOpenCloudAuth?.('signup');
        }}
        onDismiss={() => {
          markCloudPromptDismissed();
          setIsCloudPromptOpen(false);
        }}
      />
    </div>
  );
}
