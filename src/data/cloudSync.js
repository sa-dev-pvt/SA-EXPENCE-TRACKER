import { supabase } from '../lib/supabase';
import { normalizeSlotBanks } from './bankAccounts';
import { createUuid } from './transactions';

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

function mapDbTransactionToApp(row, fallbackMeta = null) {
  const validType =
    row.type === 'income' || row.type === 'transfer' ? row.type : 'expense';
  const validPocket =
    row.pocket === 'wallet' || row.pocket === 'bank' || row.pocket === 'bank2'
      ? row.pocket
      : fallbackMeta?.pocket === 'wallet' ||
          fallbackMeta?.pocket === 'bank' ||
          fallbackMeta?.pocket === 'bank2'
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
      tx.pocket === 'wallet' || tx.pocket === 'bank2' ? tx.pocket : 'bank';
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
