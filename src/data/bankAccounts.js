export const DEFAULT_BANK_ACCOUNTS = {
  bank1: {
    name: 'Bank',
    details: '',
  },
  bank2: null,
  bank3: null,
};

export const DEFAULT_SLOT_BANKS = {
  primary: DEFAULT_BANK_ACCOUNTS,
  secondary: DEFAULT_BANK_ACCOUNTS,
};

function normalizeOptionalBank(rawBank, fallbackName) {
  if (!rawBank || typeof rawBank !== 'object' || Array.isArray(rawBank)) {
    return null;
  }
  const name =
    typeof rawBank.name === 'string' && rawBank.name.trim()
      ? rawBank.name.trim()
      : fallbackName;
  const details =
    typeof rawBank.details === 'string' ? rawBank.details.trim() : '';
  return { name, details };
}

export function normalizeBankAccounts(raw) {
  const b1 = raw?.bank1;
  const bank1Name =
    typeof b1?.name === 'string' && b1.name.trim() ? b1.name.trim() : 'Bank';
  const bank1Details =
    typeof b1?.details === 'string' ? b1.details.trim() : '';

  return {
    bank1: {
      name: bank1Name,
      details: bank1Details,
    },
    bank2: normalizeOptionalBank(raw?.bank2, 'Bank 2'),
    bank3: normalizeOptionalBank(raw?.bank3, 'Bank 3'),
  };
}

export function hasCustomBankSettings(banks) {
  if (!banks) return false;
  return Boolean(
    banks.bank2 ||
      banks.bank3 ||
      (banks.bank1?.name && banks.bank1.name !== 'Bank') ||
      banks.bank1?.details
  );
}

export function hasCustomSlotBanks(slotBanks) {
  if (!slotBanks || typeof slotBanks !== 'object') return false;
  return (
    hasCustomBankSettings(slotBanks.primary) ||
    hasCustomBankSettings(slotBanks.secondary)
  );
}

export function normalizeSlotBanks(
  rawSlotBanks,
  legacyInrBanks = null,
  { primaryCurrency = 'KWD', secondaryCurrency = 'INR' } = {}
) {
  const primary = normalizeBankAccounts(rawSlotBanks?.primary);
  const secondary = normalizeBankAccounts(rawSlotBanks?.secondary);

  // Preserve previously configured INR banks when migrating from legacy inrBanks
  if (!rawSlotBanks && legacyInrBanks) {
    const normalizedLegacy = normalizeBankAccounts(legacyInrBanks);
    if (hasCustomBankSettings(normalizedLegacy)) {
      if (String(primaryCurrency).toUpperCase() === 'INR') {
        return { primary: normalizedLegacy, secondary };
      }
      if (String(secondaryCurrency).toUpperCase() === 'INR') {
        return { primary, secondary: normalizedLegacy };
      }
    }
  }

  return {
    primary,
    secondary,
  };
}

export function getBanksForSlot(slotBanksOrUser, slot = 'primary') {
  const map =
    slotBanksOrUser &&
    typeof slotBanksOrUser === 'object' &&
    ('primary' in slotBanksOrUser || 'secondary' in slotBanksOrUser)
      ? slotBanksOrUser
      : slotBanksOrUser?.slotBanks;

  const slotKey = slot === 'secondary' ? 'secondary' : 'primary';
  if (map && map[slotKey]) {
    return normalizeBankAccounts(map[slotKey]);
  }
  return normalizeBankAccounts(null);
}

export function getPocketOptionsForBanks(bankAccounts) {
  const banks = normalizeBankAccounts(bankAccounts);
  const options = [
    {
      id: 'bank',
      label: banks.bank1.name,
      details: banks.bank1.details,
      kind: 'bank',
    },
  ];

  if (banks.bank2) {
    options.push({
      id: 'bank2',
      label: banks.bank2.name,
      details: banks.bank2.details,
      kind: 'bank',
    });
  }

  if (banks.bank3) {
    options.push({
      id: 'bank3',
      label: banks.bank3.name,
      details: banks.bank3.details,
      kind: 'bank',
    });
  }

  options.push({
    id: 'wallet',
    label: 'Wallet (By Hand)',
    details: '',
    kind: 'wallet',
  });

  return options;
}

export function resolveEffectivePocket(pocket, bankAccounts) {
  if (pocket === 'wallet') return 'wallet';
  const banks = normalizeBankAccounts(bankAccounts);
  if (pocket === 'bank2' && banks.bank2) return 'bank2';
  if (pocket === 'bank3' && banks.bank3) return 'bank3';
  return 'bank';
}

export function formatBankAccountHeading(account) {
  if (!account) return 'Bank';
  return account.details ? `${account.name} (${account.details})` : account.name;
}

export function getPocketNameById(
  pocketId,
  bankAccounts,
  { shortWallet = false, includeDetails = false } = {}
) {
  if (pocketId === 'wallet') {
    return shortWallet ? 'Wallet' : 'Wallet (By Hand)';
  }

  const banks = normalizeBankAccounts(bankAccounts);
  const account =
    pocketId === 'bank3' && banks.bank3
      ? banks.bank3
      : pocketId === 'bank2' && banks.bank2
        ? banks.bank2
        : banks.bank1;
  return includeDetails ? formatBankAccountHeading(account) : account.name;
}

const VALID_TRANSFER_POCKETS = new Set(['bank', 'bank2', 'bank3', 'wallet']);

export function parseTransferPockets(tx, bankAccounts = null) {
  const cat = String(tx?.category || '');
  const parts = cat.split('_to_');
  let fromPocket =
    parts.length === 2 && VALID_TRANSFER_POCKETS.has(parts[0])
      ? parts[0]
      : null;
  let toPocket =
    parts.length === 2 && VALID_TRANSFER_POCKETS.has(parts[1])
      ? parts[1]
      : null;

  if (!fromPocket || !toPocket) {
    if (tx?.pocket === 'wallet') {
      fromPocket = 'bank';
      toPocket = 'wallet';
    } else if (tx?.pocket === 'bank2') {
      fromPocket = 'bank';
      toPocket = 'bank2';
    } else if (tx?.pocket === 'bank3') {
      fromPocket = 'bank';
      toPocket = 'bank3';
    } else {
      fromPocket = 'wallet';
      toPocket = 'bank';
    }
  }

  if (bankAccounts) {
    fromPocket = resolveEffectivePocket(fromPocket, bankAccounts);
    toPocket = resolveEffectivePocket(toPocket, bankAccounts);
  }

  return { fromPocket, toPocket };
}

export function getTransferCategoryId(fromPocket, toPocket) {
  const validFrom = VALID_TRANSFER_POCKETS.has(fromPocket)
    ? fromPocket
    : 'bank';
  const validTo = VALID_TRANSFER_POCKETS.has(toPocket) ? toPocket : 'wallet';
  return `${validFrom}_to_${validTo}`;
}

export function getTransferSummaryLabels(tx, bankAccounts, options = {}) {
  const { fromPocket, toPocket } = parseTransferPockets(tx, bankAccounts);
  const fromLabel = getPocketNameById(fromPocket, bankAccounts, options);
  const toLabel = getPocketNameById(toPocket, bankAccounts, options);
  return {
    fromPocket,
    toPocket,
    fromLabel,
    toLabel,
    summary: `${fromLabel} -> ${toLabel}`,
  };
}
