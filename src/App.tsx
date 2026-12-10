import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  FolderKanban,
  HardDrive,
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
  UserSession,
  WorkspaceSettings,
} from "./types/findit";
import {
  deleteIndexedItemById,
  loadActivityLog,
  loadConnectors,
  loadIndexedItems,
  loadSession,
  loadSettings,
  resetDemoWorkspace,
  saveActivityLog,
  saveAllIndexedItems,
  saveConnectors,
  saveSession,
  saveSettings,
  upsertIndexedItem,
} from "./lib/storage";
import {
  apiFetchLink,
  apiIndexFile,
  apiSemanticSearch,
  inferMimeType,
  readFileAsDataUrl,
  readFileAsText,
} from "./lib/api";
import { SAMPLE_SYNC_GMAIL_THREAD } from "./data/sampleData";
import { AuthScreen } from "./components/AuthScreen";
import { SearchWorkspaceView } from "./components/SearchWorkspaceView";
import { SourcesHubView } from "./components/SourcesHubView";
import { CollectionsView } from "./components/CollectionsView";
import { ActivityLogView } from "./components/ActivityLogView";
import { SettingsView } from "./components/SettingsView";
import { ItemPreviewDrawer } from "./components/ItemPreviewDrawer";
import { IndexingProgressDrawer } from "./components/IndexingProgressDrawer";
import { QuickAddModal } from "./components/QuickAddModal";

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  icon: typeof Search;
}> = [
  { id: "search", label: "Search", icon: Search },
  { id: "sources", label: "Sources & Permissions", icon: HardDrive },
  { id: "collections", label: "Smart Collections", icon: FolderKanban },
  { id: "activity", label: "Activity & Privacy", icon: Activity },
  { id: "settings", label: "Settings", icon: Settings },
];

