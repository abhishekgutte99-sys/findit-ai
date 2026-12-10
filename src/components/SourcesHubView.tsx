import { useRef, useState } from "react";
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  Cloud,
  HardDrive,
  Loader2,
  Lock,
  Mail,
  MessageCircle,
  RefreshCw,
  Shield,
  ShieldCheck,
  X,
} from "lucide-react";
import type {
  DataSourceConnector,
  IndexedItem,
  SourcePlatform,
} from "../types/findit";
import { formatRelativeTime } from "../lib/api";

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
  onSyncSource: (platform: SourcePlatform) => Promise<void>;
  onToggleConnection: (platform: SourcePlatform, connect: boolean) => void;
  onUpdateDriveFolders: (folderIds: string[]) => void;
}

const SUPPORTED_EXT = /\.(jpe?g|png|webp|gif|pdf|txt|md|eml|csv|json|zip)$/i;

export function SourcesHubView({
  connectors,
  items,
  hasGoogleToken,
  showOnboardingBanner,
  onDismissOnboarding,
  onAuthorizeGoogleWorkspace,
  onIndexFiles,
  onImportWhatsAppZip,
  onSyncSource,
  onToggleConnection,
  onUpdateDriveFolders,
}: SourcesHubViewProps) {
  const [permissionNotice, setPermissionNotice] = useState<string | null>(null);
  const [permissionError, setPermissionError] = useState<string | null>(null);
  const [busyPlatform, setBusyPlatform] = useState<SourcePlatform | null>(null);
  const [manageConnector, setManageConnector] =
    useState<DataSourceConnector | null>(null);

  // Hidden native permission fallbacks for mobile browsers where showDirectoryPicker isn't available
  const galleryFallbackRef = useRef<HTMLInputElement>(null);
  const localFallbackRef = useRef<HTMLInputElement>(null);
  const waFallbackRef = useRef<HTMLInputElement>(null);

  const countByPlatform = (platform: SourcePlatform) =>
    items.filter((i) => i.sourcePlatform === platform).length;

  const requestDirectoryPermission = async (
    platform: "Device Gallery" | "Local Storage" | "WhatsApp",
    fallbackRef: React.RefObject<HTMLInputElement | null>
  ) => {
    setPermissionError(null);
    setPermissionNotice(null);

    const pickerWindow = window as unknown as {
      showDirectoryPicker?: (opts?: { mode?: "read" | "readwrite" }) => Promise<{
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
      // Mobile Safari / Firefox fallback opens native device storage/gallery permission dialog
      fallbackRef.current?.click();
      return;
    }

    setBusyPlatform(platform);
    try {
      const dirHandle = await pickerWindow.showDirectoryPicker({ mode: "read" });
      const collected: File[] = [];
      const zipFiles: File[] = [];

      const collectFromHandle = async (
        handle: {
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
        },
        depth: number
      ) => {
        for await (const entry of handle.values()) {
          if (collected.length + zipFiles.length >= 25) break;
          if (entry.kind === "file" && entry.getFile) {
            if (!SUPPORTED_EXT.test(entry.name)) continue;
            const file = await entry.getFile();
            if (file.size === 0 || file.size > 10 * 1024 * 1024) continue;
            if (
              platform === "Device Gallery" &&
              !file.type.startsWith("image/") &&
              !/\.(jpe?g|png|webp|gif)$/i.test(file.name)
            ) {
              continue;
            }
            if (platform === "WhatsApp" && file.name.toLowerCase().endsWith(".zip")) {
              zipFiles.push(file);
            } else {
              collected.push(file);
            }
          } else if (entry.kind === "directory" && entry.values && depth < 1) {
            await collectFromHandle(
              entry as {
                values: () => AsyncIterable<{
                  kind: string;
                  name: string;
                  getFile?: () => Promise<File>;
                }>;
              },
              depth + 1
            );
          }
        }
      };

      await collectFromHandle(dirHandle, 0);

      onToggleConnection(platform, true);

      if (collected.length === 0 && zipFiles.length === 0) {
        setPermissionNotice(
          `Approved access to "${dirHandle.name}". No supported files were found in the top folders.`
        );
        return;
      }

      setPermissionNotice(
        `Permission approved for "${dirHandle.name}" — automatically indexing ${collected.length + zipFiles.length} items into your private memory...`
      );

      for (const z of zipFiles) {
        await onImportWhatsAppZip(z);
      }
      if (collected.length > 0) {
        await onIndexFiles(collected, platform, `${platform} / ${dirHandle.name}`);
      }
    } catch (err: unknown) {
      if ((err as { name?: string })?.name !== "AbortError") {
        setPermissionError(
          err instanceof Error
            ? err.message
            : `Could not obtain read-only permission for ${platform}.`
        );
      }
    } finally {
      setBusyPlatform(null);
    }
  };

  const handleFallbackPermissionGrant = async (
    files: File[],
    platform: "Device Gallery" | "Local Storage" | "WhatsApp"
  ) => {
    if (!files.length) return;
    setPermissionError(null);
    setBusyPlatform(platform);
    try {
      onToggleConnection(platform, true);
      const zips = files.filter((f) => f.name.toLowerCase().endsWith(".zip"));
      const regular = files.filter((f) => !f.name.toLowerCase().endsWith(".zip"));

      setPermissionNotice(
        `Approved ${platform} access — automatically indexing ${files.length} items...`
      );

      for (const z of zips) {
        await onImportWhatsAppZip(z);
      }
      if (regular.length > 0) {
        await onIndexFiles(regular.slice(0, 25), platform);
      }
    } catch (err: unknown) {
      setPermissionError(
        err instanceof Error ? err.message : `Failed to index ${platform} items.`
      );
    } finally {
      setBusyPlatform(null);
    }
  };

  const handleApproveGooglePlatform = async (platform: "Gmail" | "Google Drive") => {
    setPermissionError(null);
    setPermissionNotice(null);
    setBusyPlatform(platform);
    try {
      if (!hasGoogleToken) {
        await onAuthorizeGoogleWorkspace();
      }
      await onSyncSource(platform);
      setPermissionNotice(
        `${platform} access approved and synced automatically.`
      );
    } catch (err: unknown) {
      setPermissionError(
        err instanceof Error ? err.message : `Could not sync ${platform}.`
      );
    } finally {
      setBusyPlatform(null);
    }
  };

  const getConnectorMeta = (platform: SourcePlatform) => {
    switch (platform) {
      case "Gmail":
        return {
          icon: Mail,
          approveLabel: "Approve Gmail Access",
          rescanLabel: "Sync Gmail Now",
          permissionNote:
            "Linked automatically with your Google sign-in. Searches your entire Gmail inbox live whenever you ask FindIt AI.",
        };
      case "Google Drive":
        return {
          icon: Cloud,
          approveLabel: "Approve Drive Access",
          rescanLabel: "Sync Drive Now",
          permissionNote:
            "Linked automatically with your Google sign-in. Reads PDFs, photos, and Google Docs in read-only mode.",
        };
      case "Device Gallery":
        return {
          icon: Camera,
          approveLabel: "Approve Gallery Access",
          rescanLabel: "Refresh Gallery",
          permissionNote:
            "Grants read-only permission to your device Photos / Camera Roll so FindIt AI can recognize outfits, places, and scenes.",
        };
      case "Local Storage":
        return {
          icon: HardDrive,
          approveLabel: "Approve Device Storage",
          rescanLabel: "Refresh Device Folder",
          permissionNote:
            "Grants read-only permission to your device storage (Documents, Downloads, Desktop) for automatic indexing.",
        };
      case "WhatsApp":
        return {
          icon: MessageCircle,
          approveLabel: "Approve WhatsApp Access",
          rescanLabel: "Refresh WhatsApp",
          permissionNote:
            "Grants read-only access to your WhatsApp Media folder or chat export so shared photos and receipts stay searchable.",
        };
      default:
        return {
          icon: Shield,
          approveLabel: "Approve Access",
          rescanLabel: "Refresh",
          permissionNote: "Read-only permission.",
        };
    }
  };

  const approvedCount = connectors.filter((c) => c.status === "Connected").length;

  return (
    <div className="space-y-7">
      {/* Hidden OS permission fallback inputs for mobile browsers */}
      <input
        ref={galleryFallbackRef}
        type="file"
        multiple
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files || []);
          void handleFallbackPermissionGrant(files, "Device Gallery");
          e.target.value = "";
        }}
      />
      <input
        ref={localFallbackRef}
        type="file"
        multiple
        accept="image/*,.pdf,.txt,.md,.eml,.csv,.json"
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files || []);
          void handleFallbackPermissionGrant(files, "Local Storage");
          e.target.value = "";
        }}
      />
      <input
        ref={waFallbackRef}
        type="file"
        multiple
        accept=".zip,image/*,.pdf,.txt"
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files || []);
          void handleFallbackPermissionGrant(files, "WhatsApp");
          e.target.value = "";
        }}
      />

      {/* Post-login Permission Approval Banner */}
      {showOnboardingBanner && (
        <section className="flex flex-col justify-between gap-4 rounded-xl border border-indigo-500/35 bg-indigo-50/80 p-5 dark:border-indigo-500/30 dark:bg-indigo-950/30 sm:flex-row sm:items-center">
          <div className="space-y-1">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Approve Access to Your Data
            </h2>
            <p className="max-w-2xl text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              Your Gmail and Google Drive link automatically when you sign in with Google. Approve any additional device permissions below (Photo Gallery, Local Storage, WhatsApp) and FindIt AI will automatically read and remember your data—no manual uploading needed.
            </p>
          </div>
          {onDismissOnboarding && (
            <button
              type="button"
              onClick={onDismissOnboarding}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white whitespace-nowrap hover:bg-indigo-500"
            >
              Start Searching
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </section>
      )}

      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 dark:border-slate-800 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Access to My Data
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-600 dark:text-slate-400">
            Grant or revoke read-only access to the platforms where your emails, photos, and documents live. Once approved, FindIt AI reads and searches them automatically.
          </p>
        </div>

        <div className="flex items-center gap-5 shrink-0 text-xs">
          <div>
            <p className="text-slate-500 dark:text-slate-400">Approved Sources</p>
            <p className="font-mono text-lg font-bold text-slate-900 tabular-nums dark:text-white">
              {approvedCount} / {connectors.length}
            </p>
          </div>
          <div className="h-8 w-px bg-slate-200 dark:bg-slate-800" />
          <div>
            <p className="text-slate-500 dark:text-slate-400">Indexed Memory</p>
            <p className="font-mono text-lg font-bold text-indigo-600 tabular-nums dark:text-indigo-400">
              {items.length}
            </p>
          </div>
        </div>
      </div>

      {/* Feedback Notifications */}
      {permissionNotice && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs font-medium text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {permissionNotice}
        </div>
      )}
      {permissionError && (
        <div className="rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300">
          {permissionError}
        </div>
      )}

      {/* Permission Cards List */}
      <div className="space-y-4">
        {connectors.map((connector) => {
          const meta = getConnectorMeta(connector.platform);
          const Icon = meta.icon;
          const isGoogle =
            connector.platform === "Gmail" || connector.platform === "Google Drive";
          const isSyncing =
            connector.status === "Syncing" || busyPlatform === connector.platform;
          const isApproved = isGoogle
            ? hasGoogleToken && connector.status !== "Permission Required"
            : connector.status === "Connected";
          const count = countByPlatform(connector.platform);

          const handlePrimaryApprove = () => {
            if (connector.platform === "Gmail" || connector.platform === "Google Drive") {
              void handleApproveGooglePlatform(connector.platform);
            } else if (connector.platform === "Device Gallery") {
              void requestDirectoryPermission("Device Gallery", galleryFallbackRef);
            } else if (connector.platform === "Local Storage") {
              void requestDirectoryPermission("Local Storage", localFallbackRef);
            } else if (connector.platform === "WhatsApp") {
              void requestDirectoryPermission("WhatsApp", waFallbackRef);
            }
          };

          return (
            <section
              key={connector.id}
              className="rounded-xl border border-slate-200 bg-white p-5 transition-colors dark:border-slate-800 dark:bg-[#111827] sm:p-6"
            >
              <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
                <div className="flex items-start gap-4">
                  <div
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                      isApproved
                        ? "bg-emerald-500/10 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400"
                        : "bg-indigo-500/10 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400"
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>

                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                      <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                        {connector.displayName}
                      </h2>
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-medium ${
                          isSyncing
                            ? "text-indigo-600 dark:text-indigo-400"
                            : isApproved
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "text-amber-600 dark:text-amber-400"
                        }`}
                      >
                        {isSyncing ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            Reading & indexing...
                          </>
                        ) : isApproved ? (
                          <>
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Approved
                          </>
                        ) : (
                          "Permission Required"
                        )}
                      </span>
                    </div>

                    <p className="max-w-2xl text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {meta.permissionNote}
                    </p>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-[11px] text-slate-500 dark:text-slate-400">
                      {connector.accountLabel && <span>{connector.accountLabel}</span>}
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {count} {count === 1 ? "item" : "items"} remembered
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Last synced: {formatRelativeTime(connector.lastSyncedAt)}</span>
                    </div>
                  </div>
                </div>

                {/* Permission Controls */}
                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  {!isApproved ? (
                    <button
                      type="button"
                      disabled={isSyncing}
                      onClick={handlePrimaryApprove}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white whitespace-nowrap transition-colors hover:bg-indigo-500 disabled:opacity-50"
                    >
                      {isSyncing ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <ShieldCheck className="h-3.5 w-3.5" />
                      )}
                      {meta.approveLabel}
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={isSyncing}
                        onClick={handlePrimaryApprove}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 whitespace-nowrap transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        <RefreshCw
                          className={`h-3.5 w-3.5 ${isSyncing ? "animate-spin" : ""}`}
                        />
                        {meta.rescanLabel}
                      </button>
                      <button
                        type="button"
                        onClick={() => setManageConnector(connector)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 whitespace-nowrap hover:bg-slate-100 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800"
                      >
                        <Lock className="h-3.5 w-3.5" />
                        Permissions
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Optional selective Google Drive folder scope when Drive is connected */}
              {connector.platform === "Google Drive" &&
                isApproved &&
                connector.availableFolders &&
                connector.availableFolders.length > 0 && (
                  <div className="mt-4 border-t border-slate-100 pt-4 dark:border-slate-800/80">
                    <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      Drive folders included in background sync (leave unchecked to sync all Drive files):
                    </p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {connector.availableFolders.slice(0, 8).map((folder) => {
                        const selected = (connector.selectedFolders || []).includes(
                          folder.id
                        );
                        return (
                          <button
                            key={folder.id}
                            type="button"
                            onClick={() => {
                              const current = connector.selectedFolders || [];
                              const next = selected
                                ? current.filter((id) => id !== folder.id)
                                : [...current, folder.id];
                              onUpdateDriveFolders(next);
                            }}
                            className={`rounded-md border px-2.5 py-1 text-xs transition-colors ${
                              selected
                                ? "border-indigo-500 bg-indigo-50 text-indigo-700 dark:border-indigo-500/60 dark:bg-indigo-500/15 dark:text-indigo-300"
                                : "border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 dark:border-slate-800 dark:bg-[#0B0F17] dark:text-slate-400"
                            }`}
                          >
                            {folder.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
            </section>
          );
        })}
      </div>

      {/* Manage / Revoke Permissions Modal */}
      {manageConnector && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          onClick={() => setManageConnector(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-[#111827]"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  {manageConnector.displayName} Permissions
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Strictly read-only permissions granted to FindIt AI.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setManageConnector(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <ul className="mt-4 space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700 dark:border-slate-800 dark:bg-[#0B0F17] dark:text-slate-300">
              {manageConnector.readOnlyScopes.map((scope) => (
                <li key={scope} className="flex items-start gap-2">
                  <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                  <span>{scope}</span>
                </li>
              ))}
            </ul>

            <div className="mt-5 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  onToggleConnection(manageConnector.platform, false);
                  setManageConnector(null);
                }}
                className="rounded-lg border border-red-300 px-3.5 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 dark:border-red-900/60 dark:text-red-400 dark:hover:bg-red-950/40"
              >
                Revoke Access
              </button>
              <button
                type="button"
                onClick={() => setManageConnector(null)}
                className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-500"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
