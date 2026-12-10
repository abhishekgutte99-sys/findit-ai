import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Loader2,
  X,
} from "lucide-react";
import { useState } from "react";
import type { IndexingJob } from "../types/findit";

interface IndexingProgressDrawerProps {
  jobs: IndexingJob[];
  onSelectIndexedItem: (itemId: string) => void;
  onClearFinished: () => void;
}

export function IndexingProgressDrawer({
  jobs,
  onSelectIndexedItem,
  onClearFinished,
}: IndexingProgressDrawerProps) {
  const [collapsed, setCollapsed] = useState(false);

  if (jobs.length === 0) return null;

  const activeCount = jobs.filter(
    (j) => j.stage !== "Indexed" && j.stage !== "Error"
  ).length;

  return (
    <aside
      aria-label="Indexing progress"
      className="fixed right-5 bottom-5 z-40 w-[350px] max-w-[calc(100vw-2.5rem)] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-[#111827]"
    >
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
        <div className="flex items-center gap-2">
          {activeCount > 0 ? (
            <Loader2 className="h-4 w-4 animate-spin text-indigo-500" />
          ) : (
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          )}
          <span className="font-display text-xs font-semibold text-slate-900 dark:text-white">
            {activeCount > 0
              ? `Indexing ${activeCount} ${activeCount === 1 ? "item" : "items"}`
              : "Indexing complete"}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            aria-label={collapsed ? "Expand indexing drawer" : "Collapse indexing drawer"}
            className="rounded-md p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            {collapsed ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
          {activeCount === 0 && (
            <button
              type="button"
              onClick={onClearFinished}
              aria-label="Dismiss indexing drawer"
              className="rounded-md p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {!collapsed && (
        <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800/80">
          {jobs.map((job) => (
            <div key={job.id} className="space-y-1.5 px-4 py-3">
              <div className="flex items-center justify-between gap-2">
                <p className="truncate text-xs font-medium text-slate-900 dark:text-slate-100">
                  {job.fileName}
                </p>
                <span className="shrink-0 font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                  {job.progress}%
                </span>
              </div>

              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                <div
                  className={`h-full transition-all duration-300 ${
                    job.stage === "Error"
                      ? "bg-red-500"
                      : job.stage === "Indexed"
                        ? "bg-emerald-500"
                        : "bg-indigo-500"
                  }`}
                  style={{ width: `${job.progress}%` }}
                />
              </div>

              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span
                  className={`flex items-center gap-1 ${
                    job.stage === "Error"
                      ? "text-red-600 dark:text-red-400"
                      : job.stage === "Indexed"
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-slate-500 dark:text-slate-400"
                  }`}
                >
                  {job.stage === "Error" && <AlertCircle className="h-3 w-3 shrink-0" />}
                  {job.error || `${job.stage}...`}
                </span>
                {job.stage === "Indexed" && job.indexedItemId && (
                  <button
                    type="button"
                    onClick={() => onSelectIndexedItem(job.indexedItemId!)}
                    className="font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                  >
                    Inspect
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </aside>
  );
}
