import { supabase } from '../lib/supabase';

const FULL_SELECT_COLS =
  'id, user_id, type, amount, currency, category, title, note, date, payment_mode, pocket, slot';
const LEGACY_SELECT_COLS =
  'id, user_id, type, amount, currency, category, title, note, date, payment_mode';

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

function mapDbTransactionToApp(row) {
  const validType =
    row.type === 'income' || row.type === 'transfer' ? row.type : 'expense';
  const validPocket =
    row.pocket === 'wallet' || row.pocket === 'bank' ? row.pocket : 'bank';
  const validSlot =
    row.slot === 'primary' || row.slot === 'secondary' ? row.slot : 'primary';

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
    pocket: validPocket,
    slot: validSlot,
  };
}

function mapAppTransactionToDb(tx, userId, includeExtendedCols = true) {
  const base = {
    id: tx.id,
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
    base.pocket = tx.pocket === 'wallet' ? 'wallet' : 'bank';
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
}

export async function insertCloudTransaction(tx, userId) {
  if (!supabase || !userId) return { error: null };
  const payload = mapAppTransactionToDb(tx, userId, true);
  const { error } = await supabase.from('transactions').insert(payload);

  if (error && isMissingColumnError(error)) {
    const legacyPayload = mapAppTransactionToDb(tx, userId, false);
    const retry = await supabase.from('transactions').insert(legacyPayload);
    return { error: retry.error };
  }

  return { error };
}

export async function updateCloudTransaction(tx, userId) {
  if (!supabase || !userId) return { error: null };
  const payload = mapAppTransactionToDb(tx, userId, true);
  const { error } = await supabase
    .from('transactions')
    .update(payload)
    .eq('id', tx.id)
    .eq('user_id', userId);

  if (error && isMissingColumnError(error)) {
    const legacyPayload = mapAppTransactionToDb(tx, userId, false);
    const retry = await supabase
      .from('transactions')
      .update(legacyPayload)
      .eq('id', tx.id)
      .eq('user_id', userId);
    return { error: retry.error };
  }

  return { error };
}

export async function deleteCloudTransaction(txId, userId) {
  if (!supabase || !userId) return { error: null };
  const { error } = await supabase
    .from('transactions')
    .delete()
    .eq('id', txId)
    .eq('user_id', userId);
  return { error };
}

export async function clearAllCloudUserData(userId) {
  if (!supabase || !userId) return { error: null };
  const [txRes, catRes] = await Promise.all([
    supabase.from('transactions').delete().eq('user_id', userId),
    supabase.from('custom_categories').delete().eq('user_id', userId),
  ]);
  return { error: txRes.error || catRes.error || null };
}

export async function fetchCloudCustomCategories(userId) {
  if (!supabase || !userId) return { data: null, error: null };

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
}

export async function insertCloudCustomCategory(category, type, userId) {
  if (!supabase || !userId) return { error: null };
  const { error } = await supabase.from('custom_categories').insert({
    id: category.id,
    user_id: userId,
    type,
    name: category.name,
    icon: category.icon,
  });
  return { error };
}
