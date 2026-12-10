import { useRef, useState } from "react";
import {
  Bookmark,
  CheckCircle2,
  Cloud,
  FolderOpen,
  Globe,
  HardDrive,
  Image as ImageIcon,
  Link2,
  Loader2,
  Mail,
  RefreshCw,
  Shield,
  ShieldAlert,
  Upload,
  X,
} from "lucide-react";
import type {
  DataSourceConnector,
  IndexedItem,
  SourcePlatform,
} from "../types/findit";
import { formatRelativeTime, parseBookmarksHtml } from "../lib/api";

interface SourcesHubViewProps {
  connectors: DataSourceConnector[];
  items: IndexedItem[];
  showOnboardingBanner?: boolean;
  onDismissOnboarding?: () => void;
  onIndexFiles: (files: File[], platform: SourcePlatform, folderPrefix?: string) => Promise<void>;
  onIndexUrl: (url: string) => Promise<void>;
  onIndexTextSnippet: (
    title: string,
    text: string,
    platform: SourcePlatform,
    mimeType?: string
  ) => Promise<void>;
  onSyncSource: (platform: SourcePlatform) => Promise<void>;
  onToggleConnection: (platform: SourcePlatform, connect: boolean) => void;
  onUpdateDriveFolders: (folders: string[]) => void;
}

