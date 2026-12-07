import { sanitizeTransactionList } from './transactions';

export const OFFLINE_CACHE_PREFIX = 'sa_offline_cache_';
export const OFFLINE_QUEUE_PREFIX = 'sa_offline_queue_';

export function getOfflineCacheKey(userId) {
  return `${OFFLINE_CACHE_PREFIX}${userId}`;
}

export function getOfflineQueueKey(userId) {
  return `${OFFLINE_QUEUE_PREFIX}${userId}`;
}

export function createOfflineTempId() {
  const rand = Math.random().toString(36).slice(2, 8);
  return `offline_${Date.now()}_${rand}`;
}

export function isOfflineTempId(id) {
  return typeof id === 'string' && id.startsWith('offline_');
}

export function isLikelyNetworkError(error) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return true;
  }
  if (!error) return false;
  if (error.status === 0) return true;

  const msg = String(error.message || error.error_description || error)
    .toLowerCase()
    .trim();
  if (!msg) return false;

  return (
    msg.includes('failed to fetch') ||
    msg.includes('fetch') ||
    msg.includes('networkerror') ||
    msg.includes('network request failed') ||
    msg.includes('load failed') ||
    msg.includes('internet disconnected') ||
    msg.includes('offline') ||
    msg.includes('timeout') ||
    msg.includes('timed out') ||
    msg.includes('connection')
  );
}

function normalizeCustomCategories(raw) {
  return {
    expense: Array.isArray(raw?.expense) ? raw.expense : [],
    income: Array.isArray(raw?.income) ? raw.income : [],
  };
}

