import { useEffect, useState } from "react";
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  MessageSquare,
  Send,
  Trash2,
  X,
} from "lucide-react";
import type { IndexedItem, SearchMatch } from "../types/findit";
import { apiAskFile, formatBytes, isSafeHttpUrl } from "../lib/api";
import { ItemVisualPreview } from "./ItemVisualPreview";

interface ItemPreviewDrawerProps {
  item: IndexedItem | null;
  matchInfo?: SearchMatch;
  highlightQuery?: string;
  onClose: () => void;
  onDelete: (id: string) => void;
}

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

function HighlightedText({ text, query }: { text: string; query?: string }) {
  if (!query || !query.trim()) {
    return <>{text}</>;
  }
  const stopWords = new Set([
    "find",
    "show",
    "where",
    "what",
    "from",
    "with",
    "that",
    "this",
    "about",
    "have",
    "last",
    "month",
    "photo",
    "photograph",
    "card",
  ]);
  const tokens = query
    .toLowerCase()
    .split(/[^a-z0-9_-]+/)
    .filter((w) => w.length >= 3 && !stopWords.has(w))
    .slice(0, 6);

  if (tokens.length === 0) return <>{text}</>;

  const escaped = tokens.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const regex = new RegExp(`(${escaped.join("|")})`, "gi");
  const parts = text.split(regex);

  return (
    <>
      {parts.map((part, idx) => {
        const isMatch = tokens.some((t) => part.toLowerCase() === t);
        return isMatch ? (
          <mark
            key={idx}
            className="rounded-xs bg-indigo-500/25 px-0.5 text-indigo-900 dark:bg-indigo-400/30 dark:text-indigo-100"
          >
            {part}
          </mark>
        ) : (
          <span key={idx}>{part}</span>
        );
      })}
    </>
  );
}

