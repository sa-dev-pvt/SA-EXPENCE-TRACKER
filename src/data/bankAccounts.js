export const DEFAULT_INR_BANKS = {
  bank1: {
    name: 'Bank',
    details: '',
  },
  bank2: null,
};

export function isInrCurrency(currency) {
  return String(currency || '').toUpperCase() === 'INR';
}

export function normalizeInrBanks(raw) {
  const b1 = raw?.bank1;
  const b2 = raw?.bank2;

  const bank1Name =
    typeof b1?.name === 'string' && b1.name.trim() ? b1.name.trim() : 'Bank';
  const bank1Details =
    typeof b1?.details === 'string' ? b1.details.trim() : '';

  let bank2 = null;
  if (b2 && typeof b2 === 'object' && !Array.isArray(b2)) {
    const bank2Name =
      typeof b2.name === 'string' && b2.name.trim()
        ? b2.name.trim()
        : 'Bank 2';
    const bank2Details =
      typeof b2.details === 'string' ? b2.details.trim() : '';
    bank2 = {
      name: bank2Name,
      details: bank2Details,
    };
  }

  return {
    bank1: {
      name: bank1Name,
      details: bank1Details,
    },
    bank2,
  };
}

export function hasInrConfigured(user) {
  if (!user) return false;
  if (isInrCurrency(user.primaryCurrency)) return true;
  return user.currencyMode !== 'single' && isInrCurrency(user.secondaryCurrency);
}

export function getPocketOptionsForCurrency(currency, inrBanks) {
  if (!isInrCurrency(currency)) {
    return [
      { id: 'bank', label: 'Bank', details: '', kind: 'bank' },
      { id: 'wallet', label: 'Wallet (By Hand)', details: '', kind: 'wallet' },
    ];
  }

  const banks = normalizeInrBanks(inrBanks);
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

  options.push({
    id: 'wallet',
    label: 'Wallet (By Hand)',
    details: '',
    kind: 'wallet',
  });

  return options;
}

export function resolveEffectivePocketForCurrency(pocket, currency, inrBanks) {
  if (pocket === 'wallet') return 'wallet';
  if (!isInrCurrency(currency)) return 'bank';
  const banks = normalizeInrBanks(inrBanks);
  if (pocket === 'bank2' && banks.bank2) return 'bank2';
  return 'bank';
}

export function formatBankAccountHeading(account) {
  if (!account) return 'Bank';
  return account.details ? `${account.name} (${account.details})` : account.name;
}

export function getPocketNameById(
  pocketId,
  currency,
  inrBanks,
  { shortWallet = false, includeDetails = false } = {}
) {
  if (pocketId === 'wallet') {
    return shortWallet ? 'Wallet' : 'Wallet (By Hand)';
  }

  if (!isInrCurrency(currency)) {
    return 'Bank';
  }

  const banks = normalizeInrBanks(inrBanks);
  const account =
    pocketId === 'bank2' && banks.bank2 ? banks.bank2 : banks.bank1;
  return includeDetails ? formatBankAccountHeading(account) : account.name;
}

const VALID_TRANSFER_POCKETS = new Set(['bank', 'bank2', 'wallet']);

export function parseTransferPockets(tx, inrBanks = null) {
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
    } else {
      fromPocket = 'wallet';
      toPocket = 'bank';
    }
  }

  const currency = tx?.currency;
  if (currency) {
    fromPocket = resolveEffectivePocketForCurrency(
      fromPocket,
      currency,
      inrBanks
    );
    toPocket = resolveEffectivePocketForCurrency(toPocket, currency, inrBanks);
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

export function getTransferSummaryLabels(tx, inrBanks, options = {}) {
  const { fromPocket, toPocket } = parseTransferPockets(tx, inrBanks);
  const fromLabel = getPocketNameById(
    fromPocket,
    tx?.currency,
    inrBanks,
    options
  );
  const toLabel = getPocketNameById(toPocket, tx?.currency, inrBanks, options);
  return {
    fromPocket,
    toPocket,
    fromLabel,
    toLabel,
    summary: `${fromLabel} -> ${toLabel}`,
  };
}
