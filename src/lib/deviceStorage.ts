import type { BookDraft } from './bookModel';

const DB_NAME = 'foliopress_library_v1';
const DB_VERSION = 1;
const STORE_DRAFTS = 'drafts';
const ACTIVE_ID_KEY = 'foliopress_active_draft_id';

let dbPromise: Promise<IDBDatabase> | null = null;

function openLibraryDb(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('IndexedDB unavailable'));
  }
  if (dbPromise) return dbPromise;
  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_DRAFTS)) {
        db.createObjectStore(STORE_DRAFTS, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      resolve(db);
    };
    req.onerror = () => {
      dbPromise = null;
      reject(req.error ?? new Error('Failed to open IndexedDB'));
    };
  });
  return dbPromise;
}

export function getSavedActiveDraftId(): string {
  try {
    return localStorage.getItem(ACTIVE_ID_KEY) || '';
  } catch {
    return '';
  }
}

export function setSavedActiveDraftId(id: string): void {
  try {
    if (id) localStorage.setItem(ACTIVE_ID_KEY, id);
    else localStorage.removeItem(ACTIVE_ID_KEY);
  } catch {
    // ignore storage errors for tiny pointer
  }
}

export async function loadAllDraftsFromDb(): Promise<BookDraft[]> {
  try {
    const db = await openLibraryDb();
    return await new Promise<BookDraft[]>((resolve, reject) => {
      const tx = db.transaction(STORE_DRAFTS, 'readonly');
      const store = tx.objectStore(STORE_DRAFTS);
      const req = store.getAll();
      req.onsuccess = () => {
        const rows = Array.isArray(req.result) ? (req.result as BookDraft[]) : [];
        rows.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
        resolve(rows);
      };
      req.onerror = () => reject(req.error ?? new Error('Failed reading drafts'));
    });
  } catch {
    return [];
  }
}

export async function saveDraftsDiffToDb(
  changed: BookDraft[],
  deletedIds: string[]
): Promise<{ ok: boolean; error?: string }> {
  if (changed.length === 0 && deletedIds.length === 0) {
    return { ok: true };
  }
  try {
    const db = await openLibraryDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_DRAFTS, 'readwrite');
      const store = tx.objectStore(STORE_DRAFTS);
      for (const draft of changed) {
        store.put(draft);
      }
      for (const id of deletedIds) {
        store.delete(id);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed saving drafts'));
      tx.onabort = () => reject(tx.error ?? new Error('Storage transaction aborted'));
    });
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: 'Unable to save to browser disk storage right now. Please keep a JSON backup if needed.',
    };
  }
}

export async function requestPersistentStorage(): Promise<void> {
  try {
    if (navigator.storage && typeof navigator.storage.persist === 'function') {
      await navigator.storage.persist();
    }
  } catch {
    // optional browser hint
  }
}
