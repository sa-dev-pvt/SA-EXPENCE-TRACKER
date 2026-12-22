import { supabase } from '../lib/supabase';
import {
  hasCustomBankSettings,
  hasCustomSlotBanks,
  normalizeSlotBanks,
} from './bankAccounts';
import { loadCustomCategories, saveCustomCategories } from './categories';
import {
  enqueueOfflineOperation,
  isLikelyNetworkError,
  readOfflineCache,
  writeOfflineCache,
} from './offlineStore';
import {
  createUuid,
  loadStoredTransactions,
  saveTransactions,
} from './transactions';

const FULL_SELECT_COLS =
  'id, user_id, type, amount, currency, category, title, note, date, payment_mode, pocket, slot';
const LEGACY_SELECT_COLS =
  'id, user_id, type, amount, currency, category, title, note, date, payment_mode';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function resolveDbUuid(id) {
  return typeof id === 'string' && UUID_REGEX.test(id) ? id : createUuid();
}

function isMissingColumnError(error) {
  if (!error) return false;
  const code = String(error.code || '');
  const msg = String(error.message || '').toLowerCase();
  return (
    code === '42703' ||
    code === 'PGRST204' ||
    msg.includes('pocket') ||
    msg.includes('slot') ||
    msg.includes('column')
  );
}

function isValidPocketId(val) {
  return val === 'wallet' || val === 'bank' || val === 'bank2' || val === 'bank3';
}

function mapDbTransactionToApp(row, fallbackMeta = null) {
  const validType =
    row.type === 'income' || row.type === 'transfer' ? row.type : 'expense';
  const validPocket = isValidPocketId(row.pocket)
    ? row.pocket
    : isValidPocketId(fallbackMeta?.pocket)
      ? fallbackMeta.pocket
      : row.payment_mode === 'Cash'
        ? 'wallet'
        : undefined;
  const validSlot =
    row.slot === 'primary' || row.slot === 'secondary'
      ? row.slot
      : fallbackMeta?.slot === 'primary' || fallbackMeta?.slot === 'secondary'
        ? fallbackMeta.slot
        : undefined;

  return {
    id: row.id,
    type: validType,
    amount: Number(row.amount) || 0,
    currency: row.currency || 'KWD',
    category: row.category || 'other',
    title: row.title || 'Transaction',
    note: row.note || '',
    date: row.date,
    paymentMode: row.payment_mode || 'Card',
    ...(validPocket ? { pocket: validPocket } : {}),
    ...(validSlot ? { slot: validSlot } : {}),
  };
}

function mapAppTransactionToDb(tx, userId, includeExtendedCols = true) {
  const base = {
    id: resolveDbUuid(tx.id),
    user_id: userId,
    type: tx.type,
    amount: tx.amount,
    currency: tx.currency,
    category: tx.category,
    title: tx.title,
    note: tx.note || '',
    date: tx.date,
    payment_mode: tx.paymentMode || 'Card',
  };

  if (includeExtendedCols) {
    base.pocket =
      tx.pocket === 'wallet' || tx.pocket === 'bank2' || tx.pocket === 'bank3'
        ? tx.pocket
        : 'bank';
    base.slot = tx.slot === 'secondary' ? 'secondary' : 'primary';
  }

  return base;
}

function getCategoryBadgeClass(type) {
  return type === 'expense'
    ? 'bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400'
    : 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400';
}

export async function fetchCloudTransactions(userId) {
  if (!supabase || !userId) return { data: null, error: null };

  try {
    const primaryRes = await supabase
      .from('transactions')
      .select(FULL_SELECT_COLS)
      .eq('user_id', userId)
      .order('date', { ascending: false });

    if (!primaryRes.error) {
      return {
        data: (primaryRes.data || []).map(mapDbTransactionToApp),
        error: null,
      };
    }

    if (isMissingColumnError(primaryRes.error)) {
      const fallbackRes = await supabase
        .from('transactions')
        .select(LEGACY_SELECT_COLS)
        .eq('user_id', userId)
        .order('date', { ascending: false });

      if (fallbackRes.error) return { data: null, error: fallbackRes.error };
      return {
        data: (fallbackRes.data || []).map(mapDbTransactionToApp),
        error: null,
      };
    }

    return { data: null, error: primaryRes.error };
  } catch (error) {
    return { data: null, error };
  }
}