export function ItemPreviewDrawer({
  item,
  matchInfo,
  highlightQuery,
  onClose,
  onDelete,
}: ItemPreviewDrawerProps) {
  const [copied, setCopied] = useState(false);
  const [question, setQuestion] = useState("");
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
  const [asking, setAsking] = useState(false);
  const [askError, setAskError] = useState<string | null>(null);

  useEffect(() => {
    setChatHistory([]);
    setQuestion("");
    setAskError(null);
    setCopied(false);
  }, [item?.id]);

  useEffect(() => {
    if (!item) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [item, onClose]);

  if (!item) return null;

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(item.extractedText || item.visualSummary);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleDownload = () => {
    const downloadableImage = item.previewImageUrl || item.thumbnailDataUrl;
    if (downloadableImage) {
      const a = document.createElement("a");
      a.href = downloadableImage;
      a.download = item.fileName || "findit-item.jpg";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      return;
    }

    const content = [
      `Title: ${item.title}`,
      `Source: ${item.sourcePlatform} (${item.filePath})`,
      `Date: ${item.inferredDate}`,
      item.externalUrl ? `URL: ${item.externalUrl}` : "",
      "",
      "--- AI Visual & Semantic Summary ---",
      item.visualSummary,
      item.visualAttributes ? `\n--- Visual Traits ---\n${item.visualAttributes}` : "",
      "",
      "--- Extracted OCR / Document Text ---",
      item.extractedText,
    ]
      .filter(Boolean)
      .join("\n");

    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${item.fileName.replace(/\.[^.]+$/, "")}_extracted.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleAsk = async (promptText?: string) => {
    const q = (promptText ?? question).trim();
    if (!q || asking) return;
    setAskError(null);
    const nextHistory: ChatMessage[] = [...chatHistory, { role: "user", content: q }];
    setChatHistory(nextHistory);
    setQuestion("");
    setAsking(true);
    try {
      const res = await apiAskFile({
        question: q,
        item,
        history: chatHistory,
      });
      setChatHistory([...nextHistory, { role: "assistant", content: res.answer }]);
    } catch (err: unknown) {
      setAskError(err instanceof Error ? err.message : "Could not get an answer.");
    } finally {
      setAsking(false);
    }
  };

  const suggestedFollowUps =
    item.category === "ID / Receipt"
      ? ["Extract every ID, total, or reference number", "Summarize the key dates"]
      : item.category === "Notes / Whiteboard"
        ? ["Explain the concepts shown in these notes", "Turn this into clean study bullet points"]
        : ["Summarize the 3 most important takeaways", "List any dates, names, or numbers mentioned"];

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={item.title}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-2xl flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-[#0E1420]"
      >
        {/* Drawer Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500 dark:text-slate-400">
              <span>{item.sourcePlatform}</span>
              <span aria-hidden="true">·</span>
              <span>{item.category}</span>
              {matchInfo && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono font-semibold text-cyan-600 tabular-nums dark:text-cyan-400">
                    {matchInfo.relevanceScore}% Match
                  </span>
                </>
              )}
            </div>
            <h2 className="mt-1 font-display text-lg font-bold leading-snug text-slate-900 dark:text-white">
              {item.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close detail preview"
            className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Drawer Scrollable Body */}
        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
          {/* Full Visual Preview */}
          <ItemVisualPreview item={item} variant="drawer" />

          {/* Quick Actions */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void handleCopyText()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap transition-colors hover:bg-indigo-500"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Copied OCR Text" : "Copy Extracted Text"}
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 whitespace-nowrap hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5" />
              Download
            </button>
            {isSafeHttpUrl(item.externalUrl) && (
              <a
                href={item.externalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 whitespace-nowrap hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                {item.sourcePlatform === "Gmail"
                  ? "Open in Gmail"
                  : item.sourcePlatform === "Google Drive"
                    ? "Open in Drive"
                    : "Open Link"}
              </a>
            )}
            <button
              type="button"
              onClick={() => {
                onDelete(item.id);
                onClose();
              }}
              className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-red-600 whitespace-nowrap hover:bg-red-50 dark:border-slate-800 dark:text-red-400 dark:hover:bg-red-950/40"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Remove
            </button>
          </div>

          {/* Match Explanation if opened from search */}
          {matchInfo && (
            <div className="rounded-lg border border-indigo-200 bg-indigo-50/60 p-4 dark:border-indigo-500/25 dark:bg-indigo-950/30">
              <p className="text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                Why FindIt AI matched this item
              </p>
              <p className="mt-1 text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                {matchInfo.explanation}
              </p>
            </div>
          )}

          {/* AI Visual & Semantic Summary */}
          <div className="space-y-1.5">
            <h3 className="font-display text-xs font-semibold text-slate-900 dark:text-slate-100">
              AI Visual & Semantic Summary
            </h3>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {item.visualSummary}
            </p>
          </div>

          {/* Detected Visual Attributes (Clothing, People, Scene) */}
          {item.visualAttributes && item.visualAttributes.trim().length > 0 && (
            <div className="space-y-1.5 rounded-lg border border-slate-200 bg-slate-50/80 p-3.5 dark:border-slate-800 dark:bg-[#0B0F17]">
              <h3 className="font-display text-xs font-semibold text-slate-900 dark:text-slate-100">
                Detected Visual Traits (Clothing, People & Scene)
              </h3>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {item.visualAttributes}
              </p>
            </div>
          )}

          {/* Extracted OCR / Document Text */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-xs font-semibold text-slate-900 dark:text-slate-100">
                Extracted OCR & Document Text
              </h3>
              <span className="font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                {item.extractedText.length} chars
              </span>
            </div>
            <pre className="max-h-56 overflow-y-auto whitespace-pre-wrap rounded-lg border border-slate-200 bg-slate-50 p-4 font-mono text-xs leading-relaxed text-slate-800 dark:border-slate-800 dark:bg-[#090D16] dark:text-slate-300">
              <HighlightedText text={item.extractedText} query={highlightQuery} />
            </pre>
          </div>

          {/* Structured Metadata Table */}
          <div className="border-t border-slate-200 pt-5 dark:border-slate-800">
            <h3 className="font-display text-xs font-semibold text-slate-900 dark:text-slate-100">
              Index Metadata
            </h3>
            <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-2.5 text-xs sm:grid-cols-2">
              <div className="flex justify-between gap-2 border-b border-slate-100 pb-2 dark:border-slate-800/70">
                <dt className="text-slate-500 dark:text-slate-400">Source</dt>
                <dd className="font-medium text-slate-900 dark:text-slate-100">
                  {item.sourcePlatform}
                </dd>
              </div>
              <div className="flex justify-between gap-2 border-b border-slate-100 pb-2 dark:border-slate-800/70">
                <dt className="text-slate-500 dark:text-slate-400">Inferred Date</dt>
                <dd className="font-mono font-medium text-slate-900 tabular-nums dark:text-slate-100">
                  {item.inferredDate}
                </dd>
              </div>
              <div className="flex justify-between gap-2 border-b border-slate-100 pb-2 dark:border-slate-800/70 sm:col-span-2">
                <dt className="shrink-0 text-slate-500 dark:text-slate-400">File Path</dt>
                <dd className="truncate font-mono text-slate-800 dark:text-slate-200">
                  {item.filePath}
                </dd>
              </div>
              <div className="flex justify-between gap-2 border-b border-slate-100 pb-2 dark:border-slate-800/70">
                <dt className="text-slate-500 dark:text-slate-400">File Name</dt>
                <dd className="truncate font-mono text-slate-800 dark:text-slate-200">
                  {item.fileName}
                </dd>
              </div>
              <div className="flex justify-between gap-2 border-b border-slate-100 pb-2 dark:border-slate-800/70">
                <dt className="text-slate-500 dark:text-slate-400">Size</dt>
                <dd className="font-mono text-slate-800 tabular-nums dark:text-slate-200">
                  {formatBytes(item.fileSizeBytes)}
                </dd>
              </div>
              <div className="flex justify-between gap-2 sm:col-span-2">
                <dt className="shrink-0 text-slate-500 dark:text-slate-400">Semantic Tags</dt>
                <dd className="text-right text-slate-700 dark:text-slate-300">
                  {item.tags.join(" · ")}
                </dd>
              </div>
            </dl>
          </div>

          {/* Ask Follow-Up About This File */}
          <div className="space-y-3 border-t border-slate-200 pt-5 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-indigo-500" />
              <h3 className="font-display text-xs font-semibold text-slate-900 dark:text-slate-100">
                Ask Follow-up About This File
              </h3>
            </div>

            {chatHistory.length === 0 && (
              <div className="flex flex-wrap gap-2">
                {suggestedFollowUps.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void handleAsk(prompt)}
                    className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-700 hover:border-indigo-400 hover:text-indigo-700 dark:border-slate-800 dark:bg-[#111827] dark:text-slate-300 dark:hover:border-indigo-500/60 dark:hover:text-indigo-300"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            )}

            {chatHistory.length > 0 && (
              <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-[#090D16]">
                {chatHistory.map((msg, i) => (
                  <div
                    key={i}
                    className={`text-xs leading-relaxed ${
                      msg.role === "user"
                        ? "font-semibold text-indigo-700 dark:text-indigo-300"
                        : "whitespace-pre-wrap text-slate-800 dark:text-slate-200"
                    }`}
                  >
                    <span className="mr-1.5 text-[11px] font-mono text-slate-400">
                      {msg.role === "user" ? "You:" : "FindIt AI:"}
                    </span>
                    {msg.content}
                  </div>
                ))}
                {asking && (
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-500" />
                    Reading file details...
                  </div>
                )}
              </div>
            )}

            {askError && (
              <p className="text-xs text-red-600 dark:text-red-400">{askError}</p>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleAsk();
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Ask a specific question about this file..."
                className="flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-[#0B0F17] dark:text-white"
              />
              <button
                type="submit"
                disabled={asking || !question.trim()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap hover:bg-slate-800 disabled:opacity-50 dark:bg-indigo-600 dark:hover:bg-indigo-500"
              >
                <Send className="h-3.5 w-3.5" />
                Ask
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
