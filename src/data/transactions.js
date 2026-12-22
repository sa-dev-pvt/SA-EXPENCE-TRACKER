import { getCurrencyDecimals } from './currencies';

import {
  normalizeBankAccounts,
  parseTransferPockets,
  resolveEffectivePocket,
} from './bankAccounts';

export const TRANSACTIONS_STORAGE_KEY = 'sa_expence_transactions';

export function createUuid() {
  if (
    typeof crypto !== 'undefined' &&
    typeof crypto.randomUUID === 'function'
  ) {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

const SCALE_BY_CURRENCY = {
  KWD: 1,
  BHD: 1.2,
  OMR: 1.25,
  JOD: 2.3,
  GBP: 2.6,
  EUR: 3.1,
  USD: 3.25,
  CHF: 2.9,
  CAD: 4.5,
  AUD: 5,
  SGD: 4.4,
  AED: 12,
  SAR: 12.2,
  QAR: 11.8,
  INR: 275,
  PKR: 900,
  BDT: 390,
  PHP: 190,
  JPY: 500,
  KRW: 4500,
};

function scaleAmount(baseKwdAmount, currencyCode) {
  const decimals = getCurrencyDecimals(currencyCode);
  const factor = SCALE_BY_CURRENCY[currencyCode] ?? 3.25;
  const raw = baseKwdAmount * factor;
  if (decimals === 0) return Math.round(raw);
  return Number(raw.toFixed(decimals));
}

export function createSampleTransactions(
  primaryCurrency = 'KWD',
  secondaryCurrency = 'INR'
) {
  const primaryList =
    primaryCurrency === 'KWD'
      ? [
          {
            id: 'tx-pri-1',
            type: 'income',
            category: 'salary',
            title: 'Monthly Salary',
            note: 'Tech Solutions Co.',
            paymentMode: 'Bank',
            amount: 1450.0,
            currency: 'KWD',
            date: '2026-12-01',
          },
          {
            id: 'tx-pri-2',
            type: 'expense',
            category: 'groceries',
            title: 'Food & Groceries',
            note: 'Sultan Center Market',
            paymentMode: 'Card',
            amount: 42.75,
            currency: 'KWD',
            date: '2026-12-02',
          },
          {
            id: 'tx-pri-3',
            type: 'expense',
            category: 'transport',
            title: 'Travel & Fuel',
            note: 'Alfa Fuel Station',
            paymentMode: 'Cash',
            amount: 18.25,
            currency: 'KWD',
            date: '2026-12-03',
          },
          {
            id: 'tx-pri-4',
            type: 'income',
            category: 'freelance',
            title: 'UI Consulting',
            note: 'Client Milestone',
            paymentMode: 'Bank',
            amount: 185.5,
            currency: 'KWD',
            date: '2026-12-04',
          },
          {
            id: 'tx-pri-5',
            type: 'expense',
            category: 'bills',
            title: 'Mobile & Fiber',
            note: 'Zain Postpaid Plan',
            paymentMode: 'Card',
            amount: 24.5,
            currency: 'KWD',
            date: '2026-12-05',
          },
          {
            id: 'tx-pri-6',
            type: 'expense',
            category: 'dining',
            title: 'Coffee & Dining',
            note: 'Arabica Roastery',
            paymentMode: 'Card',
            amount: 12.0,
            currency: 'KWD',
            date: '2026-12-05',
          },
        ]
      : [
          {
            id: 'tx-pri-1',
            type: 'income',
            category: 'salary',
            title: 'Monthly Salary',
            note: 'Tech Solutions Co.',
            paymentMode: 'Bank',
            amount: scaleAmount(1450, primaryCurrency),
            currency: primaryCurrency,
            date: '2026-12-01',
          },
          {
            id: 'tx-pri-2',
            type: 'expense',
            category: 'groceries',
            title: 'Food & Groceries',
            note: 'Fresh Market',
            paymentMode: 'Card',
            amount: scaleAmount(42.75, primaryCurrency),
            currency: primaryCurrency,
            date: '2026-12-02',
          },
          {
            id: 'tx-pri-3',
            type: 'expense',
            category: 'transport',
            title: 'Travel & Fuel',
            note: 'City Fuel Station',
            paymentMode: 'Cash',
            amount: scaleAmount(18.25, primaryCurrency),
            currency: primaryCurrency,
            date: '2026-12-03',
          },
          {
            id: 'tx-pri-4',
            type: 'income',
            category: 'freelance',
            title: 'UI Consulting',
            note: 'Client Milestone',
            paymentMode: 'Bank',
            amount: scaleAmount(185.5, primaryCurrency),
            currency: primaryCurrency,
            date: '2026-12-04',
          },
          {
            id: 'tx-pri-5',
            type: 'expense',
            category: 'bills',
            title: 'Mobile & Fiber',
            note: 'Monthly Broadband',
            paymentMode: 'Card',
            amount: scaleAmount(24.5, primaryCurrency),
            currency: primaryCurrency,
            date: '2026-12-05',
          },
        ];

  const secondaryList =
    secondaryCurrency === 'INR'
      ? [
          {
            id: 'tx-sec-1',
            type: 'income',
            category: 'freelance',
            title: 'Freelance Income',
            note: 'Design Retainer',
            paymentMode: 'Bank',
            amount: 65000.0,
            currency: 'INR',
            date: '2026-12-01',
          },
          {
            id: 'tx-sec-2',
            type: 'expense',
            category: 'transfer',
            title: 'Family Transfer',
            note: 'Home Support',
            paymentMode: 'UPI',
            amount: 20000.0,
            currency: 'INR',
            date: '2026-12-02',
          },
          {
            id: 'tx-sec-3',
            type: 'expense',
            category: 'shopping',
            title: 'Online Shopping',
            note: 'Amazon India',
            paymentMode: 'Card',
            amount: 4850.0,
            currency: 'INR',
            date: '2026-12-04',
          },
          {
            id: 'tx-sec-4',
            type: 'income',
            category: 'salary',
            title: 'Dividend Payout',
            note: 'Index Mutual Fund',
            paymentMode: 'Bank',
            amount: 8500.0,
            currency: 'INR',
            date: '2026-12-04',
          },
          {
            id: 'tx-sec-5',
            type: 'expense',
            category: 'bills',
            title: 'Home Electricity',
            note: 'BESCOM Bill Pay',
            paymentMode: 'UPI',
            amount: 3450.0,
            currency: 'INR',
            date: '2026-12-05',
          },
        ]
      : [
          {
            id: 'tx-sec-1',
            type: 'income',
            category: 'freelance',
            title: 'Freelance Income',
            note: 'Design Retainer',
            paymentMode: 'Bank',
            amount: scaleAmount(235, secondaryCurrency),
            currency: secondaryCurrency,
            date: '2026-12-01',
          },
          {
            id: 'tx-sec-2',
            type: 'expense',
            category: 'transfer',
            title: 'Family Transfer',
            note: 'Home Support',
            paymentMode: 'UPI',
            amount: scaleAmount(72, secondaryCurrency),
            currency: secondaryCurrency,
            date: '2026-12-02',
          },
          {
            id: 'tx-sec-3',
            type: 'expense',
            category: 'shopping',
            title: 'Online Shopping',
            note: 'Marketplace Order',
            paymentMode: 'Card',
            amount: scaleAmount(18, secondaryCurrency),
            currency: secondaryCurrency,
            date: '2026-12-04',
          },
          {
            id: 'tx-sec-4',
            type: 'expense',
            category: 'bills',
            title: 'Home Electricity',
            note: 'Utility Auto-Pay',
            paymentMode: 'Bank',
            amount: scaleAmount(12, secondaryCurrency),
            currency: secondaryCurrency,
            date: '2026-12-05',
          },
        ];

  return [...primaryList, ...secondaryList]
    .map((tx, idx) => ({
      ...tx,
      id: createUuid(),
      pocket: tx.paymentMode === 'Cash' ? 'wallet' : 'bank',
      slot: idx < primaryList.length ? 'primary' : 'secondary',
    }))
    .sort((a, b) => b.date.localeCompare(a.date));
}

export function resolveTransactionSlot(
  tx,
  primaryCurrency,
  secondaryCurrency
) {
  if (secondaryCurrency && primaryCurrency !== secondaryCurrency) {
    if (tx?.currency === secondaryCurrency) {
      return 'secondary';
    }
    if (tx?.currency === primaryCurrency) {
      return 'primary';
    }
  }
  if (tx?.slot === 'primary' || tx?.slot === 'secondary') {
    return tx.slot;
  }
  return 'primary';
}

const DEFAULT_TRANSFER_TITLES = new Set([
  'ATM Withdrawal / Cash',
  'Cash Deposit to Bank',
  'Pocket Transfer',
  'Bank -> Wallet',
  'Wallet -> Bank',
  'Transfer',
]);

export function resolveTransactionNote(tx, categoryName = '') {
  if (!tx) return '';
  const title = typeof tx.title === 'string' ? tx.title.trim() : '';
  const note = typeof tx.note === 'string' ? tx.note.trim() : '';

  if (tx.type === 'transfer') {
    return title && !DEFAULT_TRANSFER_TITLES.has(title) ? title : '';
  }

  const cat = typeof categoryName === 'string' ? categoryName.trim() : '';
  if (!title || title === cat || title === 'Transaction') {
    return note && note !== cat ? note : '';
  }
  if (!note || note === cat) {
    return title !== cat ? title : '';
  }
  return `${title} - ${note}`;
}

export function resolveTransactionPocket(tx, bankAccounts = null) {
  if (tx?.pocket === 'wallet') {
    return 'wallet';
  }
  if (tx?.pocket === 'bank2') {
    if (!bankAccounts) return 'bank2';
    return normalizeBankAccounts(bankAccounts).bank2 ? 'bank2' : 'bank';
  }
  if (tx?.pocket === 'bank3') {
    if (!bankAccounts) return 'bank3';
    return normalizeBankAccounts(bankAccounts).bank3 ? 'bank3' : 'bank';
  }
  if (tx?.pocket === 'bank') {
    return 'bank';
  }
  if (tx?.paymentMode === 'Cash') {
    return 'wallet';
  }
  return 'bank';
}

export function computePocketMetrics(items, bankAccounts = null) {
  const banks = normalizeBankAccounts(bankAccounts);
  const useBank2 = Boolean(banks.bank2);
  const useBank3 = Boolean(banks.bank3);

  let totalIncome = 0;
  let totalExpense = 0;
  let bankIncome = 0;
  let bankExpense = 0;
  let bank2Income = 0;
  let bank2Expense = 0;
  let bank3Income = 0;
  let bank3Expense = 0;
  let walletIncome = 0;
  let walletExpense = 0;
  let bankBalance = 0;
  let bank2Balance = 0;
  let bank3Balance = 0;
  let walletBalance = 0;

  for (const tx of items) {
    const rawPocket = resolveTransactionPocket(tx, banks);
    const pocket =
      rawPocket === 'bank2' && useBank2
        ? 'bank2'
        : rawPocket === 'bank3' && useBank3
          ? 'bank3'
          : rawPocket === 'wallet'
            ? 'wallet'
            : 'bank';
    const amount = Number(tx.amount) || 0;

    if (tx.type === 'income') {
      totalIncome += amount;
      if (pocket === 'wallet') {
        walletIncome += amount;
        walletBalance += amount;
      } else if (pocket === 'bank2') {
        bank2Income += amount;
        bank2Balance += amount;
      } else if (pocket === 'bank3') {
        bank3Income += amount;
        bank3Balance += amount;
      } else {
        bankIncome += amount;
        bankBalance += amount;
      }
    } else if (tx.type === 'expense') {
      totalExpense += amount;
      if (pocket === 'wallet') {
        walletExpense += amount;
        walletBalance -= amount;
      } else if (pocket === 'bank2') {
        bank2Expense += amount;
        bank2Balance -= amount;
      } else if (pocket === 'bank3') {
        bank3Expense += amount;
        bank3Balance -= amount;
      } else {
        bankExpense += amount;
        bankBalance -= amount;
      }
    } else if (tx.type === 'transfer') {
      const { fromPocket, toPocket } = parseTransferPockets(tx, banks);
      const fromId = resolveEffectivePocket(fromPocket, banks);
      const toId = resolveEffectivePocket(toPocket, banks);

      if (fromId === 'wallet') walletBalance -= amount;
      else if (fromId === 'bank2' && useBank2) bank2Balance -= amount;
      else if (fromId === 'bank3' && useBank3) bank3Balance -= amount;
      else bankBalance -= amount;

      if (toId === 'wallet') walletBalance += amount;
      else if (toId === 'bank2' && useBank2) bank2Balance += amount;
      else if (toId === 'bank3' && useBank3) bank3Balance += amount;
      else bankBalance += amount;
    }
  }

  return {
    totalIncome,
    totalExpense,
    bankIncome,
    bankExpense,
    bank2Income,
    bank2Expense,
    bank3Income,
    bank3Expense,
    walletIncome,
    walletExpense,
    bankBalance,
    bank2Balance,
    bank3Balance,
    walletBalance,
    pocketBalances: {
      bank: bankBalance,
      bank2: bank2Balance,
      bank3: bank3Balance,
      wallet: walletBalance,
    },
    totalBalance: bankBalance + bank2Balance + bank3Balance + walletBalance,
  };
}

export function getSlotBankUsage(
  transactions,
  slotKey,
  primaryCurrency,
  secondaryCurrency,
  bankAccounts
) {
  const banks = normalizeBankAccounts(bankAccounts);
  const slotTxs = (transactions || []).filter(
    (tx) =>
      resolveTransactionSlot(tx, primaryCurrency, secondaryCurrency) === slotKey
  );
  const metrics = computePocketMetrics(slotTxs, banks);
  const counts = { bank2: 0, bank3: 0 };

  for (const tx of slotTxs) {
    if (tx.type === 'transfer') {
      const { fromPocket, toPocket } = parseTransferPockets(tx, banks);
      if (fromPocket === 'bank2' || toPocket === 'bank2') counts.bank2 += 1;
      if (fromPocket === 'bank3' || toPocket === 'bank3') counts.bank3 += 1;
    } else {
      const pocket = resolveTransactionPocket(tx, banks);
      if (pocket === 'bank2') counts.bank2 += 1;
      else if (pocket === 'bank3') counts.bank3 += 1;
    }
  }

  return {
    bank2: { count: counts.bank2, balance: metrics.bank2Balance },
    bank3: { count: counts.bank3, balance: metrics.bank3Balance },
  };
}

function sanitizeTransaction(tx, index) {
  if (!tx || typeof tx !== 'object') return null;
  const amount = Number(tx.amount);
  const dateStr =
    typeof tx.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(tx.date)
      ? tx.date
      : '2026-12-05';
  if (!Number.isFinite(amount)) return null;

  const validType =
    tx.type === 'income' || tx.type === 'transfer' ? tx.type : 'expense';
  const validPocket =
    tx.pocket === 'wallet' ||
    tx.pocket === 'bank' ||
    tx.pocket === 'bank2' ||
    tx.pocket === 'bank3'
      ? tx.pocket
      : tx.paymentMode === 'Cash'
        ? 'wallet'
        : 'bank';

  return {
    id: typeof tx.id === 'string' && tx.id ? tx.id : `tx-restored-${index}`,
    type: validType,
    category: typeof tx.category === 'string' && tx.category ? tx.category : 'other',
    title: typeof tx.title === 'string' && tx.title ? tx.title : 'Transaction',
    note: typeof tx.note === 'string' ? tx.note : '',
    paymentMode:
      typeof tx.paymentMode === 'string' && tx.paymentMode
        ? tx.paymentMode
        : 'Card',
    pocket: validPocket,
    slot:
      tx.slot === 'primary' || tx.slot === 'secondary' ? tx.slot : undefined,
    amount: Math.abs(amount),
    currency:
      typeof tx.currency === 'string' && tx.currency ? tx.currency : 'KWD',
    date: dateStr,
    ...(tx.syncStatus === 'pending' ? { syncStatus: 'pending' } : {}),
  };
}

export function sanitizeTransactionList(list) {
  if (!Array.isArray(list)) return [];
  return list.map((tx, idx) => sanitizeTransaction(tx, idx)).filter(Boolean);
}

export function loadStoredTransactions() {
  try {
    const raw = localStorage.getItem(TRANSACTIONS_STORAGE_KEY);
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed
          .map((tx, idx) => sanitizeTransaction(tx, idx))
          .filter(Boolean);
      }
    }
  } catch {
    // Ignore storage errors
  }
  return [];
}

export function loadOrSeedTransactions(primaryCurrency, secondaryCurrency) {
  try {
    const raw = localStorage.getItem(TRANSACTIONS_STORAGE_KEY);
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed
          .map((tx, idx) => sanitizeTransaction(tx, idx))
          .filter(Boolean);
      }
    }
  } catch {
    // Fall through to seed
  }

  const seeded = createSampleTransactions(primaryCurrency, secondaryCurrency);
  saveTransactions(seeded);
  return seeded;
}

export function saveTransactions(transactions) {
  try {
    localStorage.setItem(
      TRANSACTIONS_STORAGE_KEY,
      JSON.stringify(transactions)
    );
  } catch {
    // Ignore storage errors
  }
}

export function resetSampleTransactions(primaryCurrency, secondaryCurrency) {
  const seeded = createSampleTransactions(primaryCurrency, secondaryCurrency);
  saveTransactions(seeded);
  return seeded;
}
