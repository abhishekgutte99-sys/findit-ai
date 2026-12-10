import { useMemo, useState } from "react";
import { Download, ShieldCheck, Trash2 } from "lucide-react";
import type { ActivityEvent } from "../types/findit";

interface ActivityLogViewProps {
  events: ActivityEvent[];
  onClearEvents: () => void;
}

type EventFilter = "all" | ActivityEvent["type"];

const FILTER_LABELS: Array<{ value: EventFilter; label: string }> = [
  { value: "all", label: "All Events" },
  { value: "index", label: "Indexing" },
  { value: "search", label: "Searches" },
  { value: "permission", label: "Permissions" },
  { value: "sync", label: "Syncs" },
];

export function ActivityLogView({ events, onClearEvents }: ActivityLogViewProps) {
  const [filter, setFilter] = useState<EventFilter>("all");

  const filtered = useMemo(() => {
    if (filter === "all") return events;
    return events.filter((e) => e.type === filter);
  }, [events, filter]);

  const handleExportLog = () => {
    const blob = new Blob([JSON.stringify(events, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `findit-ai-privacy-log-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const formatTimestamp = (iso: string) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <div className="space-y-7">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 dark:border-slate-800 sm:flex-row sm:items-end">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Activity & Privacy Log
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Transparent audit trail of every file indexed, semantic search executed, and connector permission changed.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleExportLog}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 whitespace-nowrap hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" />
            Export Audit JSON
          </button>
          <button
            type="button"
            onClick={onClearEvents}
            disabled={events.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 whitespace-nowrap hover:bg-slate-50 disabled:opacity-45 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear Log
          </button>
        </div>
      </div>

      {/* Privacy Guarantee Summary */}
      <div className="flex items-start gap-3.5 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#111827]">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-500" />
        <div className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          <strong className="font-semibold text-slate-900 dark:text-white">
            Private, user-scoped memory architecture:
          </strong>{" "}
          Your extracted visual traits, OCR catalog, and compact thumbnails are stored exclusively under your authenticated Google account in Cloud Firestore, with full-resolution images cached locally on your device. Read-only OAuth tokens stay strictly in memory during active sessions, and your personal files are never shared or used to train models.
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-[#111827] w-fit">
        {FILTER_LABELS.map((tab) => (
          <button
            key={tab.value}
            type="button"
            onClick={() => setFilter(tab.value)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
              filter === tab.value
                ? "bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Audit Ledger Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-[#111827]">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
            No activity recorded for this filter yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-[#0D1320] dark:text-slate-400">
                  <th className="px-4 py-3 font-medium">Timestamp</th>
                  <th className="px-4 py-3 font-medium">Event</th>
                  <th className="px-4 py-3 font-medium">Source</th>
                  <th className="px-4 py-3 font-medium">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {filtered.map((ev) => (
                  <tr
                    key={ev.id}
                    className="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/30"
                  >
                    <td className="px-4 py-3 font-mono whitespace-nowrap text-slate-500 tabular-nums dark:text-slate-400">
                      {formatTimestamp(ev.timestamp)}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900 dark:text-slate-100">
                      {ev.title}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-slate-600 dark:text-slate-400">
                      {ev.sourcePlatform || "Workspace"}
                    </td>
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-400">
                      {ev.detail}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
