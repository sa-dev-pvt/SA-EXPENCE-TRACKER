import { supabase } from '../lib/supabase';

function mapDbTransactionToApp(row) {
  return {
    id: row.id,
    type: row.type === 'income' ? 'income' : 'expense',
    amount: Number(row.amount) || 0,
    currency: row.currency || 'KWD',
    category: row.category || 'other',
    title: row.title || 'Transaction',
    note: row.note || '',
    date: row.date,
    paymentMode: row.payment_mode || 'Card',
  };
}

function mapAppTransactionToDb(tx, userId) {
  return {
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
}

function getCategoryBadgeClass(type) {
  return type === 'expense'
    ? 'bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400'
    : 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400';
}

export async function fetchCloudTransactions(userId) {
  if (!supabase || !userId) return { data: null, error: null };

  const { data, error } = await supabase
    .from('transactions')
    .select(
      'id, user_id, type, amount, currency, category, title, note, date, payment_mode'
    )
    .eq('user_id', userId)
    .order('date', { ascending: false });

  if (error) return { data: null, error };
  return {
    data: (data || []).map(mapDbTransactionToApp),
    error: null,
  };
}

export async function insertCloudTransaction(tx, userId) {
  if (!supabase || !userId) return { error: null };
  const payload = mapAppTransactionToDb(tx, userId);
  const { error } = await supabase.from('transactions').insert(payload);
  return { error };
}

export async function updateCloudTransaction(tx, userId) {
  if (!supabase || !userId) return { error: null };
  const payload = mapAppTransactionToDb(tx, userId);
  const { error } = await supabase
    .from('transactions')
    .update(payload)
    .eq('id', tx.id)
    .eq('user_id', userId);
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

export async function replaceCloudTransactionsWithSamples(sampleList, userId) {
  if (!supabase || !userId) return { error: null };
  const { error: delError } = await supabase
    .from('transactions')
    .delete()
    .eq('user_id', userId);
  if (delError) return { error: delError };

  if (sampleList.length === 0) return { error: null };
  const rows = sampleList.map((tx) => mapAppTransactionToDb(tx, userId));
  const { error: insError } = await supabase.from('transactions').insert(rows);
  return { error: insError };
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