export default function App() {
  const [session, setSession] = useState<UserSession | null>(() => loadSession());
  const [settings, setSettings] = useState<WorkspaceSettings>(() => loadSettings());
  const [activeNav, setActiveNav] = useState<NavSection>("search");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [items, setItems] = useState<IndexedItem[]>([]);
  const [connectors, setConnectors] = useState<DataSourceConnector[]>(() =>
    loadConnectors()
  );
  const [activityLog, setActivityLog] = useState<ActivityEvent[]>(() =>
    loadActivityLog()
  );

  // Search state
  const [query, setQuery] = useState("");
  const [searchResult, setSearchResult] = useState<SemanticSearchResponse | null>(
    null
  );
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  // Drawers & Modals
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [indexingJobs, setIndexingJobs] = useState<IndexingJob[]>([]);
  const [quickAddOpen, setQuickAddOpen] = useState(false);

  // Sync Tailwind dark mode class with settings
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    saveSettings(settings);
  }, [settings]);

  // Load persisted items from IndexedDB
  useEffect(() => {
    let mounted = true;
    void loadIndexedItems().then((loaded) => {
      if (mounted) setItems(loaded);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const appendActivity = useCallback(
    (entry: Omit<ActivityEvent, "id" | "timestamp">) => {
      setActivityLog((prev) => {
        const next: ActivityEvent[] = [
          {
            ...entry,
            id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            timestamp: new Date().toISOString(),
          },
          ...prev,
        ].slice(0, 200);
        saveActivityLog(next);
        return next;
      });
    },
    []
  );

  const updateJob = useCallback((jobId: string, patch: Partial<IndexingJob>) => {
    setIndexingJobs((prev) =>
      prev.map((j) => (j.id === jobId ? { ...j, ...patch } : j))
    );
  }, []);

  const handleToggleTheme = () => {
    setSettings((prev) => ({
      ...prev,
      theme: prev.theme === "dark" ? "light" : "dark",
    }));
  };

  const handleAuthenticated = (nextSession: UserSession, isNewUser: boolean) => {
    setSession(nextSession);
    saveSession(nextSession);
    setActiveNav(isNewUser || !nextSession.onboardingCompleted ? "sources" : "search");
    appendActivity({
      type: "permission",
      title: `Signed in as ${nextSession.name}`,
      detail: `Started session via ${nextSession.provider === "demo" ? "Instant Demo Workspace" : nextSession.provider}.`,
    });
  };

  const handleDismissOnboarding = () => {
    if (!session) return;
    const updated = { ...session, onboardingCompleted: true };
    setSession(updated);
    saveSession(updated);
    setActiveNav("search");
  };

  const handleSignOut = () => {
    saveSession(null);
    setSession(null);
    setSearchResult(null);
    setQuery("");
    setSelectedItemId(null);
  };

  const handleRunSearch = async (searchQuery: string) => {
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      setSearchResult(null);
      setSearchError(null);
      return;
    }

    setSearching(true);
    setSearchError(null);
    try {
      const result = await apiSemanticSearch(trimmed, items);
      setSearchResult(result);
      appendActivity({
        type: "search",
        title: `Semantic search executed`,
        detail: `Query: "${trimmed}" — ${result.matches.length} ranked ${result.matches.length === 1 ? "match" : "matches"}.`,
      });
    } catch (err: unknown) {
      setSearchError(
        err instanceof Error
          ? err.message
          : "Unable to complete semantic search."
      );
    } finally {
      setSearching(false);
    }
  };

  const handleClearSearch = () => {
    setQuery("");
    setSearchResult(null);
    setSearchError(null);
  };

  const handleIndexFiles = async (
    files: File[],
    platform: SourcePlatform,
    folderPrefix?: string
  ) => {
    for (const file of files) {
      const jobId = `job-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setIndexingJobs((prev) => [
        {
          id: jobId,
          fileName: file.name,
          sourcePlatform: platform,
          stage: "Reading file",
          progress: 20,
          startedAt: new Date().toISOString(),
        },
        ...prev,
      ]);

      try {
        const mimeType = inferMimeType(file);
        const isBinary =
          mimeType.startsWith("image/") || mimeType === "application/pdf";

        let base64Data: string | undefined;
        let textContent: string | undefined;
        let previewImageUrl: string | undefined;

        if (isBinary) {
          const dataUrl = await readFileAsDataUrl(file);
          base64Data = dataUrl;
          if (mimeType.startsWith("image/")) {
            previewImageUrl = dataUrl;
          }
        } else {
          textContent = await readFileAsText(file);
        }

        updateJob(jobId, { stage: "Running OCR & vision", progress: 55 });

        const modifiedDate = file.lastModified
          ? new Date(file.lastModified).toISOString().slice(0, 10)
          : new Date().toISOString().slice(0, 10);

        const metadata = await apiIndexFile({
          fileName: file.name,
          mimeType,
          base64Data,
          textContent,
          sourcePlatform: platform,
          fileModifiedDate: modifiedDate,
        });

        updateJob(jobId, { stage: "Extracting semantic context", progress: 85 });

        const newItem: IndexedItem = {
          id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          title: metadata.title,
          category: metadata.category,
          extractedText: metadata.extractedText,
          visualSummary: metadata.visualSummary,
          tags: metadata.tags,
          inferredDate: metadata.inferredDate,
          indexedAt: new Date().toISOString(),
          sourcePlatform: platform,
          fileName: file.name,
          filePath: folderPrefix
            ? `${folderPrefix} / ${file.name}`
            : `${platform} / Uploaded / ${file.name}`,
          mimeType,
          fileSizeBytes: file.size,
          previewImageUrl,
        };

        await upsertIndexedItem(newItem);
        setItems((prev) => [newItem, ...prev]);

        setConnectors((prev) => {
          const next = prev.map((c) =>
            c.platform === platform
              ? { ...c, lastSyncedAt: new Date().toISOString() }
              : c
          );
          saveConnectors(next);
          return next;
        });

        updateJob(jobId, {
          stage: "Indexed",
          progress: 100,
          indexedItemId: newItem.id,
        });

        appendActivity({
          type: "index",
          title: `Indexed "${newItem.title}"`,
          detail: `Extracted ${newItem.extractedText.length} characters and ${newItem.tags.length} semantic tags via Gemini.`,
          sourcePlatform: platform,
        });
      } catch (err: unknown) {
        updateJob(jobId, {
          stage: "Error",
          progress: 100,
          error: err instanceof Error ? err.message : "Indexing failed.",
        });
      }
    }
  };

  const handleIndexUrl = async (url: string) => {
    const jobId = `job-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    let displayHost = url;
    try {
      displayHost = new URL(url).hostname.replace(/^www\./, "");
    } catch {
      // Keep raw
    }

    setIndexingJobs((prev) => [
      {
        id: jobId,
        fileName: displayHost,
        sourcePlatform: "Web Links",
        stage: "Reading file",
        progress: 25,
        startedAt: new Date().toISOString(),
      },
      ...prev,
    ]);

    try {
      const fetched = await apiFetchLink(url);
      updateJob(jobId, { stage: "Extracting semantic context", progress: 65 });

      const metadata = await apiIndexFile({
        fileName: fetched.title || displayHost,
        mimeType: "text/html",
        textContent: `Title: ${fetched.title}\nDescription: ${fetched.description}\n\n${fetched.textContent}`,
        url: fetched.url,
        sourcePlatform: "Web Links",
      });

      const newItem: IndexedItem = {
        id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        title: metadata.title || fetched.title,
        category: "Saved Link",
        extractedText: metadata.extractedText || fetched.textContent.slice(0, 4000),
        visualSummary: metadata.visualSummary,
        tags: metadata.tags,
        inferredDate: metadata.inferredDate,
        indexedAt: new Date().toISOString(),
        sourcePlatform: "Web Links",
        fileName: displayHost,
        filePath: `Web Links / ${displayHost}`,
        mimeType: "text/html",
        url: fetched.url,
      };

      await upsertIndexedItem(newItem);
      setItems((prev) => [newItem, ...prev]);

      setConnectors((prev) => {
        const next = prev.map((c) =>
          c.platform === "Web Links"
            ? { ...c, lastSyncedAt: new Date().toISOString() }
            : c
        );
        saveConnectors(next);
        return next;
      });

      updateJob(jobId, {
        stage: "Indexed",
        progress: 100,
        indexedItemId: newItem.id,
      });

      appendActivity({
        type: "index",
        title: `Indexed web link "${newItem.title}"`,
        detail: `Fetched and summarized ${fetched.url}.`,
        sourcePlatform: "Web Links",
      });
    } catch (err: unknown) {
      updateJob(jobId, {
        stage: "Error",
        progress: 100,
        error: err instanceof Error ? err.message : "Could not fetch web link.",
      });
      throw err;
    }
  };

  const handleIndexTextSnippet = async (
    title: string,
    text: string,
    platform: SourcePlatform,
    mimeType = "text/plain"
  ) => {
    const jobId = `job-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setIndexingJobs((prev) => [
      {
        id: jobId,
        fileName: title,
        sourcePlatform: platform,
        stage: "Running OCR & vision",
        progress: 45,
        startedAt: new Date().toISOString(),
      },
      ...prev,
    ]);

    try {
      const metadata = await apiIndexFile({
        fileName: title,
        mimeType,
        textContent: text,
        sourcePlatform: platform,
      });

      updateJob(jobId, { stage: "Extracting semantic context", progress: 85 });

      const newItem: IndexedItem = {
        id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        title: metadata.title,
        category: metadata.category,
        extractedText: metadata.extractedText || text,
        visualSummary: metadata.visualSummary,
        tags: metadata.tags,
        inferredDate: metadata.inferredDate,
        indexedAt: new Date().toISOString(),
        sourcePlatform: platform,
        fileName: title,
        filePath: `${platform} / Imported / ${title}`,
        mimeType,
        fileSizeBytes: new Blob([text]).size,
      };

      await upsertIndexedItem(newItem);
      setItems((prev) => [newItem, ...prev]);

      updateJob(jobId, {
        stage: "Indexed",
        progress: 100,
        indexedItemId: newItem.id,
      });

      appendActivity({
        type: "index",
        title: `Indexed "${newItem.title}"`,
        detail: `Imported into ${platform} and enriched with Gemini semantic tags.`,
        sourcePlatform: platform,
      });
    } catch (err: unknown) {
      updateJob(jobId, {
        stage: "Error",
        progress: 100,
        error: err instanceof Error ? err.message : "Failed to index text.",
      });
    }
  };

  const handleSyncSource = async (platform: SourcePlatform) => {
    setConnectors((prev) =>
      prev.map((c) => (c.platform === platform ? { ...c, status: "Syncing" } : c))
    );

    try {
      // If syncing Gmail and the sample hotel receipt hasn't been synced yet, run live Gemini indexing on it!
      if (
        platform === "Gmail" &&
        !items.some((i) => i.fileName === SAMPLE_SYNC_GMAIL_THREAD.fileName)
      ) {
        await handleIndexTextSnippet(
          SAMPLE_SYNC_GMAIL_THREAD.fileName,
          SAMPLE_SYNC_GMAIL_THREAD.textContent,
          "Gmail",
          "message/rfc822"
        );
      } else {
        await new Promise((r) => setTimeout(r, 900));
      }

      setConnectors((prev) => {
        const next = prev.map((c) =>
          c.platform === platform
            ? {
                ...c,
                status: "Connected" as const,
                lastSyncedAt: new Date().toISOString(),
              }
            : c
        );
        saveConnectors(next);
        return next;
      });

      appendActivity({
        type: "sync",
        title: `Synced ${platform}`,
        detail: `Verified read-only scopes and checked for newly modified files.`,
        sourcePlatform: platform,
      });
    } catch {
      setConnectors((prev) => {
        const next = prev.map((c) =>
          c.platform === platform ? { ...c, status: "Connected" as const } : c
        );
        saveConnectors(next);
        return next;
      });
    }
  };

  const handleToggleConnection = (platform: SourcePlatform, connect: boolean) => {
    setConnectors((prev) => {
      const next = prev.map((c) =>
        c.platform === platform
          ? {
              ...c,
              status: connect ? ("Connected" as const) : ("Permission Required" as const),
              lastSyncedAt: connect ? new Date().toISOString() : c.lastSyncedAt,
            }
          : c
      );
      saveConnectors(next);
      return next;
    });

    appendActivity({
      type: "permission",
      title: connect
        ? `Granted read-only access to ${platform}`
        : `Revoked access to ${platform}`,
      detail: connect
        ? `Approved scoped read-only sync for ${platform}.`
        : `Disconnected ${platform}; automatic syncing paused immediately.`,
      sourcePlatform: platform,
    });
  };

  const handleUpdateDriveFolders = (folders: string[]) => {
    setConnectors((prev) => {
      const next = prev.map((c) =>
        c.platform === "Google Drive" ? { ...c, selectedFolders: folders } : c
      );
      saveConnectors(next);
      return next;
    });
    appendActivity({
      type: "permission",
      title: "Updated Google Drive folder scope",
      detail:
        folders.length > 0
          ? `Selective sync folders: ${folders.join(", ")}.`
          : "No folders selected for automatic Drive sync.",
      sourcePlatform: "Google Drive",
    });
  };

  const handleDeleteItem = async (id: string) => {
    const target = items.find((i) => i.id === id);
    await deleteIndexedItemById(id);
    setItems((prev) => prev.filter((i) => i.id !== id));
    if (searchResult) {
      setSearchResult({
        ...searchResult,
        matches: searchResult.matches.filter((m) => m.id !== id),
        citedItemIds: searchResult.citedItemIds.filter((cid) => cid !== id),
      });
    }
    if (target) {
      appendActivity({
        type: "privacy",
        title: `Removed "${target.title}" from index`,
        detail: `Deleted local OCR transcript and semantic record (${target.fileName}).`,
        sourcePlatform: target.sourcePlatform,
      });
    }
  };

  const handleResetDemo = async () => {
    const restored = await resetDemoWorkspace();
    setItems(restored.items);
    setConnectors(restored.connectors);
    setActivityLog(restored.activity);
    setSearchResult(null);
    setQuery("");
  };

  const handlePurgeIndex = async () => {
    await saveAllIndexedItems([]);
    setItems([]);
    setSearchResult(null);
    appendActivity({
      type: "privacy",
      title: "Purged local semantic index",
      detail: "Removed all locally persisted items from browser IndexedDB.",
    });
  };

  const selectedItem = useMemo(
    () => items.find((i) => i.id === selectedItemId) || null,
    [items, selectedItemId]
  );

  const selectedMatchInfo = useMemo(
    () => searchResult?.matches.find((m) => m.id === selectedItemId),
    [searchResult, selectedItemId]
  );

  const currentBreadcrumb = useMemo(() => {
    const found = NAV_ITEMS.find((n) => n.id === activeNav);
    return found ? found.label : "Search";
  }, [activeNav]);

  if (!session) {
    return (
      <AuthScreen
        theme={settings.theme}
        onToggleTheme={handleToggleTheme}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-[#0B0F17] dark:text-slate-100">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Left Sidebar Navigation (260px) */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[260px] flex-col border-r border-slate-200 bg-white transition-transform duration-200 dark:border-slate-800 dark:bg-[#0E1420] lg:static lg:translate-x-0 ${
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5 dark:border-slate-800">
          <button
            type="button"
            onClick={() => {
              setActiveNav("search");
              setMobileMenuOpen(false);
            }}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0"
          >
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600 text-white">
              <Search className="h-3.5 w-3.5" />
            </div>
            <span className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-white">
              FindIt AI
            </span>
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation menu"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Quick Index CTA */}
        <div className="p-4">
          <button
            type="button"
            onClick={() => {
              setQuickAddOpen(true);
              setMobileMenuOpen(false);
            }}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-3.5 py-2.5 text-xs font-semibold text-white whitespace-nowrap transition-colors hover:bg-indigo-500"
          >
            <Plus className="h-4 w-4 shrink-0" />
            Index Files or Link
          </button>
        </div>

        {/* Navigation Links */}
        <nav aria-label="Workspace navigation" className="flex-1 space-y-1 px-3">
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
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium whitespace-nowrap transition-colors ${
                  active
                    ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/70 dark:hover:text-slate-100"
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{nav.label}</span>
                </span>
                {nav.id === "sources" && (
                  <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                    {connectors.filter((c) => c.status === "Connected").length}/{connectors.length}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Sidebar Footer Profile */}
        <div className="border-t border-slate-200 p-4 dark:border-slate-800">
          <button
            type="button"
            onClick={() => {
              setActiveNav("settings");
              setMobileMenuOpen(false);
            }}
            className="flex w-full items-center gap-3 rounded-lg p-1.5 text-left transition-colors hover:bg-slate-100 dark:hover:bg-slate-800/70"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-600 font-display text-xs font-bold text-white">
              {session.avatarInitials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                {session.name}
              </p>
              <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                {items.length} items indexed
              </p>
            </div>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Clean Contextual Top Bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/90 px-5 backdrop-blur-md dark:border-slate-800 dark:bg-[#0B0F17]/90 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm truncate">
              <span className="text-slate-400 dark:text-slate-500">Workspace</span>
              <span className="text-slate-300 dark:text-slate-700">/</span>
              <span className="font-display font-semibold text-slate-900 truncate dark:text-white">
                {currentBreadcrumb}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label={settings.theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-800 dark:bg-[#111827] dark:text-slate-300 dark:hover:bg-slate-800"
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
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-colors hover:bg-indigo-500"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Files
            </button>
          </div>
        </header>

        {/* Active View Viewport */}
        <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-7 lg:px-8">
          {activeNav === "search" && (
            <SearchWorkspaceView
              items={items}
              query={query}
              onQueryChange={setQuery}
              searchResult={searchResult}
              searching={searching}
              searchError={searchError}
              voiceLanguage={settings.voiceLanguage}
              viewMode={settings.defaultViewMode}
              onViewModeChange={(mode) =>
                setSettings((prev) => ({ ...prev, defaultViewMode: mode }))
              }
              onRunSearch={handleRunSearch}
              onClearSearch={handleClearSearch}
              onSelectItem={(item) => setSelectedItemId(item.id)}
              onOpenQuickAdd={() => setQuickAddOpen(true)}
            />
          )}

          {activeNav === "sources" && (
            <SourcesHubView
              connectors={connectors}
              items={items}
              showOnboardingBanner={!session.onboardingCompleted}
              onDismissOnboarding={handleDismissOnboarding}
              onIndexFiles={handleIndexFiles}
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
              events={activityLog}
              onClearEvents={() => {
                setActivityLog([]);
                saveActivityLog([]);
              }}
            />
          )}

          {activeNav === "settings" && (
            <SettingsView
              session={session}
              settings={settings}
              items={items}
              onUpdateSettings={(patch) =>
                setSettings((prev) => ({ ...prev, ...patch }))
              }
              onResetDemo={handleResetDemo}
              onPurgeIndex={handlePurgeIndex}
              onSignOut={handleSignOut}
            />
          )}
        </main>
      </div>

      {/* Slide-Over Detail Preview & Follow-up Drawer */}
      <ItemPreviewDrawer
        item={selectedItem}
        matchInfo={selectedMatchInfo}
        highlightQuery={query}
        onClose={() => setSelectedItemId(null)}
        onDelete={(id) => void handleDeleteItem(id)}
      />

      {/* Real-time Indexing Progress Drawer */}
      <IndexingProgressDrawer
        jobs={indexingJobs}
        onSelectIndexedItem={(id) => setSelectedItemId(id)}
        onClearFinished={() =>
          setIndexingJobs((prev) =>
            prev.filter((j) => j.stage !== "Indexed" && j.stage !== "Error")
          )
        }
      />

      {/* Quick Upload / URL Index Modal */}
      <QuickAddModal
        open={quickAddOpen}
        onClose={() => setQuickAddOpen(false)}
        onIndexFiles={handleIndexFiles}
        onIndexUrl={handleIndexUrl}
      />
    </div>
  );
}
