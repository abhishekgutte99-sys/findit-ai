import { useState } from "react";
import {
  AlertTriangle,
  Camera,
  Check,
  Cloud,
  Copy,
  ExternalLink,
  HardDrive,
  Loader2,
  Lock,
  Mail,
  MessageCircle,
  Moon,
  RefreshCw,
  Search,
  ShieldCheck,
  Sun,
  UserCheck,
} from "lucide-react";
import type { AuthErrorInfo } from "../lib/firebase";
import { parseFirebaseAuthError } from "../lib/firebase";
import { PWAInstallButton } from "./PWAInstallButton";

interface AuthScreenProps {
  theme: "dark" | "light";
  signingIn: boolean;
  authError: AuthErrorInfo | null;
  onToggleTheme: () => void;
  onGoogleSignIn: () => Promise<void>;
}

export function AuthScreen({
  theme,
  signingIn,
  authError,
  onToggleTheme,
  onGoogleSignIn,
}: AuthScreenProps) {
  const [localError, setLocalError] = useState<AuthErrorInfo | null>(null);
  const [copiedDomain, setCopiedDomain] = useState(false);

  const handleSignInClick = async () => {
    setLocalError(null);
    try {
      await onGoogleSignIn();
    } catch (err: unknown) {
      setLocalError(parseFirebaseAuthError(err));
    }
  };

  const activeError = localError || authError;

  const handleCopyHostname = async (hostname: string) => {
    try {
      await navigator.clipboard.writeText(hostname);
      setCopiedDomain(true);
      setTimeout(() => setCopiedDomain(false), 2000);
    } catch {
      setCopiedDomain(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-[#0B0F17] dark:text-slate-100">
      {/* Subtle radial atmosphere */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-40 left-1/4 h-[420px] w-[420px] rounded-full bg-indigo-500/10 blur-[120px] dark:bg-indigo-500/15" />
        <div className="absolute right-1/6 bottom-0 h-[360px] w-[360px] rounded-full bg-cyan-500/8 blur-[120px] dark:bg-cyan-500/10" />
      </div>

      {/* Top Bar — clean 3-zone contract */}
      <header className="relative z-10 mx-auto flex max-w-7xl items-center justify-between gap-8 px-6 py-5 lg:px-10">
        <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
            <Search className="h-4 w-4" />
          </div>
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white">
            FindIt AI
          </span>
        </div>

        <nav className="hidden items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-400 md:flex">
          <a
            href="#sources"
            className="whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 dark:hover:text-white"
          >
            Connected Platforms
          </a>
          <a
            href="#privacy"
            className="whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 dark:hover:text-white"
          >
            Privacy Architecture
          </a>
        </nav>

        <div className="flex items-center gap-2.5 shrink-0">
          <PWAInstallButton />
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </header>

      {/* Main 2-column split */}
      <main className="relative z-10 mx-auto grid max-w-7xl grid-cols-1 items-stretch gap-12 px-6 pt-6 pb-16 lg:grid-cols-12 lg:px-10 lg:pt-12">
        {/* Left column */}
        <section className="flex flex-col justify-between gap-8 lg:col-span-7">
          <div className="space-y-5">
            <p className="text-sm font-medium text-indigo-600 dark:text-indigo-400">
              Personal Multimodal Memory Across Every Device
            </p>
            <h1 className="max-w-2xl font-display text-4xl font-bold tracking-tight text-slate-900 [text-wrap:balance] dark:text-white sm:text-5xl">
              Ask for “my photo in a red shirt” and find it across every platform.
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-slate-600 dark:text-slate-400">
              Connect your real Gmail, Google Drive, Phone Gallery, Local Storage folders, and WhatsApp archives. FindIt AI indexes visual details, outfits, scenes, handwriting, and text into your private cloud vault so anything you saved stays searchable days or months later.
            </p>
          </div>

          {/* Supported Real Platforms */}
          <div
            id="sources"
            className="rounded-xl border border-slate-200 bg-white/90 p-5 backdrop-blur-sm dark:border-slate-800 dark:bg-[#111827]/85"
          >
            <p className="font-display text-xs font-semibold text-slate-900 dark:text-slate-100">
              Connect Your Real Storage Sources After Sign-In
            </p>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {[
                {
                  icon: Mail,
                  title: "Gmail & Attachments",
                  desc: "Live read-only sync for emails, receipts, and photo/PDF attachments.",
                },
                {
                  icon: Cloud,
                  title: "Google Drive",
                  desc: "Browse folders and index real Drive photos, PDFs, and Google Docs.",
                },
                {
                  icon: Camera,
                  title: "Device Gallery",
                  desc: "Index camera roll photos by outfits, scenes, objects, and text.",
                },
                {
                  icon: MessageCircle,
                  title: "WhatsApp Media",
                  desc: "Import WhatsApp chat export .zip files or media folders directly.",
                },
                {
                  icon: HardDrive,
                  title: "Local Storage",
                  desc: "Scan local folders on your laptop or phone with File System Access.",
                },
                {
                  icon: Search,
                  title: "Cloud Memory",
                  desc: "Indexed metadata & thumbnails persist privately in your account.",
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="rounded-lg border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-[#0B0F17]/80"
                  >
                    <Icon className="h-4 w-4 text-indigo-500" />
                    <p className="mt-2 font-display text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {item.title}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {item.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Privacy guarantees */}
          <div
            id="privacy"
            className="grid grid-cols-1 gap-4 border-t border-slate-200 pt-6 dark:border-slate-800/80 sm:grid-cols-3"
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                <ShieldCheck className="h-4 w-4 text-indigo-500" />
                Private Per-User Vault
              </div>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Strict owner-only database rules isolate your indexed memory strictly to your verified account.
              </p>
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                <UserCheck className="h-4 w-4 text-cyan-500" />
                Read-Only Access
              </div>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                FindIt AI only requests read-only permissions for Gmail and Google Drive—never edits or deletes.
              </p>
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                <Lock className="h-4 w-4 text-indigo-500" />
                In-Memory Session Tokens
              </div>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Google access tokens stay strictly in memory and are cleared immediately when you sign out.
              </p>
            </div>
          </div>
        </section>

        {/* Right column: Official Sign in with Google Card */}
        <section className="flex flex-col justify-center lg:col-span-5">
          <div className="rounded-xl border border-slate-200 bg-white/95 p-7 backdrop-blur-md dark:border-slate-800 dark:bg-[#111827]/90 sm:p-8">
            <div className="space-y-2">
              <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                Sign in with Google
              </h2>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                Use your Google Account to open your private FindIt AI vault and connect Gmail, Google Drive, Gallery, Local Storage, and WhatsApp exports.
              </p>
            </div>

            {/* Official Google Sign-In Button styling */}
            <button
              type="button"
              disabled={signingIn}
              onClick={() => void handleSignInClick()}
              className="mt-7 flex w-full items-center justify-center gap-3 rounded-lg border border-slate-300 bg-white px-5 py-3.5 text-sm font-semibold text-slate-900 shadow-xs transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-600 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100"
            >
              {signingIn ? (
                <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
              ) : (
                <svg className="h-5 w-5 shrink-0" viewBox="0 0 48 48" aria-hidden="true">
                  <path
                    fill="#EA4335"
                    d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                  />
                  <path
                    fill="#4285F4"
                    d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                  />
                  <path
                    fill="#34A853"
                    d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                  />
                </svg>
              )}
              <span>{signingIn ? "Connecting to Google..." : "Continue with Google"}</span>
            </button>

            {/* Domain Authorization Assistant when deployed to a new Vercel / custom domain */}
            {activeError?.code === "unauthorized-domain" && activeError.hostname ? (
              <div className="mt-5 space-y-3 rounded-xl border border-amber-300 bg-amber-50/90 p-4 text-xs text-amber-950 dark:border-amber-500/40 dark:bg-amber-950/35 dark:text-amber-100">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                  <div>
                    <p className="font-display font-semibold">
                      One-time domain approval needed for this website URL
                    </p>
                    <p className="mt-1 leading-relaxed text-amber-900/90 dark:text-amber-200/90">
                      Google Sign-In blocks new deployment domains until you approve them once in Firebase Authentication.
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 rounded-lg border border-amber-300/80 bg-white px-3 py-2 dark:border-amber-500/30 dark:bg-[#0B0F17]">
                  <code className="truncate font-mono text-xs text-slate-900 dark:text-amber-200">
                    {activeError.hostname}
                  </code>
                  <button
                    type="button"
                    onClick={() => void handleCopyHostname(activeError.hostname!)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-md bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-slate-800 dark:bg-indigo-600 dark:hover:bg-indigo-500"
                  >
                    {copiedDomain ? (
                      <>
                        <Check className="h-3 w-3" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        Copy Domain
                      </>
                    )}
                  </button>
                </div>

                <ol className="space-y-1.5 pl-1 leading-relaxed text-amber-900/90 dark:text-amber-200/90">
                  <li>
                    1. Open{" "}
                    <strong>Firebase Console → Authentication → Settings → Authorized domains</strong>.
                  </li>
                  <li>
                    2. Click <strong>Add domain</strong>, paste{" "}
                    <code className="font-mono font-semibold">{activeError.hostname}</code>, and save.
                  </li>
                  <li>3. Return here and click Retry below.</li>
                </ol>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {activeError.firebaseSettingsUrl && (
                    <a
                      href={activeError.firebaseSettingsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-2 text-xs font-semibold text-white hover:bg-amber-500"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Open Firebase Authorized Domains
                    </a>
                  )}
                  <button
                    type="button"
                    disabled={signingIn}
                    onClick={() => void handleSignInClick()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400 bg-white px-3 py-2 text-xs font-semibold text-amber-950 hover:bg-amber-100 dark:border-amber-500/40 dark:bg-transparent dark:text-amber-100 dark:hover:bg-amber-500/10"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Retry Sign-In
                  </button>
                </div>
              </div>
            ) : (
              activeError && (
                <div className="mt-4 rounded-lg border border-red-300 bg-red-50 p-3 text-xs leading-relaxed text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300">
                  {activeError.message}
                </div>
              )
            )}

            <div className="mt-6 space-y-3 border-t border-slate-200 pt-5 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
              <p className="font-semibold text-slate-900 dark:text-slate-200">
                How your personal vault works:
              </p>
              <ol className="space-y-2 leading-relaxed">
                <li>1. Choose which sources to sync (Gmail, Google Drive, Gallery, Local Folders, or WhatsApp exports).</li>
                <li>2. Multimodal AI indexes your real photos and documents—identifying outfits, people, places, receipts, and text.</li>
                <li>3. Return anytime from any device and ask naturally to locate the exact file or photo.</li>
              </ol>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
