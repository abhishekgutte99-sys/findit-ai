import type {
  ActivityEvent,
  DataSourceConnector,
  IndexedItem,
  UserSession,
  WorkspaceSettings,
} from "../types/findit";
import {
  INITIAL_ACTIVITY_LOG,
  INITIAL_CONNECTORS,
  SAMPLE_INDEXED_ITEMS,
} from "../data/sampleData";

const DB_NAME = "findit_ai_memory_db";
const DB_VERSION = 1;
const STORE_ITEMS = "indexed_items";

const KEYS = {
  SESSION: "findit_session_v1",
  CONNECTORS: "findit_connectors_v1",
  ACTIVITY: "findit_activity_v1",
  SETTINGS: "findit_settings_v1",
  ITEMS_FALLBACK: "findit_items_fallback_v1",
  SEEDED: "findit_seeded_v1",
};

export const DEFAULT_SETTINGS: WorkspaceSettings = {
  theme: "dark",
  voiceLanguage: "en-US",
  autoSummarizeLinks: true,
  includeSampleItems: true,
  defaultViewMode: "grid",
};

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_ITEMS)) {
        db.createObjectStore(STORE_ITEMS, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function loadIndexedItems(): Promise<IndexedItem[]> {
  try {
    const db = await openDatabase();
    const existing = await new Promise<IndexedItem[]>((resolve, reject) => {
      const tx = db.transaction(STORE_ITEMS, "readonly");
      const store = tx.objectStore(STORE_ITEMS);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as IndexedItem[]) || []);
      req.onerror = () => reject(req.error);
    });

    const alreadySeeded = localStorage.getItem(KEYS.SEEDED) === "true";
    if (!alreadySeeded && existing.length === 0) {
      await saveAllIndexedItems(SAMPLE_INDEXED_ITEMS);
      localStorage.setItem(KEYS.SEEDED, "true");
      return SAMPLE_INDEXED_ITEMS;
    }

    return existing.sort(
      (a, b) => new Date(b.indexedAt).getTime() - new Date(a.indexedAt).getTime()
    );
  } catch {
    const raw = localStorage.getItem(KEYS.ITEMS_FALLBACK);
    if (raw) {
      try {
        return JSON.parse(raw) as IndexedItem[];
      } catch {
        return SAMPLE_INDEXED_ITEMS;
      }
    }
    return SAMPLE_INDEXED_ITEMS;
  }
}

export async function saveAllIndexedItems(items: IndexedItem[]): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_ITEMS, "readwrite");
      const store = tx.objectStore(STORE_ITEMS);
      store.clear();
      for (const item of items) {
        store.put(item);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    try {
      const compact = items.map((item) => ({
        ...item,
        previewImageUrl:
          item.previewImageUrl && item.previewImageUrl.startsWith("data:") && item.previewImageUrl.length > 150_000
            ? undefined
            : item.previewImageUrl,
      }));
      localStorage.setItem(KEYS.ITEMS_FALLBACK, JSON.stringify(compact));
    } catch {
      // Ignore quota fallback error
    }
  }
}

export async function upsertIndexedItem(item: IndexedItem): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_ITEMS, "readwrite");
      tx.objectStore(STORE_ITEMS).put(item);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    const current = await loadIndexedItems();
    const updated = [item, ...current.filter((x) => x.id !== item.id)];
    await saveAllIndexedItems(updated);
  }
}

export async function deleteIndexedItemById(id: string): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_ITEMS, "readwrite");
      tx.objectStore(STORE_ITEMS).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    const current = await loadIndexedItems();
    await saveAllIndexedItems(current.filter((x) => x.id !== id));
  }
}

export function loadSession(): UserSession | null {
  try {
    const raw = localStorage.getItem(KEYS.SESSION);
    return raw ? (JSON.parse(raw) as UserSession) : null;
  } catch {
    return null;
  }
}

export function saveSession(session: UserSession | null): void {
  if (!session) {
    localStorage.removeItem(KEYS.SESSION);
  } else {
    localStorage.setItem(KEYS.SESSION, JSON.stringify(session));
  }
}

export function loadConnectors(): DataSourceConnector[] {
  try {
    const raw = localStorage.getItem(KEYS.CONNECTORS);
    return raw ? (JSON.parse(raw) as DataSourceConnector[]) : INITIAL_CONNECTORS;
  } catch {
    return INITIAL_CONNECTORS;
  }
}

export function saveConnectors(connectors: DataSourceConnector[]): void {
  localStorage.setItem(KEYS.CONNECTORS, JSON.stringify(connectors));
}

export function loadActivityLog(): ActivityEvent[] {
  try {
    const raw = localStorage.getItem(KEYS.ACTIVITY);
    return raw ? (JSON.parse(raw) as ActivityEvent[]) : INITIAL_ACTIVITY_LOG;
  } catch {
    return INITIAL_ACTIVITY_LOG;
  }
}

export function saveActivityLog(events: ActivityEvent[]): void {
  localStorage.setItem(KEYS.ACTIVITY, JSON.stringify(events.slice(0, 200)));
}

export function loadSettings(): WorkspaceSettings {
  try {
    const raw = localStorage.getItem(KEYS.SETTINGS);
    return raw
      ? { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<WorkspaceSettings>) }
      : DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: WorkspaceSettings): void {
  localStorage.setItem(KEYS.SETTINGS, JSON.stringify(settings));
}

export async function resetDemoWorkspace(): Promise<{
  items: IndexedItem[];
  connectors: DataSourceConnector[];
  activity: ActivityEvent[];
}> {
  await saveAllIndexedItems(SAMPLE_INDEXED_ITEMS);
  localStorage.setItem(KEYS.SEEDED, "true");
  saveConnectors(INITIAL_CONNECTORS);
  saveActivityLog(INITIAL_ACTIVITY_LOG);
  return {
    items: SAMPLE_INDEXED_ITEMS,
    connectors: INITIAL_CONNECTORS,
    activity: INITIAL_ACTIVITY_LOG,
  };
}
