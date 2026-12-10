import { useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowUpRight,
  Calendar,
  FileType,
  HardDrive,
  LayoutGrid,
  List,
  Loader2,
  Mic,
  MicOff,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import type {
  IndexedItem,
  ItemCategory,
  SearchMatch,
  SemanticSearchResponse,
  SourcePlatform,
} from "../types/findit";
import { ItemVisualPreview } from "./ItemVisualPreview";

interface SearchWorkspaceViewProps {
  items: IndexedItem[];
  loadingItems: boolean;
  hasGoogleToken: boolean;
  query: string;
  onQueryChange: (q: string) => void;
  searchResult: SemanticSearchResponse | null;
  searching: boolean;
  searchStatusText: string | null;
  searchError: string | null;
  voiceLanguage: string;
  viewMode: "grid" | "list";
  onViewModeChange: (mode: "grid" | "list") => void;
  onRunSearch: (q: string) => Promise<void>;
  onClearSearch: () => void;
  onSelectItem: (item: IndexedItem) => void;
  onOpenSources: () => void;
  onApproveGoogleAccess: () => Promise<void>;
}

const SOURCE_FILTERS: Array<"All" | SourcePlatform> = [
  "All",
  "Gmail",
  "Google Drive",
  "Device Gallery",
  "Local Storage",
  "WhatsApp",
];

const CATEGORY_FILTERS: Array<"All" | ItemCategory> = [
  "All",
  "Photo",
  "Screenshot",
  "Document / PDF",
  "Notes / Whiteboard",
  "ID / Receipt",
  "Saved Link",
  "Email Attachment",
  "WhatsApp Media",
];

const SUGGESTED_PROMPTS = [
  "Find my photo wearing a red shirt",
  "Show me flight tickets, invoices, or receipts from Gmail",
  "Find photos or PDFs shared on WhatsApp",
  "Show me handwritten notes, whiteboards, or screenshots",
  "Find my ID card or important document",
];

type DateRangeFilter = "all" | "30d" | "90d" | "year";

export function SearchWorkspaceView({
  items,
  loadingItems,
  hasGoogleToken,
  query,
  onQueryChange,
  searchResult,
  searching,
  searchStatusText,
  searchError,
  voiceLanguage,
  viewMode,
  onViewModeChange,
  onRunSearch,
  onClearSearch,
  onSelectItem,
  onOpenSources,
  onApproveGoogleAccess,
}: SearchWorkspaceViewProps) {
  const [sourceFilter, setSourceFilter] = useState<"All" | SourcePlatform>("All");
  const [categoryFilter, setCategoryFilter] = useState<"All" | ItemCategory>("All");
  const [dateRange, setDateRange] = useState<DateRangeFilter>("all");
  const [listening, setListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);

  const matchMap = useMemo(() => {
    const map = new Map<string, SearchMatch>();
    if (searchResult?.matches) {
      for (const m of searchResult.matches) {
        map.set(m.id, m);
      }
    }
    return map;
  }, [searchResult]);

  const filteredItems = useMemo(() => {
    const now = Date.now();
    const baseList = searchResult
      ? searchResult.matches
          .map((m) => items.find((i) => i.id === m.id))
          .filter((i): i is IndexedItem => Boolean(i))
      : items;

    return baseList.filter((item) => {
      if (sourceFilter !== "All" && item.sourcePlatform !== sourceFilter) {
        return false;
      }
      if (categoryFilter !== "All" && item.category !== categoryFilter) {
        return false;
      }
      if (dateRange !== "all") {
        const itemTime = new Date(item.inferredDate).getTime();
        if (!Number.isNaN(itemTime)) {
          const days = (now - itemTime) / (1000 * 60 * 60 * 24);
          if (dateRange === "30d" && days > 35) return false;
          if (dateRange === "90d" && days > 95) return false;
          if (dateRange === "year" && days > 366) return false;
        }
      }
      return true;
    });
  }, [items, searchResult, sourceFilter, categoryFilter, dateRange]);

  const citedItems = useMemo(() => {
    if (!searchResult?.citedItemIds?.length) return [];
    return searchResult.citedItemIds
      .map((id) => items.find((i) => i.id === id))
      .filter((i): i is IndexedItem => Boolean(i));
  }, [searchResult, items]);

  const handleVoiceToggle = () => {
    setVoiceError(null);
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        onresult: (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        onresult: (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
        stop: () => void;
      };
    };

    const SpeechCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechCtor) {
      setVoiceError("Voice input is not supported in this browser. Type your query directly.");
      return;
    }

    try {
      const recognition = new SpeechCtor();
      recognition.lang = voiceLanguage || "en-US";
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      recognition.onresult = (event) => {
        const transcript = event.results[0]?.[0]?.transcript?.trim();
        if (transcript) {
          onQueryChange(transcript);
          void onRunSearch(transcript);
        }
      };
      recognition.onerror = () => {
        setListening(false);
        setVoiceError("Could not capture audio. Check microphone permissions and try again.");
      };
      recognition.onend = () => {
        setListening(false);
      };
      recognitionRef.current = recognition;
      setListening(true);
      recognition.start();
    } catch {
      setListening(false);
      setVoiceError("Unable to start voice recognition.");
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) {
      onClearSearch();
      return;
    }
    void onRunSearch(query.trim());
  };

  const hasActiveFilters =
    sourceFilter !== "All" || categoryFilter !== "All" || dateRange !== "all";

  return (
    <div className="space-y-7">
      {/* Hero Natural Language Search Section */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111827] sm:p-7">
        <div className="max-w-3xl">
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 [text-wrap:balance] dark:text-white sm:text-3xl">
            Ask your personal memory anything
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            Searching across{" "}
            <span className="font-mono font-medium text-slate-900 tabular-nums dark:text-slate-200">
              {items.length}
            </span>{" "}
            indexed memories
            {hasGoogleToken
              ? " plus live read-only Gmail & Google Drive access."
              : ". Approve Gmail & Drive access to search your inbox and Drive live."}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-5">
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => onQueryChange(e.target.value)}
                placeholder="Try: Find my photo in a red shirt, or Show me my receipt from Gmail..."
                aria-label="Natural language search query"
                className="w-full rounded-lg border border-slate-300 bg-slate-50 py-3.5 pr-20 pl-11 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-[#0B0F17] dark:text-white dark:placeholder:text-slate-500 dark:focus:border-indigo-500 dark:focus:bg-[#0B0F17]"
              />
              <div className="absolute top-1/2 right-2.5 flex -translate-y-1/2 items-center gap-1">
                {query && (
                  <button
                    type="button"
                    onClick={onClearSearch}
                    aria-label="Clear search query"
                    className="rounded-md p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleVoiceToggle}
                  aria-label={listening ? "Stop voice input" : "Start voice search"}
                  title="Voice search"
                  className={`rounded-md p-1.5 transition-colors ${
                    listening
                      ? "bg-red-500/15 text-red-500"
                      : "text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
                  }`}
                >
                  {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={searching || (!hasGoogleToken && items.length === 0)}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-6 py-3.5 text-sm font-semibold text-white whitespace-nowrap shrink-0 transition-colors hover:bg-indigo-500 disabled:opacity-50"
            >
              {searching ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Searching...
                </>
              ) : (
                "Semantic Search"
              )}
            </button>
          </div>
        </form>

        {voiceError && (
          <p className="mt-2.5 text-xs text-amber-600 dark:text-amber-400">
            {voiceError}
          </p>
        )}

        {(items.length > 0 || hasGoogleToken) && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Try asking:
            </span>
            {SUGGESTED_PROMPTS.map((example) => (
              <button
                key={example}
                type="button"
                onClick={() => {
                  onQueryChange(example);
                  void onRunSearch(example);
                }}
                className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-left text-xs text-slate-700 transition-colors hover:border-indigo-400/60 hover:bg-indigo-50/70 hover:text-indigo-700 dark:border-slate-800 dark:bg-[#0B0F17] dark:text-slate-300 dark:hover:border-indigo-500/50 dark:hover:bg-indigo-500/10 dark:hover:text-indigo-300"
              >
                {example}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Filter Toolbar */}
      {items.length > 0 && (
        <section className="flex flex-col justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800 xl:flex-row xl:items-center">
          <div
            role="tablist"
            aria-label="Filter by source platform"
            className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-[#111827]"
          >
            {SOURCE_FILTERS.map((source) => {
              const active = sourceFilter === source;
              return (
                <button
                  key={source}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSourceFilter(source)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                    active
                      ? "bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white"
                      : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
                  }`}
                >
                  {source === "Web Links"
                    ? "Links"
                    : source === "Device Gallery"
                      ? "Gallery"
                      : source}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <label className="relative flex items-center">
              <FileType className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-400" />
              <select
                aria-label="Filter by file type"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value as "All" | ItemCategory)}
                className="rounded-lg border border-slate-200 bg-white py-1.5 pr-7 pl-8 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none dark:border-slate-800 dark:bg-[#111827] dark:text-slate-300"
              >
                {CATEGORY_FILTERS.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat === "All" ? "All Types" : cat}
                  </option>
                ))}
              </select>
            </label>

            <label className="relative flex items-center">
              <Calendar className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-400" />
              <select
                aria-label="Filter by date range"
                value={dateRange}
                onChange={(e) => setDateRange(e.target.value as DateRangeFilter)}
                className="rounded-lg border border-slate-200 bg-white py-1.5 pr-7 pl-8 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none dark:border-slate-800 dark:bg-[#111827] dark:text-slate-300"
              >
                <option value="all">Any Date</option>
                <option value="30d">Last 30 Days</option>
                <option value="90d">Last 90 Days</option>
                <option value="year">Past 12 Months</option>
              </select>
            </label>

            <div className="flex items-center rounded-lg border border-slate-200 bg-white p-0.5 dark:border-slate-800 dark:bg-[#111827]">
              <button
                type="button"
                onClick={() => onViewModeChange("grid")}
                aria-label="Grid view"
                className={`rounded-md p-1.5 transition-colors ${
                  viewMode === "grid"
                    ? "bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-white"
                    : "text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onViewModeChange("list")}
                aria-label="List view"
                className={`rounded-md p-1.5 transition-colors ${
                  viewMode === "list"
                    ? "bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-white"
                    : "text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                }`}
              >
                <List className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Search Error Alert */}
      {searchError && (
        <div className="flex items-start gap-3 rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div className="space-y-1">
            <p className="font-medium">Semantic search could not complete</p>
            <p className="text-xs opacity-90">{searchError}</p>
          </div>
        </div>
      )}

      {/* Direct Answer Synthesis Card */}
      {!searching && searchResult?.directAnswer && (
        <section className="rounded-xl border border-indigo-500/35 bg-indigo-50/70 p-5 dark:border-indigo-500/30 dark:bg-indigo-950/25">
          <div className="flex items-center gap-2 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
            <Sparkles className="h-3.5 w-3.5 shrink-0" />
            Found in Your Personal Memory
          </div>
          <p className="mt-2 text-sm leading-relaxed font-medium text-slate-900 dark:text-slate-100">
            {searchResult.directAnswer}
          </p>
          {citedItems.length > 0 && (
            <div className="mt-3.5 flex flex-wrap items-center gap-3 border-t border-indigo-200/70 pt-3 dark:border-indigo-500/20">
              <span className="text-xs text-slate-600 dark:text-slate-400">
                Matching items:
              </span>
              {citedItems.map((cited) => (
                <button
                  key={cited.id}
                  type="button"
                  onClick={() => onSelectItem(cited)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 hover:underline dark:text-indigo-300"
                >
                  {cited.title} ({cited.sourcePlatform})
                  <ArrowUpRight className="h-3 w-3" />
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Results Header Summary */}
      {(items.length > 0 || searching || searchResult) && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <div>
            {searching ? (
              <span>
                {searchStatusText ||
                  "Searching live Gmail, Google Drive, and your private memory..."}
              </span>
            ) : searchResult ? (
              <span>
                Showing{" "}
                <strong className="font-mono font-semibold text-slate-900 tabular-nums dark:text-white">
                  {filteredItems.length}
                </strong>{" "}
                semantic {filteredItems.length === 1 ? "match" : "matches"} for{" "}
                <span className="font-medium text-slate-800 dark:text-slate-200">
                  “{query}”
                </span>
              </span>
            ) : (
              <span>
                Showing{" "}
                <strong className="font-mono font-semibold text-slate-900 tabular-nums dark:text-white">
                  {filteredItems.length}
                </strong>{" "}
                indexed {filteredItems.length === 1 ? "item" : "items"} across your connected platforms
              </span>
            )}
          </div>

          {(searchResult || hasActiveFilters) && (
            <button
              type="button"
              onClick={() => {
                setSourceFilter("All");
                setCategoryFilter("All");
                setDateRange("all");
                onClearSearch();
              }}
              className="inline-flex items-center gap-1 font-medium text-indigo-600 hover:underline dark:text-indigo-400"
            >
              <RotateCcw className="h-3 w-3" />
              Reset search & filters
            </button>
          )}
        </div>
      )}

      {/* Loading Skeletons */}
      {(searching || loadingItems) && (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="overflow-hidden rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#111827]"
            >
              <div className="aspect-[16/10] w-full rounded-lg bg-slate-200/80 dark:bg-slate-800/80" />
              <div className="mt-4 h-4 w-3/4 rounded bg-slate-200 dark:bg-slate-800" />
              <div className="mt-2 h-3 w-1/2 rounded bg-slate-100 dark:bg-slate-800/60" />
            </div>
          ))}
        </div>
      )}

      {/* Brand-New User Empty Vault State */}
      {!loadingItems && !searching && items.length === 0 && (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white/70 px-6 py-16 text-center dark:border-slate-800 dark:bg-[#111827]/70">
          <ShieldCheck className="h-9 w-9 text-indigo-500" />
          <h3 className="mt-3 font-display text-lg font-bold text-slate-900 dark:text-white">
            {hasGoogleToken
              ? "Your Gmail & Google Drive are live — ask anything above"
              : "Approve access to your platforms to start automatic recall"}
          </h3>
          <p className="mt-1.5 max-w-lg text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            {hasGoogleToken
              ? "Type any question above (for example, a payment email in Gmail or a Drive document) and FindIt AI will search your live account automatically, or approve Photo Gallery, Local Storage, and WhatsApp access."
              : "Approve read-only access to Gmail, Google Drive, Photo Gallery, Local Device Storage, or WhatsApp. FindIt AI reads and remembers your data automatically with zero manual uploading."}
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            {!hasGoogleToken && (
              <button
                type="button"
                onClick={() => void onApproveGoogleAccess()}
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-indigo-500"
              >
                <ShieldCheck className="h-4 w-4" />
                Approve Gmail & Drive Access
              </button>
            )}
            <button
              type="button"
              onClick={onOpenSources}
              className={`inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-xs font-semibold ${
                hasGoogleToken
                  ? "bg-indigo-600 text-white hover:bg-indigo-500"
                  : "border border-slate-300 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              }`}
            >
              <HardDrive className="h-4 w-4" />
              Manage Access to My Data
            </button>
          </div>
        </div>
      )}

      {/* Filtered / No Search Match Empty State */}
      {!loadingItems && !searching && items.length > 0 && filteredItems.length === 0 && (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white/60 px-6 py-14 text-center dark:border-slate-800 dark:bg-[#111827]/60">
          <Search className="h-8 w-8 text-slate-400" />
          <h3 className="mt-3 font-display text-base font-semibold text-slate-900 dark:text-white">
            {searchResult
              ? "No indexed items matched that description"
              : "No items match your active filters"}
          </h3>
          <p className="mt-1 max-w-md text-sm text-slate-600 dark:text-slate-400">
            Try different wording, clear filters, or sync additional folders from Gmail, Google Drive, Gallery, or WhatsApp.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                setSourceFilter("All");
                setCategoryFilter("All");
                setDateRange("all");
                onClearSearch();
              }}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Show All Items
            </button>
            <button
              type="button"
              onClick={onOpenSources}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
            >
              Sync More Sources
            </button>
          </div>
        </div>
      )}

      {/* Grid View */}
      {!loadingItems && !searching && filteredItems.length > 0 && viewMode === "grid" && (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filteredItems.map((item) => {
            const match = matchMap.get(item.id);
            return (
              <article
                key={item.id}
                onClick={() => onSelectItem(item)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelectItem(item);
                  }
                }}
                tabIndex={0}
                role="button"
                className="group flex cursor-pointer flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 text-left transition-colors hover:border-indigo-400/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:border-slate-800 dark:bg-[#111827] dark:hover:border-indigo-500/60"
              >
                <div>
                  <ItemVisualPreview item={item} variant="card" />

                  <div className="mt-3.5 flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="truncate">
                      {item.sourcePlatform} · {item.category}
                    </span>
                    <span className="shrink-0 font-mono tabular-nums">
                      {match ? (
                        <span className="font-semibold text-cyan-600 dark:text-cyan-400">
                          {match.relevanceScore}% Match
                        </span>
                      ) : (
                        item.inferredDate
                      )}
                    </span>
                  </div>

                  <h3 className="mt-1.5 line-clamp-2 font-display text-sm font-semibold leading-snug text-slate-900 group-hover:text-indigo-600 dark:text-slate-100 dark:group-hover:text-indigo-400">
                    {item.title}
                  </h3>

                  {match ? (
                    <div className="mt-2.5 rounded-lg border border-indigo-200/70 bg-indigo-50/50 p-2.5 text-xs leading-relaxed text-slate-700 dark:border-indigo-500/20 dark:bg-indigo-500/10 dark:text-slate-300">
                      <span className="font-semibold text-indigo-700 dark:text-indigo-300">
                        Why it matched:{" "}
                      </span>
                      {match.explanation}
                    </div>
                  ) : (
                    <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                      {item.visualSummary}
                    </p>
                  )}
                </div>

                <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[11px] text-slate-500 dark:border-slate-800/80 dark:text-slate-400">
                  <span className="truncate font-mono">{item.fileName}</span>
                  <span className="shrink-0 font-mono tabular-nums">
                    {item.inferredDate}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* List View */}
      {!loadingItems && !searching && filteredItems.length > 0 && viewMode === "list" && (
        <div className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-[#111827]">
          {filteredItems.map((item) => {
            const match = matchMap.get(item.id);
            return (
              <article
                key={item.id}
                onClick={() => onSelectItem(item)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelectItem(item);
                  }
                }}
                tabIndex={0}
                role="button"
                className="group flex cursor-pointer flex-col gap-4 p-4 transition-colors hover:bg-slate-50 focus:outline-none focus-visible:bg-indigo-50/50 dark:hover:bg-slate-800/40 sm:flex-row sm:items-center"
              >
                <ItemVisualPreview item={item} variant="list" />

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                    <span>{item.sourcePlatform}</span>
                    <span aria-hidden="true">·</span>
                    <span>{item.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{item.inferredDate}</span>
                  </div>
                  <h3 className="truncate font-display text-sm font-semibold text-slate-900 group-hover:text-indigo-600 dark:text-slate-100 dark:group-hover:text-indigo-400">
                    {item.title}
                  </h3>
                  <p className="line-clamp-1 text-xs text-slate-600 dark:text-slate-400">
                    {match ? `Why it matched: ${match.explanation}` : item.visualSummary}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-3 self-end sm:self-center">
                  {match && (
                    <span className="font-mono text-xs font-semibold text-cyan-600 tabular-nums dark:text-cyan-400">
                      {match.relevanceScore}% Match
                    </span>
                  )}
                  <ArrowUpRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-indigo-500" />
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
