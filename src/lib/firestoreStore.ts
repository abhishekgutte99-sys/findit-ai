import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import type { User } from "firebase/auth";
import { db, handleFirestoreError, OperationType } from "./firebase";
import type {
  ActivityEvent,
  DataSourceConnector,
  IndexedItem,
  SourcePlatform,
  UserProfile,
  WorkspaceSettings,
} from "../types/findit";

// Local IndexedDB cache for full-resolution images on the current device (complements Firestore cloud thumbnails)
const IDB_NAME = "findit_ai_local_media_v2";
const IDB_STORE = "media_blobs";

function openMediaDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const idb = req.result;
      if (!idb.objectStoreNames.contains(IDB_STORE)) {
        idb.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function cacheLocalImage(key: string, dataUrl: string): Promise<void> {
  try {
    const idb = await openMediaDb();
    await new Promise<void>((resolve, reject) => {
      const tx = idb.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).put(dataUrl, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Non-fatal fallback; Firestore thumbnailDataUrl still works across devices
  }
}

export async function getCachedLocalImage(key: string): Promise<string | undefined> {
  try {
    const idb = await openMediaDb();
    return await new Promise<string | undefined>((resolve) => {
      const tx = idb.transaction(IDB_STORE, "readonly");
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => resolve(typeof req.result === "string" ? req.result : undefined);
      req.onerror = () => resolve(undefined);
    });
  } catch {
    return undefined;
  }
}

export async function removeCachedLocalImage(key: string): Promise<void> {
  try {
    const idb = await openMediaDb();
    await new Promise<void>((resolve) => {
      const tx = idb.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Ignore
  }
}

export function buildDefaultConnectors(email?: string): DataSourceConnector[] {
  return [
    {
      id: "source_gmail",
      platform: "Gmail",
      displayName: "Gmail & Attachments",
      description:
        "Reads your real Gmail inbox messages, receipts, flight confirmations, and photo or PDF attachments.",
      status: "Permission Required",
      lastSyncedAt: null,
      accountLabel: email || "Google Account",
      readOnlyScopes: [
        "https://www.googleapis.com/auth/gmail.readonly — Read messages and image/PDF attachments",
        "Zero send, modify, or delete access to your mailbox",
        "Skips Spam and Trash automatically",
      ],
    },
    {
      id: "source_gdrive",
      platform: "Google Drive",
      displayName: "Google Drive & Cloud Photos",
      description:
        "Scans your real Google Drive folders for photos, screenshots, PDFs, Google Docs, and notes.",
      status: "Permission Required",
      lastSyncedAt: null,
      accountLabel: email || "Google Account",
      selectedFolders: [],
      availableFolders: [],
      readOnlyScopes: [
        "https://www.googleapis.com/auth/drive.readonly — Read-only access to your Drive files and folders",
        "Cannot edit, share, or delete your files",
        "Supports selective folder syncing",
      ],
    },
    {
      id: "source_gallery",
      platform: "Device Gallery",
      displayName: "Phone & Desktop Photo Gallery",
      description:
        "Select photos from your camera roll, screenshots, selfies, and albums so FindIt AI can recognize outfits, places, and text.",
      status: "Connected",
      lastSyncedAt: null,
      accountLabel: "Camera Roll & Photo Library",
      readOnlyScopes: [
        "Reads only the photos or albums you explicitly choose",
        "Extracts visual traits (clothing colors, scenes, people, OCR) into your private cloud memory",
        "Never shared with other users or used for model training",
      ],
    },
    {
      id: "source_whatsapp",
      platform: "WhatsApp",
      displayName: "WhatsApp Chats & Media",
      description:
        "Import a WhatsApp 'Export Chat (Include Media)' .zip file or select your WhatsApp Images & Documents folder to index every photo and message.",
      status: "Connected",
      lastSyncedAt: null,
      accountLabel: "WhatsApp Export (.zip) & Media Folder",
      readOnlyScopes: [
        "Extracts _chat.txt, photos, and PDFs directly in your browser from your WhatsApp export",
        "Stores searchable summaries and thumbnails only in your private account",
        "Zero access to your live WhatsApp account credentials",
      ],
    },
    {
      id: "source_local",
      platform: "Local Storage",
      displayName: "Local Computer & Device Folders",
      description:
        "Grant read-only folder access (Documents, Downloads, Desktop) or drag-and-drop files for instant multimodal indexing.",
      status: "Connected",
      lastSyncedAt: null,
      accountLabel: "Browser File System Access",
      readOnlyScopes: [
        "Read-only access to user-chosen local folders via File System Access API",
        "Supports images, screenshots, PDFs, text, and Markdown files",
        "Zero background scanning outside folders you select",
      ],
    },
    {
      id: "source_links",
      platform: "Web Links",
      displayName: "Saved Links & Bookmarks",
      description:
        "Fetch and summarize public web pages, GitHub repositories, articles, or Chrome/Safari bookmark HTML exports.",
      status: "Connected",
      lastSyncedAt: null,
      accountLabel: "Web URLs & Browser Bookmarks",
      readOnlyScopes: [
        "Fetches public HTTP/HTTPS pages only when you add them",
        "Blocks local and private network addresses",
        "Parses uploaded bookmark HTML files locally",
      ],
    },
  ];
}

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === "string") return val;
  return new Date().toISOString();
}

export function sanitizeId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 96) || `id_${Date.now()}`;
}

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  const ref = doc(db, "users", user.uid);
  try {
    const snap = await getDoc(ref);
    const displayName = (user.displayName || user.email?.split("@")[0] || "FindIt User").slice(0, 120);
    const email = (user.email || "user@findit.ai").slice(0, 254);
    const initials = displayName
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((s) => s[0].toUpperCase())
      .join("") || "FI";

    if (snap.exists()) {
      const data = snap.data();
      return {
        ownerId: user.uid,
        displayName: String(data.displayName || displayName),
        email: String(data.email || email),
        photoURL: user.photoURL || undefined,
        avatarInitials: initials,
        onboardingCompleted: Boolean(data.onboardingCompleted),
        theme: data.theme === "light" ? "light" : "dark",
        voiceLanguage: String(data.voiceLanguage || "en-US"),
        defaultViewMode: data.defaultViewMode === "list" ? "list" : "grid",
      };
    }

    await setDoc(ref, {
      ownerId: user.uid,
      displayName,
      email,
      onboardingCompleted: false,
      theme: "dark",
      voiceLanguage: "en-US",
      defaultViewMode: "grid",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return {
      ownerId: user.uid,
      displayName,
      email,
      photoURL: user.photoURL || undefined,
      avatarInitials: initials,
      onboardingCompleted: false,
      theme: "dark",
      voiceLanguage: "en-US",
      defaultViewMode: "grid",
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserProfileSettings(
  uid: string,
  patch: Partial<WorkspaceSettings & { onboardingCompleted: boolean }>
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (typeof patch.onboardingCompleted === "boolean") {
      payload.onboardingCompleted = patch.onboardingCompleted;
    }
    if (patch.theme === "dark" || patch.theme === "light") {
      payload.theme = patch.theme;
    }
    if (typeof patch.voiceLanguage === "string") {
      payload.voiceLanguage = patch.voiceLanguage.slice(0, 20);
    }
    if (patch.defaultViewMode === "grid" || patch.defaultViewMode === "list") {
      payload.defaultViewMode = patch.defaultViewMode;
    }
    await updateDoc(doc(db, "users", uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function loadUserIndexedItems(uid: string): Promise<IndexedItem[]> {
  const path = `users/${uid}/items`;
  try {
    const q = query(
      collection(db, "users", uid, "items"),
      where("ownerId", "==", uid),
      orderBy("createdAt", "desc"),
      limit(150)
    );
    const snap = await getDocs(q);
    const items: IndexedItem[] = [];
    for (const d of snap.docs) {
      const data = d.data();
      const cachedFull = await getCachedLocalImage(`${uid}_${d.id}`);
      items.push({
        id: d.id,
        ownerId: String(data.ownerId || uid),
        title: String(data.title || "Untitled Item"),
        category: data.category,
        extractedText: String(data.extractedText || ""),
        visualSummary: String(data.visualSummary || ""),
        visualAttributes: typeof data.visualAttributes === "string" ? data.visualAttributes : "",
        tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
        inferredDate: String(data.inferredDate || ""),
        indexedAt: toIsoString(data.createdAt),
        sourcePlatform: data.sourcePlatform,
        fileName: String(data.fileName || ""),
        filePath: String(data.filePath || ""),
        mimeType: String(data.mimeType || "application/octet-stream"),
        fileSizeBytes: typeof data.fileSizeBytes === "number" ? data.fileSizeBytes : undefined,
        externalId: typeof data.externalId === "string" ? data.externalId : undefined,
        externalUrl: typeof data.externalUrl === "string" ? data.externalUrl : undefined,
        thumbnailDataUrl:
          typeof data.thumbnailDataUrl === "string" ? data.thumbnailDataUrl : undefined,
        previewImageUrl:
          cachedFull ||
          (typeof data.thumbnailDataUrl === "string" ? data.thumbnailDataUrl : undefined),
      });
    }
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveUserIndexedItem(
  uid: string,
  item: IndexedItem
): Promise<IndexedItem> {
  const safeId = sanitizeId(item.id);
  const path = `users/${uid}/items/${safeId}`;
  try {
    if (item.previewImageUrl && item.previewImageUrl.startsWith("data:")) {
      await cacheLocalImage(`${uid}_${safeId}`, item.previewImageUrl);
    }

    const docPayload: Record<string, unknown> = {
      ownerId: uid,
      title: item.title.slice(0, 160),
      category: item.category,
      extractedText: item.extractedText.slice(0, 24000),
      visualSummary: item.visualSummary.slice(0, 3000),
      tags: item.tags.slice(0, 12).map((t) => String(t).slice(0, 40)),
      inferredDate: item.inferredDate.slice(0, 32),
      sourcePlatform: item.sourcePlatform,
      fileName: item.fileName.slice(0, 255),
      filePath: item.filePath.slice(0, 500),
      mimeType: item.mimeType.slice(0, 120),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    if (item.visualAttributes) {
      docPayload.visualAttributes = item.visualAttributes.slice(0, 1500);
    }
    if (typeof item.fileSizeBytes === "number" && item.fileSizeBytes >= 0) {
      docPayload.fileSizeBytes = item.fileSizeBytes;
    }
    if (item.externalId) {
      docPayload.externalId = item.externalId.slice(0, 256);
    }
    if (item.externalUrl) {
      docPayload.externalUrl = item.externalUrl.slice(0, 2048);
    }
    if (item.thumbnailDataUrl && item.thumbnailDataUrl.length <= 118_000) {
      docPayload.thumbnailDataUrl = item.thumbnailDataUrl;
    }

    await setDoc(doc(db, "users", uid, "items", safeId), docPayload);
    return {
      ...item,
      id: safeId,
      ownerId: uid,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteUserIndexedItem(uid: string, itemId: string): Promise<void> {
  const safeId = sanitizeId(itemId);
  const path = `users/${uid}/items/${safeId}`;
  try {
    await deleteDoc(doc(db, "users", uid, "items", safeId));
    await removeCachedLocalImage(`${uid}_${safeId}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function purgeAllUserItems(uid: string, itemIds: string[]): Promise<void> {
  const path = `users/${uid}/items`;
  try {
    const batchSize = 400;
    for (let i = 0; i < itemIds.length; i += batchSize) {
      const batch = writeBatch(db);
      for (const id of itemIds.slice(i, i + batchSize)) {
        batch.delete(doc(db, "users", uid, "items", sanitizeId(id)));
      }
      await batch.commit();
    }
    for (const id of itemIds) {
      await removeCachedLocalImage(`${uid}_${sanitizeId(id)}`);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function loadUserConnectors(
  uid: string,
  email?: string,
  hasGoogleToken = false
): Promise<DataSourceConnector[]> {
  const defaults = buildDefaultConnectors(email);
  const path = `users/${uid}/connectors`;
  try {
    const q = query(
      collection(db, "users", uid, "connectors"),
      where("ownerId", "==", uid),
      limit(20)
    );
    const snap = await getDocs(q);
    const savedByPlatform = new Map<string, Record<string, unknown>>();
    for (const d of snap.docs) {
      const data = d.data();
      if (typeof data.platform === "string") {
        savedByPlatform.set(data.platform, data);
      }
    }

    return defaults.map((def) => {
      const saved = savedByPlatform.get(def.platform);
      const isGoogle = def.platform === "Gmail" || def.platform === "Google Drive";
      if (!saved) {
        return {
          ...def,
          status: isGoogle
            ? hasGoogleToken
              ? "Connected"
              : "Permission Required"
            : def.status,
        };
      }
      return {
        ...def,
        status: isGoogle
          ? hasGoogleToken && saved.status !== "Permission Required"
            ? "Connected"
            : saved.status === "Connected" && !hasGoogleToken
              ? "Permission Required"
              : (saved.status as DataSourceConnector["status"])
          : (saved.status as DataSourceConnector["status"]),
        lastSyncedAt:
          typeof saved.lastSyncedAt === "string" ? saved.lastSyncedAt : null,
        accountLabel:
          typeof saved.accountLabel === "string"
            ? saved.accountLabel
            : def.accountLabel,
        selectedFolders: Array.isArray(saved.selectedFolders)
          ? saved.selectedFolders.map(String)
          : def.selectedFolders,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function upsertUserConnector(
  uid: string,
  connector: DataSourceConnector
): Promise<void> {
  const safeId = sanitizeId(connector.id);
  const path = `users/${uid}/connectors/${safeId}`;
  try {
    const ref = doc(db, "users", uid, "connectors", safeId);
    const snap = await getDoc(ref);
    const baseFields: Record<string, unknown> = {
      status: connector.status,
      updatedAt: serverTimestamp(),
    };
    if (connector.accountLabel) {
      baseFields.accountLabel = connector.accountLabel.slice(0, 200);
    }
    if (connector.lastSyncedAt) {
      baseFields.lastSyncedAt = connector.lastSyncedAt.slice(0, 64);
    }
    if (connector.selectedFolders) {
      baseFields.selectedFolders = connector.selectedFolders.slice(0, 25);
    }

    if (snap.exists()) {
      await updateDoc(ref, baseFields);
    } else {
      await setDoc(ref, {
        ownerId: uid,
        platform: connector.platform,
        ...baseFields,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadUserActivity(uid: string): Promise<ActivityEvent[]> {
  const path = `users/${uid}/activity`;
  try {
    const q = query(
      collection(db, "users", uid, "activity"),
      where("ownerId", "==", uid),
      orderBy("createdAt", "desc"),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        timestamp: toIsoString(data.createdAt),
        type: data.type,
        title: String(data.title || ""),
        detail: String(data.detail || ""),
        sourcePlatform: data.sourcePlatform as SourcePlatform | undefined,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addUserActivityEvent(
  uid: string,
  entry: Omit<ActivityEvent, "id" | "timestamp">
): Promise<ActivityEvent> {
  const safeId = sanitizeId(`act_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
  const path = `users/${uid}/activity/${safeId}`;
  try {
    const payload: Record<string, unknown> = {
      ownerId: uid,
      type: entry.type,
      title: entry.title.slice(0, 200),
      detail: entry.detail.slice(0, 800),
      createdAt: serverTimestamp(),
    };
    if (entry.sourcePlatform) {
      payload.sourcePlatform = entry.sourcePlatform.slice(0, 64);
    }
    await setDoc(doc(db, "users", uid, "activity", safeId), payload);
    return {
      id: safeId,
      timestamp: new Date().toISOString(),
      ...entry,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function clearUserActivityEvents(uid: string, ids: string[]): Promise<void> {
  const path = `users/${uid}/activity`;
  try {
    const batch = writeBatch(db);
    for (const id of ids.slice(0, 400)) {
      batch.delete(doc(db, "users", uid, "activity", sanitizeId(id)));
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
