import { useState } from "react";
import {
  ArrowRight,
  Check,
  Lock,
  Moon,
  Search,
  ShieldCheck,
  Sun,
  UserCheck,
  X,
} from "lucide-react";
import type { UserSession } from "../types/findit";

interface AuthScreenProps {
  theme: "dark" | "light";
  onToggleTheme: () => void;
  onAuthenticated: (session: UserSession, isNewUser: boolean) => void;
}

export function AuthScreen({
  theme,
  onToggleTheme,
  onAuthenticated,
}: AuthScreenProps) {
  const [authTab, setAuthTab] = useState<"signin" | "signup">("signin");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [showGoogleModal, setShowGoogleModal] = useState(false);

  const handleEmailSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setError("Please enter a valid email address.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    const derivedName =
      authTab === "signup" && fullName.trim()
        ? fullName.trim()
        : trimmedEmail
            .split("@")[0]
            .replace(/[._-]+/g, " ")
            .replace(/\b\w/g, (c) => c.toUpperCase());

    const initials = derivedName
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0].toUpperCase())
      .join("");

    onAuthenticated(
      {
        id: `user-${Date.now()}`,
        name: derivedName,
        email: trimmedEmail,
        provider: "email",
        avatarInitials: initials || "FI",
        signedInAt: new Date().toISOString(),
        onboardingCompleted: authTab === "signin",
      },
      authTab === "signup"
    );
  };

  const handleGoogleAuthorize = () => {
    setShowGoogleModal(false);
    onAuthenticated(
      {
        id: "user-google-sarah",
        name: "Sarah Jenkins",
        email: "sarah.jenkins@gmail.com",
        provider: "google",
        avatarInitials: "SJ",
        signedInAt: new Date().toISOString(),
        onboardingCompleted: false,
      },
      true
    );
  };

  const handleInstantDemo = () => {
    onAuthenticated(
      {
        id: "user-demo-workspace",
        name: "Sarah Jenkins",
        email: "sarah.jenkins@gmail.com",
        provider: "demo",
        avatarInitials: "SJ",
        signedInAt: new Date().toISOString(),
        onboardingCompleted: true,
      },
      false
    );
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
          <a href="#preview" className="whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 dark:hover:text-white">
            Multimodal Search
          </a>
          <a href="#privacy" className="whitespace-nowrap shrink-0 transition-colors hover:text-slate-900 dark:hover:text-white">
            Privacy Architecture
          </a>
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={handleInstantDemo}
            className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white whitespace-nowrap shrink-0 transition-colors hover:bg-indigo-500"
          >
            Try Instant Demo
          </button>
        </div>
      </header>

      {/* Main 2-column split */}
      <main className="relative z-10 mx-auto grid max-w-7xl grid-cols-1 items-stretch gap-12 px-6 pt-6 pb-16 lg:grid-cols-12 lg:px-10 lg:pt-12">
        {/* Left column: Value prop + real visual preview */}
        <section className="flex flex-col justify-between gap-8 lg:col-span-7">
          <div className="space-y-5">
            <p className="text-sm font-medium text-indigo-600 dark:text-indigo-400">
              Personal Semantic Memory Platform
            </p>
            <h1 className="max-w-2xl font-display text-4xl font-bold tracking-tight text-slate-900 [text-wrap:balance] dark:text-white sm:text-5xl">
              Search everything you saved by what you actually remember.
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-slate-600 dark:text-slate-400">
              FindIt AI indexes your photos, whiteboards, screenshots, PDFs, emails, and bookmarks with multimodal vision and OCR—so you can ask natural questions instead of digging through forgotten filenames.
            </p>
          </div>

          {/* Live visual proof showcase using real generated imagery */}
          <div
            id="preview"
            className="rounded-xl border border-slate-200 bg-white/90 p-5 backdrop-blur-sm dark:border-slate-800 dark:bg-[#111827]/85"
          >
            <div className="flex items-center gap-3 border-b border-slate-200/80 pb-3.5 dark:border-slate-800">
              <Search className="h-4 w-4 shrink-0 text-indigo-500" />
              <span className="text-sm font-medium text-slate-800 dark:text-slate-200">
                “Find the photograph of my Python notes from last month”
              </span>
              <span className="ml-auto font-mono text-xs font-medium text-cyan-600 tabular-nums dark:text-cyan-400">
                98% match
              </span>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="overflow-hidden rounded-lg border border-slate-200 dark:border-slate-800">
                <img
                  src="/src/assets/images/sample_python_notes_1796907739061.jpg"
                  alt="Classroom whiteboard with Python deep learning notes"
                  referrerPolicy="no-referrer"
                  className="aspect-[16/10] w-full object-cover"
                />
                <div className="bg-slate-50 p-3 dark:bg-[#0D1320]">
                  <p className="truncate font-display text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Deep Learning Whiteboard — Python Notes
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Google Photos · OCR matched <span className="font-mono text-indigo-600 dark:text-indigo-400">def forward_pass</span>
                  </p>
                </div>
              </div>

              <div className="overflow-hidden rounded-lg border border-slate-200 dark:border-slate-800">
                <img
                  src="/src/assets/images/sample_college_id_1796907738640.jpg"
                  alt="University of British Columbia student ID card on desk"
                  referrerPolicy="no-referrer"
                  className="aspect-[16/10] w-full object-cover"
                />
                <div className="bg-slate-50 p-3 dark:bg-[#0D1320]">
                  <p className="truncate font-display text-xs font-semibold text-slate-900 dark:text-slate-100">
                    UBC Student ID Card — Front
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Google Photos · Direct answer <span className="font-mono text-cyan-600 dark:text-cyan-400">4920SB16</span>
                  </p>
                </div>
              </div>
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
                Zero AI Training
              </div>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Your photos, emails, and documents are never used to train external models.
              </p>
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                <UserCheck className="h-4 w-4 text-cyan-500" />
                Read-Only Scopes
              </div>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Explicit per-source consent with selective folder controls and zero write access.
              </p>
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                <Lock className="h-4 w-4 text-indigo-500" />
                Revocable Anytime
              </div>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                Disconnect any source or purge your local semantic index in one click.
              </p>
            </div>
          </div>
        </section>

        {/* Right column: Auth card */}
        <section className="flex flex-col justify-center lg:col-span-5">
          <div className="rounded-xl border border-slate-200 bg-white/95 p-7 backdrop-blur-md dark:border-slate-800 dark:bg-[#111827]/90 sm:p-8">
            <div className="space-y-1.5">
              <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                {authTab === "signin" ? "Sign in to FindIt AI" : "Create your memory vault"}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Connect your storage sources and search across every file with natural language.
              </p>
            </div>

            {/* Instant Demo CTA */}
            <button
              type="button"
              onClick={handleInstantDemo}
              className="mt-6 flex w-full items-center justify-between rounded-lg bg-indigo-600 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-indigo-500"
            >
              <span>Try Instant Demo Workspace</span>
              <ArrowRight className="h-4 w-4 shrink-0" />
            </button>
            <p className="mt-2 text-center text-xs text-slate-500 dark:text-slate-400">
              Pre-loaded with 10 real photos, PDFs, emails, and bookmarks ready to search
            </p>

            {/* Google OAuth */}
            <button
              type="button"
              onClick={() => setShowGoogleModal(true)}
              className="mt-5 flex w-full items-center justify-center gap-2.5 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
                />
              </svg>
              Continue with Google
            </button>

            <div className="my-6 flex items-center gap-3 text-xs text-slate-400 dark:text-slate-500">
              <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
              <span>or continue with email</span>
              <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
            </div>

            {/* Sign In / Sign Up segmented toggle */}
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-900">
              <button
                type="button"
                onClick={() => {
                  setAuthTab("signin");
                  setError(null);
                }}
                className={`rounded-md py-2 text-xs font-semibold transition-colors ${
                  authTab === "signin"
                    ? "bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthTab("signup");
                  setError(null);
                }}
                className={`rounded-md py-2 text-xs font-semibold transition-colors ${
                  authTab === "signup"
                    ? "bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                }`}
              >
                Sign Up
              </button>
            </div>

            <form onSubmit={handleEmailSubmit} className="mt-4 space-y-4">
              {authTab === "signup" && (
                <div>
                  <label
                    htmlFor="auth-name"
                    className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Full name
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Alex Rivera"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-[#0B0F17] dark:text-white dark:placeholder:text-slate-500"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="auth-email"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Email address
                </label>
                <input
                  id="auth-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@domain.com"
                  required
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-[#0B0F17] dark:text-white dark:placeholder:text-slate-500"
                />
              </div>

              <div>
                <label
                  htmlFor="auth-password"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Password
                </label>
                <input
                  id="auth-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  required
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-[#0B0F17] dark:text-white dark:placeholder:text-slate-500"
                />
              </div>

              {error && (
                <p className="text-xs font-medium text-red-600 dark:text-red-400">
                  {error}
                </p>
              )}

              <button
                type="submit"
                className="w-full rounded-lg border border-slate-900 bg-slate-900 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 dark:border-slate-700 dark:bg-slate-100 dark:text-slate-950 dark:hover:bg-white"
              >
                {authTab === "signin" ? "Sign In" : "Create Account & Choose Sources"}
              </button>
            </form>
          </div>
        </section>
      </main>

      {/* Google OAuth Consent Modal */}
      {showGoogleModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="google-consent-title"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-[#111827]">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3
                  id="google-consent-title"
                  className="font-display text-lg font-bold text-slate-900 dark:text-white"
                >
                  Sign in with Google
                </h3>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  FindIt AI requests basic profile verification first. Storage connectors remain individually controllable inside your Sources Hub.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGoogleModal(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-[#0B0F17]">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-indigo-600 font-display text-sm font-bold text-white">
                  SJ
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    Sarah Jenkins
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    sarah.jenkins@gmail.com
                  </p>
                </div>
              </div>
              <ul className="mt-4 space-y-2 border-t border-slate-200 pt-3 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-300">
                <li className="flex items-center gap-2">
                  <Check className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                  Verify your profile name and email address
                </li>
                <li className="flex items-center gap-2">
                  <Check className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                  Configure Gmail, Drive, and Photos scopes individually next
                </li>
              </ul>
            </div>

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowGoogleModal(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleGoogleAuthorize}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500"
              >
                Continue as Sarah
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