export function SourcesHubView({
  connectors,
  items,
  showOnboardingBanner,
  onDismissOnboarding,
  onIndexFiles,
  onIndexUrl,
  onIndexTextSnippet,
  onSyncSource,
  onToggleConnection,
  onUpdateDriveFolders,
}: SourcesHubViewProps) {
  const [dragging, setDragging] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [linkBusy, setLinkBusy] = useState(false);
  const [linkError, setLinkError] = useState<string | null>(null);
  const [emailText, setEmailText] = useState("");
  const [emailSubject, setEmailSubject] = useState("");
  const [showEmailComposer, setShowEmailComposer] = useState(false);
  const [manageConnector, setManageConnector] = useState<DataSourceConnector | null>(null);
  const [folderStatus, setFolderStatus] = useState<string | null>(null);

  const localInputRef = useRef<HTMLInputElement>(null);
  const emlInputRef = useRef<HTMLInputElement>(null);
  const bookmarkInputRef = useRef<HTMLInputElement>(null);
  const driveInputRef = useRef<HTMLInputElement>(null);
  const photosInputRef = useRef<HTMLInputElement>(null);

  const countByPlatform = (platform: SourcePlatform) =>
    items.filter((i) => i.sourcePlatform === platform).length;

  const handlePickLocalDirectory = async () => {
    setFolderStatus(null);
    const pickerWindow = window as unknown as {
      showDirectoryPicker?: () => Promise<{
        name: string;
        values: () => AsyncIterable<{
          kind: string;
          name: string;
          getFile?: () => Promise<File>;
        }>;
      }>;
    };

    if (!pickerWindow.showDirectoryPicker) {
      // Graceful fallback when running inside a sandboxed iframe or unsupported browser
      localInputRef.current?.click();
      return;
    }

    try {
      const dirHandle = await pickerWindow.showDirectoryPicker();
      const collected: File[] = [];
      const supportedExt = /\.(png|jpe?g|webp|gif|pdf|txt|md|eml|csv|json)$/i;
      for await (const entry of dirHandle.values()) {
        if (entry.kind === "file" && entry.getFile && supportedExt.test(entry.name)) {
          const f = await entry.getFile();
          collected.push(f);
          if (collected.length >= 10) break;
        }
      }
      if (collected.length === 0) {
        setFolderStatus(
          `Opened "${dirHandle.name}", but no supported images, PDFs, or text files were found in the top level.`
        );
        return;
      }
      setFolderStatus(`Found ${collected.length} files in "${dirHandle.name}". Indexing now...`);
      await onIndexFiles(collected, "Local Storage", `Local Device / ${dirHandle.name}`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      if (!msg.toLowerCase().includes("abort")) {
        localInputRef.current?.click();
      }
    }
  };

  const handleDropFiles = async (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const files = Array.from(e.dataTransfer.files || []);
    if (files.length > 0) {
      await onIndexFiles(files, "Local Storage");
    }
  };

  const handleAddLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setLinkError(null);
    const trimmed = linkUrl.trim();
    if (!trimmed) return;
    const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    setLinkBusy(true);
    try {
      await onIndexUrl(normalized);
      setLinkUrl("");
    } catch (err: unknown) {
      setLinkError(err instanceof Error ? err.message : "Could not index link.");
    } finally {
      setLinkBusy(false);
    }
  };

  const handleBookmarkHtmlUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const bookmarks = parseBookmarksHtml(text);
    if (bookmarks.length === 0) {
      setLinkError("No valid http/https links found in that bookmarks HTML file.");
      return;
    }
    setLinkBusy(true);
    setLinkError(null);
    try {
      for (const bm of bookmarks.slice(0, 5)) {
        await onIndexTextSnippet(
          bm.title,
          `Imported Browser Bookmark\nTitle: ${bm.title}\nURL: ${bm.url}`,
          "Web Links",
          "text/html"
        );
      }
    } finally {
      setLinkBusy(false);
      e.target.value = "";
    }
  };

  const handlePasteEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailText.trim()) return;
    const title = emailSubject.trim() || "Pasted_Email_Thread.eml";
    await onIndexTextSnippet(title, emailText.trim(), "Gmail", "message/rfc822");
    setEmailText("");
    setEmailSubject("");
    setShowEmailComposer(false);
  };

  const getPlatformIcon = (platform: SourcePlatform) => {
    switch (platform) {
      case "Local Storage":
        return HardDrive;
      case "Gmail":
        return Mail;
      case "Google Drive":
        return Cloud;
      case "Google Photos":
        return ImageIcon;
      case "Web Links":
        return Globe;
    }
  };

  return (
    <div className="space-y-8">
      {showOnboardingBanner && (
        <div className="flex flex-col justify-between gap-4 rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-5 sm:flex-row sm:items-center">
          <div className="space-y-1">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Welcome to FindIt AI — Review your connected data sources
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Every connector below operates strictly with read-only permissions. Upload local files, select folders, or jump straight to semantic search anytime.
            </p>
          </div>
          {onDismissOnboarding && (
            <button
              type="button"
              onClick={onDismissOnboarding}
              className="shrink-0 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white whitespace-nowrap transition-colors hover:bg-indigo-500"
            >
              Start Searching
            </button>
          )}
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 dark:border-slate-800 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Connected Sources & Permissions
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Authorize read-only access to the platforms where your files live, trigger live syncs, or drop files for instant multimodal OCR indexing.
          </p>
        </div>
        <div className="flex items-center gap-5 text-sm text-slate-600 dark:text-slate-400">
          <span>
            <strong className="font-mono font-semibold text-slate-900 tabular-nums dark:text-white">
              {connectors.filter((c) => c.status === "Connected").length}/{connectors.length}
            </strong>{" "}
            connected
          </span>
          <span aria-hidden="true">·</span>
          <span>
            <strong className="font-mono font-semibold text-slate-900 tabular-nums dark:text-white">
              {items.length}
            </strong>{" "}
            indexed items
          </span>
        </div>
      </div>

      {/* Hidden file inputs for each source */}
      <input
        ref={localInputRef}
        type="file"
        multiple
        accept="image/*,.pdf,.txt,.md,.csv,.json"
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files || []);
          if (files.length) void onIndexFiles(files, "Local Storage");
          e.target.value = "";
        }}
      />
      <input
        ref={emlInputRef}
        type="file"
        multiple
        accept=".eml,.txt,image/*,.pdf"
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files || []);
          if (files.length) void onIndexFiles(files, "Gmail");
          e.target.value = "";
        }}
      />
      <input
        ref={driveInputRef}
        type="file"
        multiple
        accept=".pdf,.txt,.md,.csv,image/*"
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files || []);
          if (files.length) void onIndexFiles(files, "Google Drive");
          e.target.value = "";
        }}
      />
      <input
        ref={photosInputRef}
        type="file"
        multiple
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files || []);
          if (files.length) void onIndexFiles(files, "Google Photos");
          e.target.value = "";
        }}
      />
      <input
        ref={bookmarkInputRef}
        type="file"
        accept=".html,.htm"
        className="hidden"
        onChange={handleBookmarkHtmlUpload}
      />

      {/* Connector Cards */}
      <div className="grid grid-cols-1 gap-5">
        {connectors.map((connector) => {
          const Icon = getPlatformIcon(connector.platform);
          const itemCount = countByPlatform(connector.platform);
          const isConnected = connector.status === "Connected";
          const isSyncing = connector.status === "Syncing";

          return (
            <article
              key={connector.id}
              className="rounded-xl border border-slate-200 bg-white p-6 transition-colors dark:border-slate-800 dark:bg-[#111827]"
            >
              <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                <div className="flex items-start gap-4">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-indigo-600 dark:border-slate-700/80 dark:bg-[#0B0F17] dark:text-indigo-400">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                        {connector.displayName}
                      </h2>
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                          isSyncing
                            ? "text-cyan-600 dark:text-cyan-400"
                            : isConnected
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "text-amber-600 dark:text-amber-400"
                        }`}
                      >
                        {isSyncing ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : isConnected ? (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        ) : (
                          <ShieldAlert className="h-3.5 w-3.5" />
                        )}
                        {connector.status}
                      </span>
                    </div>
                    <p className="mt-1 max-w-2xl text-sm text-slate-600 dark:text-slate-400">
                      {connector.description}
                    </p>
                    <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-mono tabular-nums">
                        {itemCount} indexed {itemCount === 1 ? "item" : "items"}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        Last synced: {formatRelativeTime(connector.lastSyncedAt)}
                      </span>
                      {connector.accountLabel && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{connector.accountLabel}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Connector actions */}
                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setManageConnector(connector)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-medium text-slate-700 whitespace-nowrap transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    <Shield className="h-3.5 w-3.5" />
                    {isConnected ? "Manage Permissions" : "Grant Permission"}
                  </button>
                  <button
                    type="button"
                    disabled={!isConnected || isSyncing}
                    onClick={() => void onSyncSource(connector.platform)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white whitespace-nowrap transition-colors hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? "animate-spin" : ""}`} />
                    {isSyncing ? "Syncing..." : "Sync Now"}
                  </button>
                </div>
              </div>

              {/* Source-specific interactive controls */}
              {isConnected && connector.platform === "Local Storage" && (
                <div className="mt-5 border-t border-slate-200/80 pt-5 dark:border-slate-800/80">
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragging(true);
                    }}
                    onDragLeave={() => setDragging(false)}
                    onDrop={handleDropFiles}
                    className={`flex flex-col items-center justify-between gap-4 rounded-lg border border-dashed p-5 transition-colors sm:flex-row ${
                      dragging
                        ? "border-indigo-500 bg-indigo-500/10"
                        : "border-slate-300 bg-slate-50/70 dark:border-slate-700 dark:bg-[#0B0F17]/70"
                    }`}
                  >
                    <div className="space-y-1 text-center sm:text-left">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                        Drop photos, screenshots, whiteboards, or PDFs here
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Files are analyzed by Gemini Vision & OCR and indexed locally in your browser.
                      </p>
                      {folderStatus && (
                        <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400">
                          {folderStatus}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handlePickLocalDirectory()}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 whitespace-nowrap hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        <FolderOpen className="h-3.5 w-3.5 text-indigo-500" />
                        Select Local Folder
                      </button>
                      <button
                        type="button"
                        onClick={() => localInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white whitespace-nowrap hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
                      >
                        <Upload className="h-3.5 w-3.5" />
                        Upload Files
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {isConnected && connector.platform === "Gmail" && (
                <div className="mt-5 space-y-3 border-t border-slate-200/80 pt-4 dark:border-slate-800/80">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => emlInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      Upload .eml / Attachment
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowEmailComposer((v) => !v)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      <Mail className="h-3.5 w-3.5" />
                      {showEmailComposer ? "Hide Email Paste" : "Paste Email Thread"}
                    </button>
                  </div>

                  {showEmailComposer && (
                    <form onSubmit={handlePasteEmailSubmit} className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-[#0B0F17]">
                      <input
                        type="text"
                        value={emailSubject}
                        onChange={(e) => setEmailSubject(e.target.value)}
                        placeholder="Email subject or label (e.g., Flight Receipt to Tokyo)"
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                      />
                      <textarea
                        rows={4}
                        value={emailText}
                        onChange={(e) => setEmailText(e.target.value)}
                        placeholder="Paste raw email thread, confirmation number, or receipt snippet..."
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                      />
                      <div className="flex justify-end">
                        <button
                          type="submit"
                          className="rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-500"
                        >
                          Index Email Thread
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              )}

              {isConnected && connector.platform === "Google Drive" && (
                <div className="mt-5 flex flex-col justify-between gap-4 border-t border-slate-200/80 pt-4 dark:border-slate-800/80 sm:flex-row sm:items-center">
                  <div className="space-y-2">
                    <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      Selective folder sync:
                    </p>
                    <div className="flex flex-wrap items-center gap-3">
                      {(connector.availableFolders || []).map((folder) => {
                        const checked = (connector.selectedFolders || []).includes(folder);
                        return (
                          <label
                            key={folder}
                            className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-700 dark:text-slate-300"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => {
                                const current = connector.selectedFolders || [];
                                const next = checked
                                  ? current.filter((f) => f !== folder)
                                  : [...current, folder];
                                onUpdateDriveFolders(next);
                              }}
                              className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-900"
                            />
                            {folder}
                          </label>
                        );
                      })}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => driveInputRef.current?.click()}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 whitespace-nowrap hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Import PDF / Doc
                  </button>
                </div>
              )}

              {isConnected && connector.platform === "Google Photos" && (
                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 pt-4 dark:border-slate-800/80">
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Auto-classifies screenshots, ID cards, whiteboards, and paper receipts on import.
                  </p>
                  <button
                    type="button"
                    onClick={() => photosInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 whitespace-nowrap hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    <ImageIcon className="h-3.5 w-3.5" />
                    Import Photos / Screenshots
                  </button>
                </div>
              )}

              {isConnected && connector.platform === "Web Links" && (
                <div className="mt-5 space-y-2.5 border-t border-slate-200/80 pt-4 dark:border-slate-800/80">
                  <form onSubmit={handleAddLink} className="flex flex-col gap-2.5 sm:flex-row">
                    <div className="relative flex-1">
                      <Link2 className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={linkUrl}
                        onChange={(e) => setLinkUrl(e.target.value)}
                        placeholder="Paste any public URL (e.g., https://arxiv.org/abs/1706.03762)"
                        className="w-full rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-[#0B0F17] dark:text-white"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={linkBusy || !linkUrl.trim()}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white whitespace-nowrap hover:bg-slate-800 disabled:opacity-50 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
                    >
                      {linkBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                      Fetch & Index Link
                    </button>
                    <button
                      type="button"
                      onClick={() => bookmarkInputRef.current?.click()}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 whitespace-nowrap hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                    >
                      <Bookmark className="h-3.5 w-3.5" />
                      Import Bookmarks HTML
                    </button>
                  </form>
                  {linkError && (
                    <p className="text-xs font-medium text-red-600 dark:text-red-400">
                      {linkError}
                    </p>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>

      {/* Manage Permissions / OAuth Consent Modal */}
      {manageConnector && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="scope-modal-title"
        >
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-[#111827]">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3
                  id="scope-modal-title"
                  className="font-display text-lg font-bold text-slate-900 dark:text-white"
                >
                  {manageConnector.displayName} — Permissions
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Exact read-only scopes enforced for this connector. FindIt AI never modifies or deletes your source files.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setManageConnector(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 space-y-2.5 rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-[#0B0F17]">
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Authorized Read-Only Scopes
              </p>
              <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
                {manageConnector.readOnlyScopes.map((scope, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                    <span className="leading-relaxed">{scope}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-6 flex items-center justify-between gap-3">
              {manageConnector.status === "Connected" ? (
                <button
                  type="button"
                  onClick={() => {
                    onToggleConnection(manageConnector.platform, false);
                    setManageConnector(null);
                  }}
                  className="rounded-lg border border-red-300 px-4 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 dark:border-red-900/60 dark:text-red-400 dark:hover:bg-red-950/40"
                >
                  Revoke Access
                </button>
              ) : (
                <span className="text-xs text-amber-600 dark:text-amber-400">
                  Access currently revoked
                </span>
              )}

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setManageConnector(null)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Close
                </button>
                {manageConnector.status !== "Connected" && (
                  <button
                    type="button"
                    onClick={() => {
                      onToggleConnection(manageConnector.platform, true);
                      setManageConnector(null);
                    }}
                    className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
                  >
                    Approve Read-Only Access
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
