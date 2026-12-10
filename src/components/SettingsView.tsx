import { useState } from "react";
import {
  Camera,
  Check,
  CheckCircle2,
  Cloud,
  Download,
  HardDrive,
  LogOut,
  Mail,
  MessageCircle,
  Moon,
  ShieldCheck,
  Smartphone,
  Sun,
  Trash2,
} from "lucide-react";
import type {
  DataSourceConnector,
  IndexedItem,
  SourcePlatform,
  UserProfile,
  WorkspaceSettings,
} from "../types/findit";
import { PWAInstallButton } from "./PWAInstallButton";

interface SettingsViewProps {
  profile: UserProfile;
  settings: WorkspaceSettings;
  items: IndexedItem[];
  connectors: DataSourceConnector[];
  hasGoogleToken: boolean;
  onUpdateSettings: (next: Partial<WorkspaceSettings>) => void;
  onOpenDataAccess: () => void;
  onToggleConnection: (platform: SourcePlatform, connect: boolean) => void;
  onPurgeIndex: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

export function SettingsView({
  profile,
  settings,
  items,
  connectors,
  hasGoogleToken,
  onUpdateSettings,
  onOpenDataAccess,
  onToggleConnection,
  onPurgeIndex,
  onSignOut,
}: SettingsViewProps) {
  const [confirmPurge, setConfirmPurge] = useState(false);
  const [purging, setPurging] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleExportIndex = () => {
    const exportPayload = {
      exportedAt: new Date().toISOString(),
      workspaceOwner: profile.email,
      itemCount: items.length,
      items: items.map(
        ({ previewImageUrl: _img, thumbnailDataUrl: _thumb, ...rest }) => rest
      ),
    };
    const blob = new Blob([JSON.stringify(exportPayload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `findit-ai-index-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setStatusMessage("Exported your semantic memory index metadata backup.");
  };

  const handlePurge = async () => {
    setPurging(true);
    try {
      await onPurgeIndex();
      setConfirmPurge(false);
      setStatusMessage("All indexed items have been removed from your private cloud index.");
    } finally {
      setPurging(false);
    }
  };

  const getIcon = (platform: SourcePlatform) => {
    switch (platform) {
      case "Gmail":
        return Mail;
      case "Google Drive":
        return Cloud;
      case "Device Gallery":
        return Camera;
      case "Local Storage":
        return HardDrive;
      case "WhatsApp":
        return MessageCircle;
      default:
        return ShieldCheck;
    }
  };

  return (
    <div className="max-w-3xl space-y-8">
      <div className="border-b border-slate-200 pb-6 dark:border-slate-800">
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Settings & Access to My Data
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Approve or revoke data permissions across Gmail, Google Drive, Gallery, Local Storage, and WhatsApp, and configure your workspace preferences.
        </p>
      </div>

      {statusMessage && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs font-medium text-emerald-700 dark:text-emerald-300">
          <Check className="h-4 w-4 shrink-0" />
          {statusMessage}
        </div>
      )}

      {/* Account Section */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111827]">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3.5">
            {profile.photoURL ? (
              <img
                src={profile.photoURL}
                alt={profile.displayName}
                referrerPolicy="no-referrer"
                className="h-11 w-11 rounded-full object-cover"
              />
            ) : (
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-indigo-600 font-display text-sm font-bold text-white">
                {profile.avatarInitials}
              </div>
            )}
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                {profile.displayName}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {profile.email} · Verified Google Account
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void onSignOut()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-medium text-slate-700 whitespace-nowrap hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </section>

      {/* Access to My Data — Quick Permission Controls right inside Settings */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111827]">
        <div className="flex flex-col justify-between gap-2 border-b border-slate-200 px-6 py-4 dark:border-slate-800 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Access to My Data
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Control which accounts and device folders FindIt AI is allowed to read automatically.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenDataAccess}
            className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400 shrink-0 text-left"
          >
            Open Full Permissions Hub →
          </button>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
          {connectors.map((connector) => {
            const Icon = getIcon(connector.platform);
            const isGoogle =
              connector.platform === "Gmail" || connector.platform === "Google Drive";
            const isApproved = isGoogle
              ? hasGoogleToken && connector.status !== "Permission Required"
              : connector.status === "Connected";

            return (
              <div
                key={connector.id}
                className="flex flex-col justify-between gap-3 px-6 py-4 sm:flex-row sm:items-center"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-slate-900 dark:text-white">
                      {connector.displayName}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {isApproved
                        ? "Approved — automatic read-only access active"
                        : "Not approved yet"}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {isApproved ? (
                    <>
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Approved
                      </span>
                      <button
                        type="button"
                        onClick={() => onToggleConnection(connector.platform, false)}
                        className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        Revoke
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        if (isGoogle) {
                          onToggleConnection(connector.platform, true);
                        } else {
                          onOpenDataAccess();
                        }
                      }}
                      className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
                    >
                      Approve Access
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Installable App & Preferences */}
      <section className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-[#111827]">
        <div className="flex flex-col justify-between gap-4 p-6 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-indigo-500" />
            <div>
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                Install FindIt AI App
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Install as a standalone desktop or mobile app with offline cached previews.
              </p>
            </div>
          </div>
          <PWAInstallButton />
        </div>

        <div className="flex flex-col justify-between gap-4 p-6 sm:flex-row sm:items-center">
          <div>
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Theme Appearance
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Switch between obsidian dark mode and crisp light mode.
            </p>
          </div>
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => onUpdateSettings({ theme: "dark" })}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                settings.theme === "dark"
                  ? "bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              <Moon className="h-3.5 w-3.5" />
              Dark
            </button>
            <button
              type="button"
              onClick={() => onUpdateSettings({ theme: "light" })}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                settings.theme === "light"
                  ? "bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              <Sun className="h-3.5 w-3.5" />
              Light
            </button>
          </div>
        </div>

        <div className="flex flex-col justify-between gap-4 p-6 sm:flex-row sm:items-center">
          <div>
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Voice Search Language
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Language used by the Web Speech API microphone in the Search bar.
            </p>
          </div>
          <select
            value={settings.voiceLanguage}
            onChange={(e) => onUpdateSettings({ voiceLanguage: e.target.value })}
            aria-label="Voice search language"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-[#0B0F17] dark:text-slate-200"
          >
            <option value="en-US">English (US)</option>
            <option value="en-GB">English (UK)</option>
            <option value="en-IN">English (India)</option>
            <option value="hi-IN">Hindi</option>
            <option value="es-ES">Spanish</option>
            <option value="fr-FR">French</option>
            <option value="de-DE">German</option>
            <option value="ja-JP">Japanese</option>
          </select>
        </div>

        <div className="flex flex-col justify-between gap-4 p-6 sm:flex-row sm:items-center">
          <div>
            <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
              Default Results Layout
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Choose whether search results open in visual Grid cards or dense List rows.
            </p>
          </div>
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => onUpdateSettings({ defaultViewMode: "grid" })}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                settings.defaultViewMode === "grid"
                  ? "bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              Grid
            </button>
            <button
              type="button"
              onClick={() => onUpdateSettings({ defaultViewMode: "list" })}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                settings.defaultViewMode === "list"
                  ? "bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              List
            </button>
          </div>
        </div>
      </section>

      {/* Cloud Memory & Data Governance */}
      <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111827]">
        <div>
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
            Private Cloud Semantic Memory & Data Controls
          </h3>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Currently storing{" "}
            <span className="font-mono font-semibold text-slate-800 tabular-nums dark:text-slate-200">
              {items.length}
            </span>{" "}
            indexed items privately under your Google account so you can search them across devices.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={handleExportIndex}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" />
            Export Index JSON
          </button>

          {!confirmPurge ? (
            <button
              type="button"
              onClick={() => setConfirmPurge(true)}
              disabled={items.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 px-3.5 py-2 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-45 dark:border-red-900/60 dark:text-red-400 dark:hover:bg-red-950/40"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Purge Cloud Index
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={purging}
                onClick={() => void handlePurge()}
                className="rounded-lg bg-red-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-500 disabled:opacity-50"
              >
                {purging ? "Purging..." : "Confirm Purge All Items"}
              </button>
              <button
                type="button"
                onClick={() => setConfirmPurge(false)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-600 dark:border-slate-700 dark:text-slate-300"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