export function readOfflineCache(userId) {
  if (!userId) return null;
  try {
    const raw = localStorage.getItem(getOfflineCacheKey(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return null;
    }

    return {
      profile:
        parsed.profile && typeof parsed.profile === 'object'
          ? parsed.profile
          : null,
      transactions: Array.isArray(parsed.transactions)
        ? sanitizeTransactionList(parsed.transactions)
        : null,
      customCategories: parsed.customCategories
        ? normalizeCustomCategories(parsed.customCategories)
        : null,
      updatedAt:
        typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
    };
  } catch {
    return null;
  }
}

export function writeOfflineCache(userId, partial) {
  if (!userId) return;
  try {
    const existing = readOfflineCache(userId) || {};
    const next = {
      profile: partial.profile ?? existing.profile ?? null,
      transactions:
        partial.transactions !== undefined
          ? sanitizeTransactionList(partial.transactions)
          : existing.transactions ?? [],
      customCategories:
        partial.customCategories !== undefined
          ? normalizeCustomCategories(partial.customCategories)
          : existing.customCategories ?? { expense: [], income: [] },
      updatedAt: new Date().toISOString(),
    };
    localStorage.setItem(getOfflineCacheKey(userId), JSON.stringify(next));
  } catch {
    // Ignore storage quota / access errors
  }
}

export function readOfflineQueue(userId) {
  if (!userId) return [];
  try {
    const raw = localStorage.getItem(getOfflineQueueKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeOfflineQueue(userId, queue) {
  if (!userId) return;
  try {
    const safeQueue = Array.isArray(queue) ? queue : [];
    localStorage.setItem(getOfflineQueueKey(userId), JSON.stringify(safeQueue));
  } catch {
    // Ignore storage quota / access errors
  }
}

export function clearOfflineUserStorage(userId) {
  if (!userId) return;
  try {
    localStorage.removeItem(getOfflineCacheKey(userId));
    localStorage.removeItem(getOfflineQueueKey(userId));
  } catch {
    // Ignore storage errors
  }
}

export function enqueueOfflineOperation(userId, { op, entityId, payload }) {
  if (!userId) return [];
  const queue = [...readOfflineQueue(userId)];
  const entry = {
    queueId: createOfflineTempId(),
    op,
    entityId: entityId || null,
    payload: payload ?? null,
    syncStatus: 'pending',
    createdAt: Date.now(),
  };

  if (op === 'update' && entityId) {
    const createIdx = queue.findIndex(
      (item) => item.op === 'create' && item.entityId === entityId
    );
    if (createIdx !== -1) {
      queue[createIdx] = {
        ...queue[createIdx],
        payload: { ...payload, id: entityId },
      };
      writeOfflineQueue(userId, queue);
      return queue;
    }

    const updateIdx = queue.findIndex(
      (item) => item.op === 'update' && item.entityId === entityId
    );
    if (updateIdx !== -1) {
      queue[updateIdx] = { ...queue[updateIdx], payload, createdAt: Date.now() };
      writeOfflineQueue(userId, queue);
      return queue;
    }
  }

  if (op === 'delete' && entityId) {
    const hadUnsyncedCreate = queue.some(
      (item) => item.op === 'create' && item.entityId === entityId
    );
    const filtered = queue.filter((item) => item.entityId !== entityId);
    if (hadUnsyncedCreate) {
      writeOfflineQueue(userId, filtered);
      return filtered;
    }
    filtered.push(entry);
    writeOfflineQueue(userId, filtered);
    return filtered;
  }

  if (op === 'profile_update') {
    const filtered = queue.filter((item) => item.op !== 'profile_update');
    filtered.push(entry);
    writeOfflineQueue(userId, filtered);
    return filtered;
  }

  if (op === 'clear_all') {
    const next = queue.filter((item) => item.op === 'profile_update');
    next.push(entry);
    writeOfflineQueue(userId, next);
    return next;
  }

  queue.push(entry);
  writeOfflineQueue(userId, queue);
  return queue;
}

export function remapQueuedIds(userId, tempId, confirmedId, kind = 'transaction') {
  if (!userId || !tempId || !confirmedId || tempId === confirmedId) return [];
  const queue = readOfflineQueue(userId).map((item) => {
    if (kind === 'transaction') {
      const nextEntityId = item.entityId === tempId ? confirmedId : item.entityId;
      const nextPayload =
        item.payload && item.payload.id === tempId
          ? { ...item.payload, id: confirmedId }
          : item.payload;
      return { ...item, entityId: nextEntityId, payload: nextPayload };
    }

    if (kind === 'category') {
      const nextEntityId = item.entityId === tempId ? confirmedId : item.entityId;
      let nextPayload = item.payload;
      if (nextPayload && typeof nextPayload === 'object') {
        if (nextPayload.id === tempId) {
          nextPayload = { ...nextPayload, id: confirmedId };
        }
        if (nextPayload.category === tempId) {
          nextPayload = { ...nextPayload, category: confirmedId };
        }
      }
      return { ...item, entityId: nextEntityId, payload: nextPayload };
    }

    return item;
  });

  writeOfflineQueue(userId, queue);
  return queue;
}

export function applyPendingStatusMarkers(transactions, queue) {
  const pendingIds = new Set();
  for (const item of queue || []) {
    if (
      (item.op === 'create' || item.op === 'update') &&
      typeof item.entityId === 'string'
    ) {
      pendingIds.add(item.entityId);
    }
  }

  return (transactions || []).map((tx) => {
    const isPending = pendingIds.has(tx.id) || isOfflineTempId(tx.id);
    if (isPending) {
      return tx.syncStatus === 'pending' ? tx : { ...tx, syncStatus: 'pending' };
    }
    if (tx.syncStatus) {
      const rest = { ...tx };
      delete rest.syncStatus;
      return rest;
    }
    return tx;
  });
}

export function mergeQueuedChangesIntoTransactions(
  serverTransactions,
  queue,
  { localTransactions = [], inFlightMutations = null } = {}
) {
  const localById = new Map();
  for (const tx of localTransactions || []) {
    if (tx?.id) localById.set(tx.id, tx);
  }

  let merged = (serverTransactions || []).map((serverTx) => {
    const localTx = localById.get(serverTx.id);
    if (!localTx) return serverTx;
    return {
      ...serverTx,
      pocket: serverTx.pocket || localTx.pocket,
      slot: serverTx.slot || localTx.slot,
    };
  });

  if (inFlightMutations && typeof inFlightMutations.forEach === 'function') {
    inFlightMutations.forEach((entry, id) => {
      if (entry.op === 'delete') {
        merged = merged.filter((tx) => tx.id !== id);
      } else if ((entry.op === 'create' || entry.op === 'update') && entry.tx) {
        const exists = merged.some((tx) => tx.id === id);
        merged = exists
          ? merged.map((tx) => (tx.id === id ? entry.tx : tx))
          : [entry.tx, ...merged];
      }
    });
  }

  for (const item of queue || []) {
    if (item.op === 'clear_all') {
      merged = [];
    } else if (item.op === 'create' && item.payload) {
      if (!merged.some((tx) => tx.id === item.payload.id)) {
        merged = [{ ...item.payload, syncStatus: 'pending' }, ...merged];
      }
    } else if (item.op === 'update' && item.payload) {
      const exists = merged.some((tx) => tx.id === item.payload.id);
      merged = exists
        ? merged.map((tx) =>
            tx.id === item.payload.id ? { ...item.payload, syncStatus: 'pending' } : tx
          )
        : [{ ...item.payload, syncStatus: 'pending' }, ...merged];
    } else if (item.op === 'delete' && item.entityId) {
      merged = merged.filter((tx) => tx.id !== item.entityId);
    }
  }
  merged.sort((a, b) => b.date.localeCompare(a.date));
  return applyPendingStatusMarkers(merged, queue);
}
