import { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Database,
  LogOut,
  RefreshCw,
  Settings,
  ShieldCheck,
  UserPlus,
} from "lucide-react";
import type { UserProfile } from "../types/findit";

interface GoogleAccountMenuProps {
  profile: UserProfile;
  hasGoogleToken: boolean;
  indexedCount: number;
  onSwitchAccount: () => Promise<void>;
  onReconnectGoogle: () => Promise<void>;
  onOpenSources: () => void;
  onOpenSettings: () => void;
  onSignOut: () => Promise<void>;
}

export function GoogleAccountMenu({
  profile,
  hasGoogleToken,
  indexedCount,
  onSwitchAccount,
  onReconnectGoogle,
  onOpenSources,
  onOpenSettings,
  onSignOut,
}: GoogleAccountMenuProps) {
  const [open, setOpen] = useState(false);
  const [busyAction, setBusyAction] = useState<"switch" | "reconnect" | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleEsc);
    };
  }, [open]);

  const handleSwitch = async () => {
    setBusyAction("switch");
    try {
      await onSwitchAccount();
      setOpen(false);
    } catch {
      // Errors surfaced at App level
    } finally {
      setBusyAction(null);
    }
  };

  const handleReconnect = async () => {
    setBusyAction("reconnect");
    try {
      await onReconnectGoogle();
    } catch {
      // Ignore if cancelled
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Google Account"
        aria-expanded={open}
        className="flex h-9 w-9 items-center justify-center rounded-full ring-2 ring-transparent transition-all hover:ring-indigo-500/40 focus:outline-none focus:ring-indigo-500"
      >
        {profile.photoURL ? (
          <img
            src={profile.photoURL}
            alt={profile.displayName}
            referrerPolicy="no-referrer"
            className="h-8 w-8 rounded-full object-cover"
          />
        ) : (
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-600 font-display text-xs font-bold text-white">
            {profile.avatarInitials}
          </div>
        )}
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-2.5 w-80 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-[#111827]"
        >
          {/* Google-style Profile Header */}
          <div className="flex flex-col items-center border-b border-slate-200 px-5 pt-5 pb-4 text-center dark:border-slate-800">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {profile.email}
            </p>
            <div className="mt-3">
              {profile.photoURL ? (
                <img
                  src={profile.photoURL}
                  alt={profile.displayName}
                  referrerPolicy="no-referrer"
                  className="h-16 w-16 rounded-full object-cover ring-2 ring-slate-200 dark:ring-slate-700"
                />
              ) : (
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-indigo-600 font-display text-xl font-bold text-white">
                  {profile.avatarInitials}
                </div>
              )}
            </div>
            <h3 className="mt-2.5 font-display text-base font-semibold text-slate-900 dark:text-white">
              Hi, {profile.displayName.split(" ")[0]}!
            </h3>
            <p className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
              {indexedCount} indexed memories in your private vault
            </p>

            {/* Live Google Workspace Status */}
            <div className="mt-3.5 flex w-full items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-left dark:border-slate-800 dark:bg-[#0B0F17]">
              <div className="flex items-center gap-2 text-xs">
                {hasGoogleToken ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                ) : (
                  <ShieldCheck className="h-4 w-4 shrink-0 text-amber-500" />
                )}
                <span className="font-medium text-slate-700 dark:text-slate-200">
                  {hasGoogleToken ? "Gmail & Drive Live" : "Reconnect Gmail/Drive"}
                </span>
              </div>
              {!hasGoogleToken && (
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => void handleReconnect()}
                  className="inline-flex items-center gap-1 rounded-md bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
                >
                  <RefreshCw
                    className={`h-3 w-3 ${busyAction === "reconnect" ? "animate-spin" : ""}`}
                  />
                  Connect
                </button>
              )}
            </div>
          </div>

          {/* Account Actions */}
          <div className="divide-y divide-slate-100 p-2 dark:divide-slate-800/80">
            <div className="space-y-0.5 pb-1">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onOpenSources();
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Database className="h-4 w-4 text-slate-400" />
                Manage Connected Sources
              </button>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onOpenSettings();
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Settings className="h-4 w-4 text-slate-400" />
                Workspace & Privacy Settings
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5 pt-2">
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => void handleSwitch()}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <UserPlus className="h-3.5 w-3.5" />
                Switch Account
              </button>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  void onSignOut();
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign out
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
