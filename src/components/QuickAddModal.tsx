import { useRef, useState } from "react";
import { Globe, Loader2, Upload, X } from "lucide-react";
import type { SourcePlatform } from "../types/findit";

interface QuickAddModalProps {
  open: boolean;
  onClose: () => void;
  onIndexFiles: (files: File[], platform: SourcePlatform) => Promise<void>;
  onImportWhatsAppZip: (zipFile: File) => Promise<void>;
  onIndexUrl: (url: string) => Promise<void>;
}

export function QuickAddModal({
  open,
  onClose,
  onIndexFiles,
  onImportWhatsAppZip,
  onIndexUrl,
}: QuickAddModalProps) {
  const [tab, setTab] = useState<"file" | "link">("file");
  const [platform, setPlatform] = useState<SourcePlatform>("Device Gallery");
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  if (!open) return null;

  const handleFilesSelected = async (files: File[]) => {
    if (!files.length) return;
    onClose();

    const zipFiles = files.filter((f) => f.name.toLowerCase().endsWith(".zip"));
    const regularFiles = files.filter((f) => !f.name.toLowerCase().endsWith(".zip"));

    for (const z of zipFiles) {
      await onImportWhatsAppZip(z);
    }
    if (regularFiles.length > 0) {
      await onIndexFiles(regularFiles, platform);
    }
  };

  const handleUrlSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmed = url.trim();
    if (!trimmed) return;
    const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    setBusy(true);
    try {
      await onIndexUrl(normalized);
      setUrl("");
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not fetch and index URL.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-add-title"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-[#111827]"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="quick-add-title"
              className="font-display text-lg font-bold text-slate-900 dark:text-white"
            >
              Index Photos, WhatsApp Exports, or Links
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              AI analyzes clothing colors, scenes, people, OCR text, and dates into your private searchable memory.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => setTab("file")}
            className={`rounded-md py-2 text-xs font-semibold transition-colors ${
              tab === "file"
                ? "bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white"
                : "text-slate-600 dark:text-slate-400"
            }`}
          >
            Upload Photos / PDFs / .ZIP
          </button>
          <button
            type="button"
            onClick={() => setTab("link")}
            className={`rounded-md py-2 text-xs font-semibold transition-colors ${
              tab === "link"
                ? "bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white"
                : "text-slate-600 dark:text-slate-400"
            }`}
          >
            Save & Summarize Link
          </button>
        </div>

        {tab === "file" ? (
          <div className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="quick-add-source"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Source Platform
              </label>
              <select
                id="quick-add-source"
                value={platform}
                onChange={(e) => setPlatform(e.target.value as SourcePlatform)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-[#0B0F17] dark:text-white"
              >
                <option value="Device Gallery">Device Gallery (Camera Roll)</option>
                <option value="WhatsApp">WhatsApp Media & Chat (.zip)</option>
                <option value="Local Storage">Local Computer / Device Storage</option>
                <option value="Google Drive">Google Drive</option>
                <option value="Gmail">Gmail & Attachments</option>
              </select>
            </div>

            <input
              ref={fileRef}
              type="file"
              multiple
              accept="image/*,.pdf,.zip,.txt,.md,.eml,.csv,.json"
              className="hidden"
              onChange={(e) => {
                const files = Array.from(e.target.files || []);
                void handleFilesSelected(files);
                e.target.value = "";
              }}
            />

            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const files = Array.from(e.dataTransfer.files || []);
                void handleFilesSelected(files);
              }}
              onClick={() => fileRef.current?.click()}
              className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50 px-6 py-10 text-center transition-colors hover:border-indigo-500 dark:border-slate-700 dark:bg-[#0B0F17]"
            >
              <Upload className="h-7 w-7 text-indigo-500" />
              <p className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">
                Click to select files or drag and drop
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Supports JPG, PNG, WebP, PDF, WhatsApp .zip exports, EML, Markdown, and Text files
              </p>
            </div>
          </div>
        ) : (
          <form onSubmit={handleUrlSubmit} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="quick-add-url"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Public Webpage URL
              </label>
              <div className="relative mt-1.5">
                <Globe className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="quick-add-url"
                  type="text"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://github.com/..."
                  className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-[#0B0F17] dark:text-white"
                />
              </div>
            </div>
            {error && (
              <p className="text-xs font-medium text-red-600 dark:text-red-400">
                {error}
              </p>
            )}
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy || !url.trim()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Fetch & Index
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
