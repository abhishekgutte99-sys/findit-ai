import { useRef, useState } from "react";
import {
  ArrowRight,
  Bookmark,
  Camera,
  CheckCircle2,
  Cloud,
  FileArchive,
  FolderOpen,
  Globe,
  HardDrive,
  Link2,
  Loader2,
  Mail,
  MessageCircle,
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
  hasGoogleToken: boolean;
  showOnboardingBanner?: boolean;
  onDismissOnboarding?: () => void;
  onAuthorizeGoogleWorkspace: () => Promise<void>;
  onIndexFiles: (
    files: File[],
    platform: SourcePlatform,
    folderPrefix?: string
  ) => Promise<void>;
  onImportWhatsAppZip: (zipFile: File) => Promise<void>;
  onIndexUrl: (url: string) => Promise<void>;
  onIndexTextSnippet: (
    title: string,
    text: string,
    platform: SourcePlatform,
    mimeType?: string
  ) => Promise<void>;
  onSyncSource: (platform: SourcePlatform) => Promise<void>;
  onToggleConnection: (platform: SourcePlatform, connect: boolean) => void;
  onUpdateDriveFolders: (folderIds: string[]) => void;
}

export function SourcesHubView({
  connectors,
  items,
  hasGoogleToken,
  showOnboardingBanner,
  onDismissOnboarding,
  onAuthorizeGoogleWorkspace,
  onIndexFiles,
  onImportWhatsAppZip,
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
  const [waError, setWaError] = useState<string | null>(null);
  const [waStatus, setWaStatus] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [emailText, setEmailText] = useState("");
  const [emailSubject, setEmailSubject] = useState("");
  const [showEmailComposer, setShowEmailComposer] = useState(false);
  const [manageConnector, setManageConnector] =
    useState<DataSourceConnector | null>(null);
  const [folderStatus, setFolderStatus] = useState<string | null>(null);
  const [authorizingGoogle, setAuthorizingGoogle] = useState(false);

  const localInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const waZipInputRef = useRef<HTMLInputElement>(null);
  const waFilesInputRef = useRef<HTMLInputElement>(null);
  const emlInputRef = useRef<HTMLInputElement>(null);
  const bookmarkInputRef = useRef<HTMLInputElement>(null);

  const countByPlatform = (platform: SourcePlatform) =>
    items.filter((i) => i.sourcePlatform === platform).length;

  const pickDirectory = async (
    targetPlatform: SourcePlatform,
    fallbackRef: React.RefObject<HTMLInputElement | null>
  ) => {
    setFolderStatus(null);
    const pickerWindow = window as unknown as {
      showDirectoryPicker?: () => Promise<{
        name: string;
        values: () => AsyncIterable<{
          kind: string;
          name: string;
          getFile?: () => Promise<File>;
          values?: () => AsyncIterable<{
            kind: string;
            name: string;
            getFile?: () => Promise<File>;
          }>;
        }>;
      }>;
    };

    if (!pickerWindow.showDirectoryPicker) {
      fallbackRef.current?.click();
      return;
    }

    try {
      const dirHandle = await pickerWindow.showDirectoryPicker();
      const collected: File[] = [];
      const supportedExt =
        targetPlatform === "Device Gallery"
          ? /\.(png|jpe?g|webp|gif)$/i
          : /\.(png|jpe?g|webp|gif|pdf|txt|md|eml|csv|json)$/i;

      for await (const entry of dirHandle.values()) {
        if (entry.kind === "file" && entry.getFile && supportedExt.test(entry.name)) {
          const f = await entry.getFile();
          if (f.size <= 9_500_000) collected.push(f);
          if (collected.length >= 20) break;
        } else if (
          entry.kind === "directory" &&
          entry.values &&
          !entry.name.startsWith(".") &&
          entry.name !== "node_modules"
        ) {
          for await (const child of entry.values()) {
            if (child.kind === "file" && child.getFile && supportedExt.test(child.name)) {
              const f = await child.getFile();
              if (f.size <= 9_500_000) collected.push(f);
              if (collected.length >= 20) break;
            }
          }
          if (collected.length >= 20) break;
        }
      }

      if (collected.length === 0) {
        setFolderStatus(
          `Opened "${dirHandle.name}", but no supported photos, PDFs, or text files were found.`
        );
        return;
      }

      setFolderStatus(
        `Reading ${collected.length} files from "${dirHandle.name}" with Gemini Vision & OCR...`
      );
      await onIndexFiles(collected, targetPlatform, `${targetPlatform} / ${dirHandle.name}`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      if (!msg.toLowerCase().includes("abort")) {
        fallbackRef.current?.click();
      }
    }
  };

  const handleGoogleConnect = async () => {
    setSyncError(null);
    setAuthorizingGoogle(true);
    try {
      await onAuthorizeGoogleWorkspace();
    } catch (err: unknown) {
      setSyncError(
        err instanceof Error
          ? err.message
          : "Google authorization did not complete."
      );
    } finally {
      setAuthorizingGoogle(false);
    }
  };

  const handleSyncClick = async (platform: SourcePlatform) => {
    setSyncError(null);
    try {
      await onSyncSource(platform);
    } catch (err: unknown) {
      setSyncError(err instanceof Error ? err.message : `Failed to sync ${platform}.`);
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

  const handleWhatsAppZipChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setWaError(null);
    setWaStatus(`Extracting ${file.name} and indexing photos & chat text...`);
    try {
      await onImportWhatsAppZip(file);
      setWaStatus(`Finished queuing files from ${file.name}.`);
    } catch (err: unknown) {
      setWaStatus(null);
      setWaError(
        err instanceof Error ? err.message : "Could not extract WhatsApp .zip archive."
      );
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
      for (const bm of bookmarks.slice(0, 8)) {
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
      case "Gmail":
        return Mail;
      case "Google Drive":
        return Cloud;
      case "Device Gallery":
        return Camera;
      case "WhatsApp":
        return MessageCircle;
      case "Local Storage":
        return HardDrive;
      case "Web Links":
        return Globe;
    }
  };

  return (
    <div className="space-y-8">
      {(showOnboardingBanner || items.length === 0) && (
        <div className="flex flex-col justify-between gap-4 rounded-xl border border-indigo-500/35 bg-indigo-500/10 p-5 sm:flex-row sm:items-center">
          <div className="space-y-1">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Connect your real storage platforms to train your personal memory
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Sync your real Gmail & Google Drive, pick photos from your Gallery, import a WhatsApp export, or select a Local Storage folder. Once indexed, you can ask for anything—like “my photo in a red shirt”—days later from any device.
            </p>
          </div>
          {onDismissOnboarding && items.length > 0 && (
            <button
              type="button"
              onClick={onDismissOnboarding}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white whitespace-nowrap transition-colors hover:bg-indigo-500"
            >
              Start Searching ({items.length})
              <ArrowRight className="h-4 w-4" />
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
            Authorize Gmail & Google Drive or import from Phone Gallery, WhatsApp, Local Folders, and Bookmarks. Everything indexed is saved privately in your cloud vault.
          </p>
        </div>
        <div className="flex items-center gap-5 text-sm text-slate-600 dark:text-slate-400">
          <span>
            <strong className="font-mono font-semibold text-slate-900 tabular-nums dark:text-white">
              {connectors.filter((c) => c.status === "Connected").length}/{connectors.length}
            </strong>{" "}
            ready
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

      {syncError && (
        <div className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300">
          {syncError}
        </div>
      )}

      {/* Hidden inputs */}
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
        ref={galleryInputRef}
        type="file"
        multiple
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files || []);
          if (files.length) void onIndexFiles(files, "Device Gallery", "Device Gallery / Camera Roll");
          e.target.value = "";
        }}
      />
      <input
        ref={waZipInputRef}
        type="file"
        accept=".zip,application/zip"
        className="hidden"
        onChange={(e) => void handleWhatsAppZipChange(e)}
      />
      <input
        ref={waFilesInputRef}
        type="file"
        multiple
        accept="image/*,.pdf,.txt"
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files || []);
          if (files.length) void onIndexFiles(files, "WhatsApp", "WhatsApp / Media");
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
          const isGooglePlatform =
            connector.platform === "Gmail" || connector.platform === "Google Drive";
          const isConnected =
            connector.status === "Connected" && (!isGooglePlatform || hasGoogleToken);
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
                        {isSyncing
                          ? "Syncing"
                          : isConnected
                            ? "Connected"
                            : isGooglePlatform && !hasGoogleToken
                              ? "Reconnect Google Session"
                              : "Permission Required"}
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

                {/* Actions */}
                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setManageConnector(connector)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-medium text-slate-700 whitespace-nowrap transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    <Shield className="h-3.5 w-3.5" />
                    Permissions
                  </button>

                  {isGooglePlatform && !hasGoogleToken ? (
                    <button
                      type="button"
                      disabled={authorizingGoogle}
                      onClick={() => void handleGoogleConnect()}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap transition-colors hover:bg-indigo-500 disabled:opacity-50"
                    >
                      {authorizingGoogle && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      Connect Google Access
                    </button>
                  ) : isGooglePlatform ? (
                    <button
                      type="button"
                      disabled={!isConnected || isSyncing}
                      onClick={() => void handleSyncClick(connector.platform)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap transition-colors hover:bg-indigo-500 disabled:opacity-45"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? "animate-spin" : ""}`} />
                      {isSyncing ? "Syncing..." : "Sync Real Data Now"}
                    </button>
                  ) : null}
                </div>
              </div>

              {/* Gmail additional upload/paste */}
              {connector.platform === "Gmail" && (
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
                      {showEmailComposer ? "Hide Email Paste" : "Paste Email Text"}
                    </button>
                  </div>

                  {showEmailComposer && (
                    <form
                      onSubmit={handlePasteEmailSubmit}
                      className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-[#0B0F17]"
                    >
                      <input
                        type="text"
                        value={emailSubject}
                        onChange={(e) => setEmailSubject(e.target.value)}
                        placeholder="Email subject or label"
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                      />
                      <textarea
                        rows={3}
                        value={emailText}
                        onChange={(e) => setEmailText(e.target.value)}
                        placeholder="Paste email body, booking reference, or receipt..."
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                      />
                      <div className="flex justify-end">
                        <button
                          type="submit"
                          className="rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
                        >
                          Index Email
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              )}

              {/* Google Drive real folders */}
              {connector.platform === "Google Drive" && hasGoogleToken && (
                <div className="mt-5 space-y-2 border-t border-slate-200/80 pt-4 dark:border-slate-800/80">
                  <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Selective Drive folder filter (leave unchecked to scan recent photos, PDFs, and Docs across all of Drive):
                  </p>
                  {connector.availableFolders && connector.availableFolders.length > 0 ? (
                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      {connector.availableFolders.map((folder) => {
                        const checked = (connector.selectedFolders || []).includes(folder.id);
                        return (
                          <label
                            key={folder.id}
                            className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-700 dark:text-slate-300"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => {
                                const current = connector.selectedFolders || [];
                                const next = checked
                                  ? current.filter((id) => id !== folder.id)
                                  : [...current, folder.id];
                                onUpdateDriveFolders(next);
                              }}
                              className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 dark:border-slate-600 dark:bg-slate-900"
                            />
                            {folder.name}
                          </label>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Click “Sync Real Data Now” to scan your Google Drive photos, PDFs, Docs, and load your Drive folder list.
                    </p>
                  )}
                </div>
              )}

              {/* Phone & Desktop Photo Gallery */}
              {connector.platform === "Device Gallery" && (
                <div className="mt-5 flex flex-col justify-between gap-4 border-t border-slate-200/80 pt-4 dark:border-slate-800/80 sm:flex-row sm:items-center">
                  <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    Select photos from your phone’s Camera Roll or computer Pictures folder. Gemini automatically indexes outfits (e.g., “red shirt”), scenes, people, and text inside every image.
                  </p>
                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => galleryInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap hover:bg-indigo-500"
                    >
                      <Camera className="h-3.5 w-3.5" />
                      Select Gallery Photos
                    </button>
                    <button
                      type="button"
                      onClick={() => void pickDirectory("Device Gallery", galleryInputRef)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 whitespace-nowrap hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <FolderOpen className="h-3.5 w-3.5" />
                      Scan Photos Folder
                    </button>
                  </div>
                </div>
              )}

              {/* WhatsApp Chats & Media */}
              {connector.platform === "WhatsApp" && (
                <div className="mt-5 space-y-3 border-t border-slate-200/80 pt-4 dark:border-slate-800/80">
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div className="space-y-1">
                      <p className="text-xs font-medium text-slate-800 dark:text-slate-200">
                        How to connect WhatsApp photos & chats:
                      </p>
                      <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                        In WhatsApp on your phone, open a chat → tap Menu / Contact Info → <strong>Export Chat → Include Media</strong>, then upload the resulting <code>.zip</code> here (or select your <code>WhatsApp Images</code> folder).
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => waZipInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap hover:bg-indigo-500"
                      >
                        <FileArchive className="h-3.5 w-3.5" />
                        Import WhatsApp .zip
                      </button>
                      <button
                        type="button"
                        onClick={() => void pickDirectory("WhatsApp", waFilesInputRef)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 whitespace-nowrap hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        <FolderOpen className="h-3.5 w-3.5" />
                        WhatsApp Media Folder
                      </button>
                    </div>
                  </div>
                  {waStatus && (
                    <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400">
                      {waStatus}
                    </p>
                  )}
                  {waError && (
                    <p className="text-xs font-medium text-red-600 dark:text-red-400">
                      {waError}
                    </p>
                  )}
                </div>
              )}

              {/* Local Storage */}
              {connector.platform === "Local Storage" && (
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
                        Gemini extracts visual attributes and OCR text and saves them privately to your cloud vault.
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
                        onClick={() => void pickDirectory("Local Storage", localInputRef)}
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

              {/* Web Links */}
              {connector.platform === "Web Links" && (
                <div className="mt-5 space-y-2.5 border-t border-slate-200/80 pt-4 dark:border-slate-800/80">
                  <form onSubmit={handleAddLink} className="flex flex-col gap-2.5 sm:flex-row">
                    <div className="relative flex-1">
                      <Link2 className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        value={linkUrl}
                        onChange={(e) => setLinkUrl(e.target.value)}
                        placeholder="Paste any public URL (article, GitHub repo, docs)"
                        className="w-full rounded-lg border border-slate-300 bg-white py-2 pr-3 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-[#0B0F17] dark:text-white"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={linkBusy || !linkUrl.trim()}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white whitespace-nowrap hover:bg-slate-800 disabled:opacity-50 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
                    >
                      {linkBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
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

      {/* Permissions Modal */}
      {manageConnector && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={() => setManageConnector(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-[#111827]"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  {manageConnector.displayName} — Permissions
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Read-only scopes enforced for this platform. FindIt AI never edits or deletes source files.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setManageConnector(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 space-y-2.5 rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-[#0B0F17]">
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Read-Only Access Details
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
                  Disconnect Source
                </button>
              ) : (
                <span className="text-xs text-amber-600 dark:text-amber-400">
                  Currently disconnected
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
                      if (
                        manageConnector.platform === "Gmail" ||
                        manageConnector.platform === "Google Drive"
                      ) {
                        setManageConnector(null);
                        void handleGoogleConnect();
                      } else {
                        onToggleConnection(manageConnector.platform, true);
                        setManageConnector(null);
                      }
                    }}
                    className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
                  >
                    Enable Source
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