export async function insertCloudTransaction(tx, userId) {
  if (!supabase || !userId) return { data: null, error: null };

  try {
    const payload = mapAppTransactionToDb(tx, userId, true);
    const primaryRes = await supabase
      .from('transactions')
      .insert(payload)
      .select(FULL_SELECT_COLS)
      .single();

    if (!primaryRes.error) {
      return {
        data: primaryRes.data
          ? mapDbTransactionToApp(primaryRes.data, tx)
          : null,
        error: null,
      };
    }

    if (isMissingColumnError(primaryRes.error)) {
      const legacyPayload = mapAppTransactionToDb(
        { ...tx, id: payload.id },
        userId,
        false
      );
      const retry = await supabase
        .from('transactions')
        .insert(legacyPayload)
        .select(LEGACY_SELECT_COLS)
        .single();
      return {
        data: retry.data ? mapDbTransactionToApp(retry.data, tx) : null,
        error: retry.error,
      };
    }

    return { data: null, error: primaryRes.error };
  } catch (error) {
    return { data: null, error };
  }
}

export async function updateCloudTransaction(tx, userId) {
  if (!supabase || !userId) return { data: null, error: null };

  try {
    const payload = mapAppTransactionToDb(tx, userId, true);
    const primaryRes = await supabase
      .from('transactions')
      .update(payload)
      .eq('id', payload.id)
      .eq('user_id', userId)
      .select(FULL_SELECT_COLS)
      .maybeSingle();

    if (!primaryRes.error) {
      return {
        data: primaryRes.data
          ? mapDbTransactionToApp(primaryRes.data, tx)
          : null,
        error: null,
      };
    }

    if (isMissingColumnError(primaryRes.error)) {
      const legacyPayload = mapAppTransactionToDb(
        { ...tx, id: payload.id },
        userId,
        false
      );
      const retry = await supabase
        .from('transactions')
        .update(legacyPayload)
        .eq('id', legacyPayload.id)
        .eq('user_id', userId)
        .select(LEGACY_SELECT_COLS)
        .maybeSingle();
      return {
        data: retry.data ? mapDbTransactionToApp(retry.data, tx) : null,
        error: retry.error,
      };
    }

    return { data: null, error: primaryRes.error };
  } catch (error) {
    return { data: null, error };
  }
}

export async function deleteCloudTransaction(txId, userId) {
  if (!supabase || !userId) return { error: null };
  try {
    const { error } = await supabase
      .from('transactions')
      .delete()
      .eq('id', txId)
      .eq('user_id', userId);
    return { error };
  } catch (error) {
    return { error };
  }
}

export async function clearAllCloudUserData(userId) {
  if (!supabase || !userId) return { error: null };
  try {
    const [txRes, catRes] = await Promise.all([
      supabase.from('transactions').delete().eq('user_id', userId),
      supabase.from('custom_categories').delete().eq('user_id', userId),
    ]);
    return { error: txRes.error || catRes.error || null };
  } catch (error) {
    return { error };
  }
}

export async function fetchCloudCustomCategories(userId) {
  if (!supabase || !userId) return { data: null, error: null };

  try {
    const { data, error } = await supabase
      .from('custom_categories')
      .select('id, user_id, type, name, icon')
      .eq('user_id', userId);

    if (error) return { data: null, error };

    const grouped = { expense: [], income: [] };
    for (const row of data || []) {
      const bucket = row.type === 'income' ? 'income' : 'expense';
      grouped[bucket].push({
        id: row.id,
        name: row.name,
        icon: row.icon || 'Tag',
        badgeClass: getCategoryBadgeClass(bucket),
      });
    }

    return { data: grouped, error: null };
  } catch (error) {
    return { data: null, error };
  }
}

export async function insertCloudCustomCategory(category, type, userId) {
  if (!supabase || !userId) return { data: null, error: null };
  try {
    const dbId = resolveDbUuid(category.id);
    const { data, error } = await supabase
      .from('custom_categories')
      .insert({
        id: dbId,
        user_id: userId,
        type,
        name: category.name,
        icon: category.icon,
      })
      .select('id, type, name, icon')
      .single();

    if (error) return { data: null, error };
    const bucket = data?.type === 'income' ? 'income' : 'expense';
    return {
      data: data
        ? {
            id: data.id,
            name: data.name,
            icon: data.icon || 'Tag',
            badgeClass: getCategoryBadgeClass(bucket),
          }
        : null,
      error: null,
    };
  } catch (error) {
    return { data: null, error };
  }
}

export async function syncCloudUserProfile(profile) {
  if (!supabase || !profile) return { error: null };
  try {
    const { error } = await supabase.auth.updateUser({
      data: {
        full_name: profile.name,
        primary_currency: profile.primaryCurrency,
        secondary_currency: profile.secondaryCurrency,
        currency_mode: profile.currencyMode === 'single' ? 'single' : 'dual',
        slot_banks: normalizeSlotBanks(profile.slotBanks, profile.inrBanks, {
          primaryCurrency: profile.primaryCurrency,
          secondaryCurrency: profile.secondaryCurrency,
        }),
      },
    });
    return { error };
  } catch (error) {
    return { error };
  }
}

