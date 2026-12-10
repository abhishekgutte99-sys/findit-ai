import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { User } from "firebase/auth";
import {
  Activity,
  Database,
  FolderKanban,
  Loader2,
  Menu,
  Moon,
  Plus,
  Search,
  Settings,
  Sun,
  X,
} from "lucide-react";
import type {
  ActivityEvent,
  DataSourceConnector,
  IndexedItem,
  IndexingJob,
  NavSection,
  SemanticSearchResponse,
  SourcePlatform,
  UserProfile,
  WorkspaceSettings,
} from "./types/findit";
import {
  clearWorkspaceAccessToken,
  getWorkspaceAccessToken,
  parseFirebaseAuthError,
  signInWithGoogleWorkspace,
  signOutFirebase,
  subscribeAuth,
  type AuthErrorInfo,
} from "./lib/firebase";
import {
  addUserActivityEvent,
  buildDefaultConnectors,
  clearUserActivityEvents,
  deleteUserIndexedItem,
  ensureUserProfile,
  loadUserActivity,
  loadUserConnectors,
  loadUserIndexedItems,
  purgeAllUserItems,
  sanitizeId,
  saveUserIndexedItem,
  updateUserProfileSettings,
  upsertUserConnector,
} from "./lib/firestoreStore";
import {
  fetchRealDriveFolders,
  fetchRealDriveItems,
  fetchRealGmailItems,
  type SyncedRemoteFile,
} from "./lib/workspaceSync";
import { createCloudThumbnail, extractWhatsAppZip } from "./lib/whatsappImport";
import {
  apiFetchLink,
  apiIndexFile,
  apiSemanticSearch,
  inferMimeType,
  readFileAsDataUrl,
  readFileAsText,
} from "./lib/api";
import { AuthScreen } from "./components/AuthScreen";
import { SearchWorkspaceView } from "./components/SearchWorkspaceView";
import { SourcesHubView } from "./components/SourcesHubView";
import { CollectionsView } from "./components/CollectionsView";
import { ActivityLogView } from "./components/ActivityLogView";
import { SettingsView } from "./components/SettingsView";
import { ItemPreviewDrawer } from "./components/ItemPreviewDrawer";
import { IndexingProgressDrawer } from "./components/IndexingProgressDrawer";
import { QuickAddModal } from "./components/QuickAddModal";
import { OfflineIndicator, PWAInstallButton } from "./components/PWAInstallButton";
import { GoogleAccountMenu } from "./components/GoogleAccountMenu";

