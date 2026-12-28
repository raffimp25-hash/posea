import { openDB, type DBSchema, type IDBPDatabase } from 'idb';

export interface HistoryItem {
  id: string;
  name: string;
  createdAt: number;
  frameName: string;
  layoutName: string;
  /** PNG data URL at history size (max 820px wide). */
  dataUrl: string;
  width: number;
  height: number;
  poses: number;
}

export interface OutboxItem {
  id: string;
  createdAt: number;
  name: string;
  contact: string;
  message: string;
  status: 'draft-email' | 'sent';
}

interface PoseaDB extends DBSchema {
  history: {
    key: string;
    value: HistoryItem;
    indexes: { 'by-createdAt': number };
  };
  outbox: {
    key: string;
    value: OutboxItem;
    indexes: { 'by-createdAt': number };
  };
}

let dbPromise: Promise<IDBPDatabase<PoseaDB>> | null = null;

function getDB(): Promise<IDBPDatabase<PoseaDB>> {
  if (!dbPromise) {
    dbPromise = openDB<PoseaDB>('posea-local', 1, {
      upgrade(db) {
        const history = db.createObjectStore('history', { keyPath: 'id' });
        history.createIndex('by-createdAt', 'createdAt');
        const outbox = db.createObjectStore('outbox', { keyPath: 'id' });
        outbox.createIndex('by-createdAt', 'createdAt');
      },
    });
  }
  return dbPromise;
}

const HISTORY_LIMIT = 30;

export async function listHistory(): Promise<HistoryItem[]> {
  try {
    const db = await getDB();
    const items = await db.getAll('history');
    return items.sort((a, b) => b.createdAt - a.createdAt);
  } catch {
    return [];
  }
}

export async function saveHistory(item: HistoryItem): Promise<void> {
  const db = await getDB();
  await db.put('history', item);
  const items = await db.getAll('history');
  if (items.length > HISTORY_LIMIT) {
    const old = items.sort((a, b) => a.createdAt - b.createdAt).slice(0, items.length - HISTORY_LIMIT);
    const tx = db.transaction('history', 'readwrite');
    for (const it of old) await tx.store.delete(it.id);
    await tx.done;
  }
}

export async function deleteHistory(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('history', id);
}

export async function clearHistory(): Promise<void> {
  const db = await getDB();
  await db.clear('history');
}

export async function saveOutbox(item: OutboxItem): Promise<void> {
  const db = await getDB();
  await db.put('outbox', item);
  const items = await db.getAll('outbox');
  if (items.length > 20) {
    const old = items.sort((a, b) => a.createdAt - b.createdAt).slice(0, items.length - 20);
    const tx = db.transaction('outbox', 'readwrite');
    for (const it of old) await tx.store.delete(it.id);
    await tx.done;
  }
}

export async function listOutbox(): Promise<OutboxItem[]> {
  try {
    const db = await getDB();
    const items = await db.getAll('outbox');
    return items.sort((a, b) => b.createdAt - a.createdAt);
  } catch {
    return [];
  }
}