export const GUEST_CUSTOMIZED_STORAGE_KEY = 'sa_expence_guest_customized';

function getTxFingerprint(tx) {
  const pocket =
    tx?.pocket === 'wallet' || tx?.pocket === 'bank2' || tx?.pocket === 'bank3'
      ? tx.pocket
      : tx?.paymentMode === 'Cash'
        ? 'wallet'
        : 'bank';
  return [
    tx?.type || 'expense',
    Number(tx?.amount) || 0,
    tx?.currency || '',
    tx?.date || '',
    tx?.category || '',
    String(tx?.title || '')
      .trim()
      .toLowerCase(),
    String(tx?.note || '')
      .trim()
      .toLowerCase(),
    pocket,
  ].join('|');
}

export function mapSupabaseUserToProfile(supabaseUser) {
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

export async function migrateGuestDataToCloud(
  supabaseUser,
  { guestProfile = null, preferGuestSettings = false } = {}
) {
  const baseCloudProfile = mapSupabaseUserToProfile(supabaseUser);
  const userId = supabaseUser?.id;
  if (!userId) {
    return { profile: baseCloudProfile, migratedCount: 0 };
  }

  let guestCustomized = false;
  try {
    guestCustomized =
      localStorage.getItem(GUEST_CUSTOMIZED_STORAGE_KEY) === 'true';
  } catch {
    guestCustomized = false;
  }

  const meta = supabaseUser.user_metadata || {};
  const cloudHasCurrencyMeta = Boolean(
    meta.primary_currency || meta.currency_mode
  );
  const cloudSlotBanks = baseCloudProfile.slotBanks;
  const guestSlotBanks = guestProfile?.slotBanks
    ? normalizeSlotBanks(guestProfile.slotBanks, null, {
        primaryCurrency: guestProfile.primaryCurrency || 'KWD',
        secondaryCurrency: guestProfile.secondaryCurrency || 'INR',
      })
    : null;

  let mergedProfile = { ...baseCloudProfile };
  let shouldSyncProfile = false;

  if (guestProfile) {
    if (
      guestCustomized &&
      (preferGuestSettings || !cloudHasCurrencyMeta) &&
      (guestProfile.primaryCurrency || guestProfile.currencyMode)
    ) {
      mergedProfile = {
        ...mergedProfile,
        primaryCurrency:
          guestProfile.primaryCurrency || mergedProfile.primaryCurrency,
        secondaryCurrency:
          guestProfile.secondaryCurrency || mergedProfile.secondaryCurrency,
        currencyMode:
          guestProfile.currencyMode === 'single' ? 'single' : 'dual',
      };
      shouldSyncProfile = true;
    }

    if (guestSlotBanks && hasCustomSlotBanks(guestSlotBanks)) {
      const nextSlotBanks = { ...cloudSlotBanks };
      let banksChanged = false;

      for (const slotKey of ['primary', 'secondary']) {
        const cloudHasSlot = hasCustomBankSettings(cloudSlotBanks[slotKey]);
        const guestHasSlot = hasCustomBankSettings(guestSlotBanks[slotKey]);
        if (guestHasSlot && (preferGuestSettings || !cloudHasSlot)) {
          nextSlotBanks[slotKey] = guestSlotBanks[slotKey];
          banksChanged = true;
        }
      }

      if (banksChanged) {
        mergedProfile = { ...mergedProfile, slotBanks: nextSlotBanks };
        shouldSyncProfile = true;
      }
    }
  }

  const guestTransactions = loadStoredTransactions();
  const guestCategories = loadCustomCategories();
  const hasGuestCategories =
    guestCategories.expense.length > 0 || guestCategories.income.length > 0;

  // Nothing local to migrate beyond profile metadata
  if (guestTransactions.length === 0 && !hasGuestCategories) {
    if (shouldSyncProfile) {
      const { error } = await syncCloudUserProfile(mergedProfile);
      if (error && isLikelyNetworkError(error)) {
        enqueueOfflineOperation(userId, {
          op: 'profile_update',
          entityId: userId,
          payload: mergedProfile,
        });
      }
    }
    try {
      localStorage.removeItem(GUEST_CUSTOMIZED_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    return { profile: mergedProfile, migratedCount: 0 };
  }

  const offlineCache = readOfflineCache(userId);
  const [txRes, catRes] = await Promise.all([
    fetchCloudTransactions(userId),
    fetchCloudCustomCategories(userId),
  ]);

  const existingCloudTxs = txRes.data || offlineCache?.transactions || [];
  const existingCloudCats = catRes.data ||
    offlineCache?.customCategories || { expense: [], income: [] };

  // 1. Migrate custom categories without duplicates
  const categoryIdMap = new Map();
  const mergedCategories = {
    expense: [...(existingCloudCats.expense || [])],
    income: [...(existingCloudCats.income || [])],
  };

  for (const type of ['expense', 'income']) {
    const existingList = mergedCategories[type];
    const existingById = new Map(existingList.map((c) => [c.id, c]));
    const existingByName = new Map(
      existingList.map((c) => [String(c.name || '').trim().toLowerCase(), c])
    );

    for (const guestCat of guestCategories[type] || []) {
      const nameKey = String(guestCat.name || '')
        .trim()
        .toLowerCase();
      if (existingById.has(guestCat.id)) {
        categoryIdMap.set(guestCat.id, guestCat.id);
        continue;
      }
      if (nameKey && existingByName.has(nameKey)) {
        categoryIdMap.set(guestCat.id, existingByName.get(nameKey).id);
        continue;
      }

      const candidateCat = {
        ...guestCat,
        id: resolveDbUuid(guestCat.id),
      };
      const insertRes = await insertCloudCustomCategory(
        candidateCat,
        type,
        userId
      );

      if (insertRes.error) {
        enqueueOfflineOperation(userId, {
          op: 'create_category',
          entityId: candidateCat.id,
          payload: { ...candidateCat, categoryType: type },
        });
        mergedCategories[type].push(candidateCat);
        categoryIdMap.set(guestCat.id, candidateCat.id);
      } else {
        const confirmed = insertRes.data || candidateCat;
        mergedCategories[type].push(confirmed);
        categoryIdMap.set(guestCat.id, confirmed.id);
      }
    }
  }

  // 2. Deduplicate and migrate guest transactions
  const existingIds = new Set(existingCloudTxs.map((tx) => tx.id));
  const fingerprintCounts = new Map();
  for (const tx of existingCloudTxs) {
    const fp = getTxFingerprint(tx);
    fingerprintCounts.set(fp, (fingerprintCounts.get(fp) || 0) + 1);
  }

  const migratedTxs = [];
  let migratedCount = 0;

  for (const rawTx of guestTransactions) {
    const mappedCategory = categoryIdMap.get(rawTx.category) || rawTx.category;
    const candidateTx = {
      ...rawTx,
      id: resolveDbUuid(rawTx.id),
      category: mappedCategory,
    };

    if (existingIds.has(rawTx.id) || existingIds.has(candidateTx.id)) {
      continue;
    }

    const fp = getTxFingerprint(candidateTx);
    const matchingCloudCount = fingerprintCounts.get(fp) || 0;
    if (matchingCloudCount > 0) {
      fingerprintCounts.set(fp, matchingCloudCount - 1);
      continue;
    }

    const insertRes = await insertCloudTransaction(candidateTx, userId);
    if (insertRes.error) {
      const queuedTx = { ...candidateTx, syncStatus: 'pending' };
      enqueueOfflineOperation(userId, {
        op: 'create',
        entityId: queuedTx.id,
        payload: queuedTx,
      });
      migratedTxs.push(queuedTx);
    } else {
      const confirmed = insertRes.data
        ? {
            ...insertRes.data,
            pocket: insertRes.data.pocket || candidateTx.pocket,
            slot: insertRes.data.slot || candidateTx.slot,
          }
        : candidateTx;
      migratedTxs.push(confirmed);
    }
    migratedCount += 1;
  }

  if (shouldSyncProfile) {
    const { error } = await syncCloudUserProfile(mergedProfile);
    if (error && isLikelyNetworkError(error)) {
      enqueueOfflineOperation(userId, {
        op: 'profile_update',
        entityId: userId,
        payload: mergedProfile,
      });
    }
  }

  const combinedTxs = [...migratedTxs, ...existingCloudTxs].sort((a, b) =>
    b.date.localeCompare(a.date)
  );
  saveTransactions(combinedTxs);
  saveCustomCategories(mergedCategories);
  writeOfflineCache(userId, {
    profile: mergedProfile,
    transactions: combinedTxs,
    customCategories: mergedCategories,
  });

  try {
    localStorage.removeItem(GUEST_CUSTOMIZED_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }

  return {
    profile: mergedProfile,
    migratedCount,
  };
}