const DEFAULT_SETTINGS: WorkspaceSettings = {
  theme: "dark",
  voiceLanguage: "en-US",
  defaultViewMode: "grid",
};

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  icon: typeof Search;
}> = [
  { id: "search", label: "Search", icon: Search },
  { id: "sources", label: "Data Sources", icon: Database },
  { id: "collections", label: "Collections", icon: FolderKanban },
  { id: "activity", label: "Activity & Privacy", icon: Activity },
  { id: "settings", label: "Settings", icon: Settings },
];

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [hasGoogleToken, setHasGoogleToken] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<AuthErrorInfo | null>(null);

  const [settings, setSettings] = useState<WorkspaceSettings>(DEFAULT_SETTINGS);
  const [activeNav, setActiveNav] = useState<NavSection>("search");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showOnboardingBanner, setShowOnboardingBanner] = useState(false);

  const [items, setItems] = useState<IndexedItem[]>([]);
  const [loadingItems, setLoadingItems] = useState(false);
  const [connectors, setConnectors] = useState<DataSourceConnector[]>(() =>
    buildDefaultConnectors()
  );
  const [activity, setActivity] = useState<ActivityEvent[]>([]);
  const [jobs, setJobs] = useState<IndexingJob[]>([]);

  const [searchQuery, setSearchQuery] = useState("");
  const [searchResult, setSearchResult] = useState<SemanticSearchResponse | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");

  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [quickAddOpen, setQuickAddOpen] = useState(false);

  const itemsRef = useRef<IndexedItem[]>(items);
  itemsRef.current = items;
  const connectorsRef = useRef<DataSourceConnector[]>(connectors);
  connectorsRef.current = connectors;

  // Apply dark/light theme class
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
  }, [settings.theme]);

  // Hydrate all cloud Firestore data for an authenticated user
  const hydrateUserWorkspace = useCallback(
    async (user: User, tokenPresent: boolean) => {
      setLoadingItems(true);
      setAuthError(null);
      try {
        // 1. Ensure parent user profile exists first (required by firestore.rules parentUserExists)
        const userProfile = await ensureUserProfile(user);
        setProfile(userProfile);
        setSettings({
          theme: userProfile.theme,
          voiceLanguage: userProfile.voiceLanguage,
          defaultViewMode: userProfile.defaultViewMode,
        });
        setViewMode(userProfile.defaultViewMode);

        // 2. Load items, connectors, and activity log in parallel
        const [loadedItems, loadedConnectors, loadedActivity] = await Promise.all([
          loadUserIndexedItems(user.uid),
          loadUserConnectors(user.uid, userProfile.email, tokenPresent),
          loadUserActivity(user.uid),
        ]);

        setItems(loadedItems);
        setConnectors(loadedConnectors);
        setActivity(loadedActivity);

        if (!userProfile.onboardingCompleted && loadedItems.length === 0) {
          setShowOnboardingBanner(true);
          setActiveNav("sources");
        } else {
          setShowOnboardingBanner(false);
        }

        // 3. If user has a live Google token, load their real Google Drive folders for selective sync
        const liveToken = getWorkspaceAccessToken();
        if (tokenPresent && liveToken) {
          try {
            const driveFolders = await fetchRealDriveFolders(liveToken);
            setConnectors((prev) =>
              prev.map((c) =>
                c.platform === "Google Drive"
                  ? { ...c, status: "Connected", availableFolders: driveFolders }
                  : c.platform === "Gmail"
                    ? { ...c, status: "Connected" }
                    : c
              )
            );
          } catch {
            // Non-fatal: user can still sync root Drive or reconnect
          }
        }
      } catch (err: unknown) {
        setAuthError(parseFirebaseAuthError(err));
      } finally {
        setLoadingItems(false);
        setAuthReady(true);
      }
    },
    []
  );

  // Subscribe to Firebase Auth state changes
  useEffect(() => {
    const unsub = subscribeAuth((user, tokenPresent) => {
      setFirebaseUser(user);
      setHasGoogleToken(tokenPresent);
      if (user) {
        void hydrateUserWorkspace(user, tokenPresent);
      } else {
        setProfile(null);
        setItems([]);
        setConnectors(buildDefaultConnectors());
        setActivity([]);
        setSearchResult(null);
        setSearchQuery("");
        setSelectedItemId(null);
        setAuthReady(true);
      }
    });
    return unsub;
  }, [hydrateUserWorkspace]);

  const recordActivity = useCallback(
    async (entry: Omit<ActivityEvent, "id" | "timestamp">) => {
      if (!firebaseUser) return;
      try {
        const saved = await addUserActivityEvent(firebaseUser.uid, entry);
        setActivity((prev) => [saved, ...prev].slice(0, 100));
      } catch {
        // Keep UI responsive even if audit log write fails transiently
      }
    },
    [firebaseUser]
  );

  const persistConnectorUpdate = useCallback(
    async (
      platform: SourcePlatform,
      updater: (current: DataSourceConnector) => DataSourceConnector
    ) => {
      let updatedConnector: DataSourceConnector | null = null;
      setConnectors((prev) =>
        prev.map((c) => {
          if (c.platform !== platform) return c;
          updatedConnector = updater(c);
          return updatedConnector;
        })
      );
      if (firebaseUser && updatedConnector) {
        try {
          await upsertUserConnector(firebaseUser.uid, updatedConnector);
        } catch {
          // Non-fatal
        }
      }
    },
    [firebaseUser]
  );

  const handleGoogleSignIn = useCallback(async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      const { user, accessToken } = await signInWithGoogleWorkspace(false);
      const tokenPresent = Boolean(accessToken);
      setFirebaseUser(user);
      setHasGoogleToken(tokenPresent);
      await hydrateUserWorkspace(user, tokenPresent);

      // Persist Gmail & Drive connected status when OAuth token was granted
      if (tokenPresent) {
        const currentConnectors = await loadUserConnectors(
          user.uid,
          user.email || undefined,
          true
        );
        for (const conn of currentConnectors) {
          if (conn.platform === "Gmail" || conn.platform === "Google Drive") {
            await upsertUserConnector(user.uid, {
              ...conn,
              status: "Connected",
              accountLabel: user.email || conn.accountLabel,
            });
          }
        }
        await addUserActivityEvent(user.uid, {
          type: "permission",
          title: "Signed in with Google",
          detail: `Connected read-only Gmail and Google Drive scopes for ${user.email || "Google Account"}.`,
        });
      }
    } catch (err: unknown) {
      const parsed = parseFirebaseAuthError(err);
      setAuthError(parsed);
      throw err;
    } finally {
      setSigningIn(false);
    }
  }, [hydrateUserWorkspace]);

  const handleAuthorizeGoogleWorkspace = useCallback(async () => {
    const { user, accessToken } = await signInWithGoogleWorkspace(true);
    if (!accessToken) {
      throw new Error(
        "Google did not return a read-only access token. Please accept the Gmail & Drive permissions in the popup."
      );
    }
    setFirebaseUser(user);
    setHasGoogleToken(true);

    let driveFolders: Array<{ id: string; name: string }> = [];
    try {
      driveFolders = await fetchRealDriveFolders(accessToken);
    } catch {
      driveFolders = [];
    }

    await persistConnectorUpdate("Gmail", (c) => ({
      ...c,
      status: "Connected",
      accountLabel: user.email || c.accountLabel,
    }));
    await persistConnectorUpdate("Google Drive", (c) => ({
      ...c,
      status: "Connected",
      accountLabel: user.email || c.accountLabel,
      availableFolders: driveFolders.length > 0 ? driveFolders : c.availableFolders,
    }));

    await recordActivity({
      type: "permission",
      title: "Authorized live Gmail & Google Drive access",
      detail: `Read-only OAuth token refreshed in memory (${driveFolders.length} Drive folders discovered).`,
      sourcePlatform: "Google Drive",
    });
  }, [persistConnectorUpdate, recordActivity]);

  const handleSignOut = useCallback(async () => {
    await signOutFirebase();
    setFirebaseUser(null);
    setProfile(null);
    setHasGoogleToken(false);
    setItems([]);
    setActivity([]);
    setSearchResult(null);
    setSearchQuery("");
    setSelectedItemId(null);
  }, []);

  const handleDismissOnboarding = useCallback(async () => {
    setShowOnboardingBanner(false);
    setActiveNav("search");
    if (firebaseUser) {
      setProfile((prev) =>
        prev ? { ...prev, onboardingCompleted: true } : prev
      );
      try {
        await updateUserProfileSettings(firebaseUser.uid, {
          onboardingCompleted: true,
        });
      } catch {
        // Non-fatal
      }
    }
  }, [firebaseUser]);

  const handleUpdateSettings = useCallback(
    (patch: Partial<WorkspaceSettings>) => {
      setSettings((prev) => {
        const next = { ...prev, ...patch };
        if (patch.defaultViewMode) {
          setViewMode(patch.defaultViewMode);
        }
        return next;
      });
      if (firebaseUser) {
        void updateUserProfileSettings(firebaseUser.uid, patch).catch(() => {
          // Non-fatal
        });
      }
    },
    [firebaseUser]
  );

  const upsertJob = useCallback((job: IndexingJob) => {
    setJobs((prev) => {
      const idx = prev.findIndex((j) => j.id === job.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = job;
        return copy;
      }
      return [job, ...prev].slice(0, 30);
    });
  }, []);

  const indexSinglePayload = useCallback(
    async (params: {
      fileName: string;
      filePath: string;
      mimeType: string;
      sourcePlatform: SourcePlatform;
      base64Data?: string;
      textContent?: string;
      previewImageUrl?: string;
      externalId?: string;
      externalUrl?: string;
      fileSizeBytes?: number;
      fileModifiedDate?: string;
    }): Promise<IndexedItem | null> => {
      if (!firebaseUser) return null;

      const jobId = `job_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const startedAt = new Date().toISOString();

      upsertJob({
        id: jobId,
        fileName: params.fileName,
        sourcePlatform: params.sourcePlatform,
        stage: "Running OCR & vision",
        progress: 38,
        startedAt,
      });

      try {
        const aiResult = await apiIndexFile({
          fileName: params.fileName,
          mimeType: params.mimeType,
          base64Data: params.base64Data,
          textContent: params.textContent,
          url: params.externalUrl,
          sourcePlatform: params.sourcePlatform,
          fileModifiedDate: params.fileModifiedDate,
        });

        upsertJob({
          id: jobId,
          fileName: params.fileName,
          sourcePlatform: params.sourcePlatform,
          stage: "Saving to cloud memory",
          progress: 78,
          startedAt,
        });

        const thumbnailDataUrl = params.previewImageUrl
          ? await createCloudThumbnail(params.previewImageUrl)
          : undefined;

        const docId = params.externalId
          ? sanitizeId(params.externalId)
          : sanitizeId(`item_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);

        const newItem: IndexedItem = {
          id: docId,
          ownerId: firebaseUser.uid,
          title: aiResult.title,
          category: aiResult.category,
          extractedText: aiResult.extractedText,
          visualSummary: aiResult.visualSummary,
          visualAttributes: aiResult.visualAttributes || "",
          tags: aiResult.tags,
          inferredDate: aiResult.inferredDate,
          indexedAt: new Date().toISOString(),
          sourcePlatform: params.sourcePlatform,
          fileName: params.fileName,
          filePath: params.filePath,
          mimeType: params.mimeType,
          fileSizeBytes: params.fileSizeBytes,
          externalId: params.externalId,
          externalUrl: params.externalUrl,
          thumbnailDataUrl,
          previewImageUrl: params.previewImageUrl || thumbnailDataUrl,
        };

        const savedItem = await saveUserIndexedItem(firebaseUser.uid, newItem);

        setItems((prev) => {
          const withoutDup = prev.filter((i) => i.id !== savedItem.id);
          return [savedItem, ...withoutDup];
        });

        upsertJob({
          id: jobId,
          fileName: params.fileName,
          sourcePlatform: params.sourcePlatform,
          stage: "Indexed",
          progress: 100,
          indexedItemId: savedItem.id,
          startedAt,
        });

        await recordActivity({
          type: "index",
          title: `Indexed "${savedItem.title}"`,
          detail: `${savedItem.category} from ${params.sourcePlatform} · ${savedItem.tags.slice(0, 4).join(", ")}`,
          sourcePlatform: params.sourcePlatform,
        });

        return savedItem;
      } catch (err: unknown) {
        upsertJob({
          id: jobId,
          fileName: params.fileName,
          sourcePlatform: params.sourcePlatform,
          stage: "Error",
          progress: 100,
          error: err instanceof Error ? err.message : "Failed to analyze file",
          startedAt,
        });
        return null;
      }
    },
    [firebaseUser, recordActivity, upsertJob]
  );

  // Index real uploaded files from Device Gallery, Local Storage, WhatsApp media, or .eml
  const handleIndexFiles = useCallback(
    async (files: File[], platform: SourcePlatform, folderPrefix?: string) => {
      if (!firebaseUser || files.length === 0) return;
      const nowIso = new Date().toISOString();

      for (const file of files) {
        const mimeType = inferMimeType(file);
        const fileModifiedDate = new Date(file.lastModified || Date.now())
          .toISOString()
          .slice(0, 10);

        const jobId = `job_read_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        upsertJob({
          id: jobId,
          fileName: file.name,
          sourcePlatform: platform,
          stage: "Reading file",
          progress: 15,
          startedAt: nowIso,
        });

        try {
          if (file.size > 10 * 1024 * 1024) {
            throw new Error("File exceeds the 10MB analysis limit.");
          }

          let base64Data: string | undefined;
          let textContent: string | undefined;
          let previewImageUrl: string | undefined;

          if (mimeType.startsWith("image/") || mimeType === "application/pdf") {
            const dataUrl = await readFileAsDataUrl(file);
            base64Data = dataUrl;
            if (mimeType.startsWith("image/")) {
              previewImageUrl = dataUrl;
            }
          } else {
            textContent = await readFileAsText(file);
          }

          // Remove the temporary reading placeholder job before indexSinglePayload creates its job
          setJobs((prev) => prev.filter((j) => j.id !== jobId));

          const relPath =
            folderPrefix
              ? `${folderPrefix} / ${file.name}`
              : (file as File & { webkitRelativePath?: string }).webkitRelativePath ||
                `${platform} / ${file.name}`;

          await indexSinglePayload({
            fileName: file.name,
            filePath: relPath,
            mimeType,
            sourcePlatform: platform,
            base64Data,
            textContent,
            previewImageUrl,
            fileSizeBytes: file.size,
            fileModifiedDate,
          });
        } catch (err: unknown) {
          upsertJob({
            id: jobId,
            fileName: file.name,
            sourcePlatform: platform,
            stage: "Error",
            progress: 100,
            error: err instanceof Error ? err.message : "Could not read file",
            startedAt: nowIso,
          });
        }
      }

      await persistConnectorUpdate(platform, (c) => ({
        ...c,
        status: "Connected",
        lastSyncedAt: new Date().toISOString(),
      }));
    },
    [firebaseUser, indexSinglePayload, persistConnectorUpdate, upsertJob]
  );

  // Import real WhatsApp "Export Chat (Include Media)" .zip archive
  const handleImportWhatsAppZip = useCallback(
    async (zipFile: File) => {
      if (!firebaseUser) return;
      const extracted = await extractWhatsAppZip(zipFile, 25);
      if (extracted.length === 0) {
        throw new Error(
          "No supported photos, PDFs, or _chat.txt messages were found inside that .zip archive."
        );
      }

      for (const entry of extracted) {
        const mimeType = inferMimeType(entry.file);
        const fileModifiedDate = new Date(entry.file.lastModified || Date.now())
          .toISOString()
          .slice(0, 10);

        let base64Data: string | undefined;
        let textContent: string | undefined;
        let previewImageUrl: string | undefined;

        if (mimeType.startsWith("image/") || mimeType === "application/pdf") {
          const dataUrl = await readFileAsDataUrl(entry.file);
          base64Data = dataUrl;
          if (mimeType.startsWith("image/")) {
            previewImageUrl = dataUrl;
          }
        } else {
          textContent = await readFileAsText(entry.file);
        }

        await indexSinglePayload({
          fileName: entry.file.name,
          filePath: entry.relativePath,
          mimeType,
          sourcePlatform: "WhatsApp",
          base64Data,
          textContent,
          previewImageUrl,
          fileSizeBytes: entry.file.size,
          fileModifiedDate,
        });
      }

      await persistConnectorUpdate("WhatsApp", (c) => ({
        ...c,
        status: "Connected",
        lastSyncedAt: new Date().toISOString(),
      }));

      await recordActivity({
        type: "sync",
        title: `Imported WhatsApp archive "${zipFile.name}"`,
        detail: `Extracted and indexed ${extracted.length} chat and media items into your private memory.`,
        sourcePlatform: "WhatsApp",
      });
    },
    [firebaseUser, indexSinglePayload, persistConnectorUpdate, recordActivity]
  );

  // Index a public web URL
  const handleIndexUrl = useCallback(
    async (url: string) => {
      if (!firebaseUser) return;
      const fetched = await apiFetchLink(url);
      await indexSinglePayload({
        fileName: `${fetched.title.slice(0, 60)}.url`,
        filePath: fetched.url,
        mimeType: "text/html",
        sourcePlatform: "Web Links",
        textContent: `Title: ${fetched.title}\nDescription: ${fetched.description}\n\n${fetched.textContent}`,
        externalUrl: fetched.url,
        fileSizeBytes: new Blob([fetched.textContent]).size,
        fileModifiedDate: new Date().toISOString().slice(0, 10),
      });

      await persistConnectorUpdate("Web Links", (c) => ({
        ...c,
        status: "Connected",
        lastSyncedAt: new Date().toISOString(),
      }));
    },
    [firebaseUser, indexSinglePayload, persistConnectorUpdate]
  );

  // Index a pasted email or note snippet
  const handleIndexTextSnippet = useCallback(
    async (
      title: string,
      text: string,
      platform: SourcePlatform,
      mimeType = "text/plain"
    ) => {
      if (!firebaseUser) return;
      await indexSinglePayload({
        fileName: `${title.replace(/[^\w\s-]/g, "").slice(0, 50) || "snippet"}.txt`,
        filePath: `${platform} / Pasted Note`,
        mimeType,
        sourcePlatform: platform,
        textContent: `Subject: ${title}\n\n${text}`,
        fileSizeBytes: new Blob([text]).size,
        fileModifiedDate: new Date().toISOString().slice(0, 10),
      });

      await persistConnectorUpdate(platform, (c) => ({
        ...c,
        status: "Connected",
        lastSyncedAt: new Date().toISOString(),
      }));
    },
    [firebaseUser, indexSinglePayload, persistConnectorUpdate]
  );

  // Sync live Gmail or Google Drive via real Google APIs
  const handleSyncSource = useCallback(
    async (platform: SourcePlatform) => {
      if (!firebaseUser) return;

      if (platform !== "Gmail" && platform !== "Google Drive") {
        await persistConnectorUpdate(platform, (c) => ({
          ...c,
          lastSyncedAt: new Date().toISOString(),
        }));
        return;
      }

      let token = getWorkspaceAccessToken();
      if (!token) {
        await handleAuthorizeGoogleWorkspace();
        token = getWorkspaceAccessToken();
      }
      if (!token) {
        throw new Error(
          `Please grant read-only ${platform} access in the Google popup to sync your real data.`
        );
      }

      setConnectors((prev) =>
        prev.map((c) => (c.platform === platform ? { ...c, status: "Syncing" } : c))
      );

      try {
        const existingExternalIds = new Set(
          itemsRef.current
            .map((item) => item.externalId)
            .filter((id): id is string => Boolean(id))
        );

        let remoteFiles: SyncedRemoteFile[] = [];
        if (platform === "Gmail") {
          remoteFiles = await fetchRealGmailItems(token, existingExternalIds, 12);
        } else {
          const driveConnector = connectorsRef.current.find(
            (c) => c.platform === "Google Drive"
          );
          if (!driveConnector?.availableFolders?.length) {
            const folders = await fetchRealDriveFolders(token);
            setConnectors((prev) =>
              prev.map((c) =>
                c.platform === "Google Drive"
                  ? { ...c, availableFolders: folders }
                  : c
              )
            );
          }
          const selectedFolders = driveConnector?.selectedFolders || [];
          remoteFiles = await fetchRealDriveItems(
            token,
            existingExternalIds,
            selectedFolders,
            12
          );
        }

        let indexedCount = 0;
        for (const remote of remoteFiles) {
          const saved = await indexSinglePayload({
            fileName: remote.fileName,
            filePath: remote.filePath,
            mimeType: remote.mimeType,
            sourcePlatform: remote.sourcePlatform,
            base64Data: remote.base64Data,
            textContent: remote.textContent,
            previewImageUrl: remote.previewImageUrl,
            externalId: remote.externalId,
            externalUrl: remote.externalUrl,
            fileSizeBytes: remote.fileSizeBytes,
            fileModifiedDate: remote.fileModifiedDate,
          });
          if (saved) indexedCount += 1;
        }

        await persistConnectorUpdate(platform, (c) => ({
          ...c,
          status: "Connected",
          lastSyncedAt: new Date().toISOString(),
        }));

        await recordActivity({
          type: "sync",
          title: `Synced ${platform}`,
          detail:
            indexedCount > 0
              ? `Analyzed and added ${indexedCount} new ${indexedCount === 1 ? "item" : "items"} from your live ${platform} account.`
              : `Checked ${platform} — all recent items are already indexed.`,
          sourcePlatform: platform,
        });
      } catch (err: unknown) {
        if (err instanceof Error && err.message === "AUTH_EXPIRED") {
          clearWorkspaceAccessToken();
          setHasGoogleToken(false);
          await persistConnectorUpdate(platform, (c) => ({
            ...c,
            status: "Permission Required",
          }));
          throw new Error(
            `Your ${platform} session token expired. Click "Connect Google Access" to refresh read-only permissions.`
          );
        }

        await persistConnectorUpdate(platform, (c) => ({
          ...c,
          status: hasGoogleToken ? "Connected" : "Permission Required",
        }));
        throw err;
      }
    },
    [
      firebaseUser,
      handleAuthorizeGoogleWorkspace,
      hasGoogleToken,
      indexSinglePayload,
      persistConnectorUpdate,
      recordActivity,
    ]
  );

  const handleToggleConnection = useCallback(
    (platform: SourcePlatform, connect: boolean) => {
      if (connect && (platform === "Gmail" || platform === "Google Drive")) {
        void handleAuthorizeGoogleWorkspace();
        return;
      }

      if (!connect && (platform === "Gmail" || platform === "Google Drive")) {
        clearWorkspaceAccessToken();
        setHasGoogleToken(false);
      }

      void persistConnectorUpdate(platform, (c) => ({
        ...c,
        status: connect ? "Connected" : "Permission Required",
      }));

      void recordActivity({
        type: "permission",
        title: `${connect ? "Enabled" : "Revoked"} ${platform} access`,
        detail: connect
          ? `Read-only indexing enabled for ${platform}.`
          : `Live access paused for ${platform}. Existing indexed items remain until you delete them.`,
        sourcePlatform: platform,
      });
    },
    [handleAuthorizeGoogleWorkspace, persistConnectorUpdate, recordActivity]
  );

  const handleUpdateDriveFolders = useCallback(
    (folderIds: string[]) => {
      void persistConnectorUpdate("Google Drive", (c) => ({
        ...c,
        selectedFolders: folderIds,
      }));
    },
    [persistConnectorUpdate]
  );

  const handleRunSearch = useCallback(
    async (q: string) => {
      const cleaned = q.trim();
      if (!cleaned) return;
      setSearchQuery(cleaned);
      setSearching(true);
      setSearchError(null);
      try {
        const result = await apiSemanticSearch(cleaned, itemsRef.current);
        setSearchResult(result);
        await recordActivity({
          type: "search",
          title: `Searched: "${cleaned.slice(0, 70)}"`,
          detail: `Returned ${result.matches.length} semantic ${result.matches.length === 1 ? "match" : "matches"} across ${itemsRef.current.length} indexed items.`,
        });
      } catch (err: unknown) {
        setSearchError(
          err instanceof Error
            ? err.message
            : "Search request failed. Please try again."
        );
      } finally {
        setSearching(false);
      }
    },
    [recordActivity]
  );

  const handleDeleteItem = useCallback(
    async (itemId: string) => {
      if (!firebaseUser) return;
      const target = itemsRef.current.find((i) => i.id === itemId);
      setItems((prev) => prev.filter((i) => i.id !== itemId));
      setSearchResult((prev) =>
        prev
          ? {
              ...prev,
              matches: prev.matches.filter((m) => m.id !== itemId),
              citedItemIds: prev.citedItemIds.filter((id) => id !== itemId),
            }
          : null
      );
      await deleteUserIndexedItem(firebaseUser.uid, itemId);
      if (target) {
        await recordActivity({
          type: "privacy",
          title: `Removed "${target.title}"`,
          detail: `Deleted item permanently from your private Cloud Firestore index.`,
          sourcePlatform: target.sourcePlatform,
        });
      }
    },
    [firebaseUser, recordActivity]
  );

  const handlePurgeIndex = useCallback(async () => {
    if (!firebaseUser) return;
    const allIds = itemsRef.current.map((i) => i.id);
    await purgeAllUserItems(firebaseUser.uid, allIds);
    setItems([]);
    setSearchResult(null);
    setSelectedItemId(null);
    await recordActivity({
      type: "privacy",
      title: "Purged private cloud index",
      detail: `Deleted all ${allIds.length} indexed items from Cloud Firestore and local device cache.`,
    });
  }, [firebaseUser, recordActivity]);

  const handleClearActivity = useCallback(async () => {
    if (!firebaseUser) return;
    const ids = activity.map((a) => a.id);
    setActivity([]);
    if (ids.length > 0) {
      await clearUserActivityEvents(firebaseUser.uid, ids);
    }
  }, [activity, firebaseUser]);

  const selectedItem = useMemo(
    () => items.find((i) => i.id === selectedItemId) || null,
    [items, selectedItemId]
  );

  const selectedMatchInfo = useMemo(
    () =>
      selectedItemId && searchResult
        ? searchResult.matches.find((m) => m.id === selectedItemId)
        : undefined,
    [selectedItemId, searchResult]
  );

  const connectedSourceCount = useMemo(
    () => connectors.filter((c) => c.status === "Connected").length,
    [connectors]
  );

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-slate-900 dark:bg-[#0B0F17] dark:text-slate-100">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white">
            <Loader2 className="h-5 w-5 animate-spin" />
          </div>
          <p className="font-display text-sm font-semibold">
            Loading your FindIt AI memory...
          </p>
        </div>
      </div>
    );
  }

  if (!firebaseUser || !profile) {
    return (
      <>
        <AuthScreen
          theme={settings.theme}
          signingIn={signingIn}
          authError={authError}
          onToggleTheme={() =>
            handleUpdateSettings({
              theme: settings.theme === "dark" ? "light" : "dark",
            })
          }
          onGoogleSignIn={handleGoogleSignIn}
        />
        <OfflineIndicator />
      </>
    );
  }

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-[#0B0F17] dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-200 bg-white dark:border-slate-800/80 dark:bg-[#0D121D] lg:flex">
        <div className="flex h-16 items-center gap-2.5 border-b border-slate-200 px-5 dark:border-slate-800/80">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
            <Search className="h-4 w-4" />
          </div>
          <span className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-white">
            FindIt AI
          </span>
        </div>

        <nav className="flex-1 space-y-1 p-3" aria-label="Primary navigation">
          {NAV_ITEMS.map((nav) => {
            const Icon = nav.icon;
            const active = activeNav === nav.id;
            return (
              <button
                key={nav.id}
                type="button"
                onClick={() => setActiveNav(nav.id)}
                className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors ${
                  active
                    ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-slate-100"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4 shrink-0" />
                  {nav.label}
                </span>
                {nav.id === "sources" && (
                  <span className="font-mono text-[11px] tabular-nums text-slate-400">
                    {connectedSourceCount}/{connectors.length}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Sidebar Memory Meter & User */}
        <div className="space-y-3 border-t border-slate-200 p-4 dark:border-slate-800/80">
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-slate-800 dark:bg-[#0B0F17]">
            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
              <span>Cloud Memory</span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums dark:text-white">
                {items.length} items
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setActiveNav("settings")}
            className="flex w-full items-center gap-2.5 rounded-lg p-1.5 text-left transition-colors hover:bg-slate-100 dark:hover:bg-slate-800/60"
          >
            {profile.photoURL ? (
              <img
                src={profile.photoURL}
                alt={profile.displayName}
                referrerPolicy="no-referrer"
                className="h-8 w-8 rounded-full object-cover shrink-0"
              />
            ) : (
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
                {profile.avatarInitials}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                {profile.displayName}
              </p>
              <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                {profile.email}
              </p>
            </div>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer Navigation */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex bg-black/60 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-64 flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0D121D]"
          >
            <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5 dark:border-slate-800">
              <span className="font-display text-base font-bold text-slate-900 dark:text-white">
                FindIt AI
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 p-3">
              {NAV_ITEMS.map((nav) => {
                const Icon = nav.icon;
                const active = activeNav === nav.id;
                return (
                  <button
                    key={nav.id}
                    type="button"
                    onClick={() => {
                      setActiveNav(nav.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm font-medium ${
                      active
                        ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300"
                        : "text-slate-600 dark:text-slate-400"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {nav.label}
                  </button>
                );
              })}
            </nav>
          </div>
        </div>
      )}

      {/* Main Content Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Utility Header */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/90 px-4 backdrop-blur-md dark:border-slate-800/80 dark:bg-[#0B0F17]/90 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                {NAV_ITEMS.find((n) => n.id === activeNav)?.label}
              </span>
              <span aria-hidden="true" className="hidden sm:inline">
                ·
              </span>
              <span className="hidden font-mono tabular-nums sm:inline">
                {items.length} indexed
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <PWAInstallButton />

            <button
              type="button"
              onClick={() =>
                handleUpdateSettings({
                  theme: settings.theme === "dark" ? "light" : "dark",
                })
              }
              aria-label="Toggle theme"
              className="rounded-lg border border-slate-200 p-2 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              {settings.theme === "dark" ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setQuickAddOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap transition-colors hover:bg-indigo-500"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Files
            </button>

            <GoogleAccountMenu
              profile={profile}
              hasGoogleToken={hasGoogleToken}
              indexedCount={items.length}
              onSwitchAccount={handleGoogleSignIn}
              onReconnectGoogle={handleAuthorizeGoogleWorkspace}
              onOpenSources={() => setActiveNav("sources")}
              onOpenSettings={() => setActiveNav("settings")}
              onSignOut={handleSignOut}
            />
          </div>
        </header>

        {/* Active Workspace View */}
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {activeNav === "search" && (
            <SearchWorkspaceView
              items={items}
              loadingItems={loadingItems}
              query={searchQuery}
              onQueryChange={setSearchQuery}
              searchResult={searchResult}
              searching={searching}
              searchError={searchError}
              voiceLanguage={settings.voiceLanguage}
              viewMode={viewMode}
              onViewModeChange={setViewMode}
              onRunSearch={handleRunSearch}
              onClearSearch={() => {
                setSearchQuery("");
                setSearchResult(null);
                setSearchError(null);
              }}
              onSelectItem={(item) => setSelectedItemId(item.id)}
              onOpenQuickAdd={() => setQuickAddOpen(true)}
              onOpenSources={() => setActiveNav("sources")}
            />
          )}

          {activeNav === "sources" && (
            <SourcesHubView
              connectors={connectors}
              items={items}
              hasGoogleToken={hasGoogleToken}
              showOnboardingBanner={showOnboardingBanner}
              onDismissOnboarding={() => void handleDismissOnboarding()}
              onAuthorizeGoogleWorkspace={handleAuthorizeGoogleWorkspace}
              onIndexFiles={handleIndexFiles}
              onImportWhatsAppZip={handleImportWhatsAppZip}
              onIndexUrl={handleIndexUrl}
              onIndexTextSnippet={handleIndexTextSnippet}
              onSyncSource={handleSyncSource}
              onToggleConnection={handleToggleConnection}
              onUpdateDriveFolders={handleUpdateDriveFolders}
            />
          )}

          {activeNav === "collections" && (
            <CollectionsView
              items={items}
              onSelectItem={(item) => setSelectedItemId(item.id)}
            />
          )}

          {activeNav === "activity" && (
            <ActivityLogView
              events={activity}
              onClearEvents={() => void handleClearActivity()}
            />
          )}

          {activeNav === "settings" && (
            <SettingsView
              profile={profile}
              settings={settings}
              items={items}
              onUpdateSettings={handleUpdateSettings}
              onPurgeIndex={handlePurgeIndex}
              onSignOut={handleSignOut}
            />
          )}
        </main>
      </div>

      {/* Drawers & Modals */}
      <ItemPreviewDrawer
        item={selectedItem}
        matchInfo={selectedMatchInfo}
        highlightQuery={searchResult ? searchQuery : undefined}
        onClose={() => setSelectedItemId(null)}
        onDelete={(id) => void handleDeleteItem(id)}
      />

      <IndexingProgressDrawer
        jobs={jobs}
        onSelectIndexedItem={(id) => setSelectedItemId(id)}
        onClearFinished={() =>
          setJobs((prev) =>
            prev.filter((j) => j.stage !== "Indexed" && j.stage !== "Error")
          )
        }
      />

      <QuickAddModal
        open={quickAddOpen}
        onClose={() => setQuickAddOpen(false)}
        onIndexFiles={handleIndexFiles}
        onImportWhatsAppZip={handleImportWhatsAppZip}
        onIndexUrl={handleIndexUrl}
      />

      <OfflineIndicator />
    </div>
  );
}
