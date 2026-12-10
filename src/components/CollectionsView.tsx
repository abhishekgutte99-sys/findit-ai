import { useMemo, useState } from "react";
import {
  BookOpen,
  Camera,
  CreditCard,
  FileText,
  Globe,
  Mail,
  MessageCircle,
  Receipt,
} from "lucide-react";
import type { IndexedItem } from "../types/findit";
import { ItemVisualPreview } from "./ItemVisualPreview";

interface CollectionsViewProps {
  items: IndexedItem[];
  onSelectItem: (item: IndexedItem) => void;
}

interface SmartCollectionDef {
  id: string;
  name: string;
  description: string;
  icon: typeof CreditCard;
  predicate: (item: IndexedItem) => boolean;
}

const SMART_COLLECTIONS: SmartCollectionDef[] = [
  {
    id: "photos-outfits",
    name: "Photos & Outfits",
    description: "Camera roll pictures, portraits, trips, and visual clothing/scene memories.",
    icon: Camera,
    predicate: (item) =>
      item.category === "Photo" ||
      item.sourcePlatform === "Device Gallery" ||
      item.mimeType.startsWith("image/"),
  },
  {
    id: "whatsapp-media",
    name: "WhatsApp Media & Chats",
    description: "Photos, documents, and exported chat transcripts imported from WhatsApp.",
    icon: MessageCircle,
    predicate: (item) =>
      item.sourcePlatform === "WhatsApp" || item.category === "WhatsApp Media",
  },
  {
    id: "emails-gmail",
    name: "Gmail & Attachments",
    description: "Inbox threads, boarding passes, order confirmations, and email attachments.",
    icon: Mail,
    predicate: (item) =>
      item.sourcePlatform === "Gmail" || item.category === "Email Attachment",
  },
  {
    id: "ids-cards",
    name: "IDs & Credentials",
    description: "Student IDs, Wi-Fi stickers, passports, licenses, and access codes.",
    icon: CreditCard,
    predicate: (item) =>
      item.tags.some((t) =>
        [
          "college-id",
          "student-id",
          "identification",
          "wifi",
          "password",
          "passport",
          "card",
          "id-card",
        ].includes(t.toLowerCase())
      ) ||
      (item.category === "ID / Receipt" && /id|card|passport|license/i.test(item.title)),
  },
  {
    id: "study-notes",
    name: "Study Notes & Whiteboards",
    description: "Handwritten notebooks, whiteboard lectures, screenshots, and code snippets.",
    icon: BookOpen,
    predicate: (item) =>
      item.category === "Notes / Whiteboard" ||
      item.category === "Screenshot" ||
      item.tags.some((t) =>
        ["lecture-notes", "whiteboard", "notebook", "notes", "handwritten"].includes(
          t.toLowerCase()
        )
      ),
  },
  {
    id: "pdfs-docs",
    name: "PDFs & Documents",
    description: "Google Docs, research papers, leases, resumes, and downloaded PDFs.",
    icon: FileText,
    predicate: (item) =>
      item.category === "Document / PDF" ||
      item.mimeType === "application/pdf" ||
      item.sourcePlatform === "Google Drive",
  },
  {
    id: "receipts",
    name: "Receipts & Invoices",
    description: "Store receipts, travel confirmations, bills, and expense records.",
    icon: Receipt,
    predicate: (item) =>
      item.tags.some((t) =>
        ["receipt", "invoice", "expenses", "reimbursement", "booking", "bill"].includes(
          t.toLowerCase()
        )
      ) || /receipt|invoice|paid|total|ticket|boarding/i.test(item.title),
  },
  {
    id: "links",
    name: "Saved Links",
    description: "GitHub repositories, articles, documentation, and browser bookmarks.",
    icon: Globe,
    predicate: (item) =>
      item.category === "Saved Link" || item.sourcePlatform === "Web Links",
  },
];

export function CollectionsView({ items, onSelectItem }: CollectionsViewProps) {
  const [activeCollectionId, setActiveCollectionId] = useState<string>(
    SMART_COLLECTIONS[0].id
  );

  const grouped = useMemo(() => {
    return SMART_COLLECTIONS.map((col) => ({
      ...col,
      items: items.filter(col.predicate),
    }));
  }, [items]);

  const activeCollection =
    grouped.find((g) => g.id === activeCollectionId) || grouped[0];

  return (
    <div className="space-y-8">
      <div className="border-b border-slate-200 pb-6 dark:border-slate-800">
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Smart Collections
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Automatically grouped across your connected platforms using visual traits, OCR text, and semantic tags.
        </p>
      </div>

      {/* Collection Selector Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {grouped.map((col) => {
          const Icon = col.icon;
          const isActive = col.id === activeCollection.id;
          return (
            <button
              key={col.id}
              type="button"
              onClick={() => setActiveCollectionId(col.id)}
              className={`flex flex-col justify-between rounded-xl border p-5 text-left transition-colors ${
                isActive
                  ? "border-indigo-500 bg-indigo-50/60 dark:border-indigo-500/70 dark:bg-indigo-500/10"
                  : "border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-[#111827] dark:hover:border-slate-700"
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <div
                  className={`flex h-9 w-9 items-center justify-center rounded-lg ${
                    isActive
                      ? "bg-indigo-600 text-white"
                      : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </div>
                <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums dark:text-white">
                  {col.items.length}
                </span>
              </div>
              <div className="mt-4">
                <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                  {col.name}
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {col.description}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Active Collection Items */}
      <section className="space-y-4">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            {activeCollection.name}
          </h2>
          <span className="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
            {activeCollection.items.length}{" "}
            {activeCollection.items.length === 1 ? "item" : "items"}
          </span>
        </div>

        {activeCollection.items.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 p-10 text-center text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
            No items currently belong to {activeCollection.name}. Connect your platforms or upload files in Data Sources to populate this collection automatically.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {activeCollection.items.map((item) => (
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
                className="group cursor-pointer rounded-xl border border-slate-200 bg-white p-4 text-left transition-colors hover:border-indigo-400/70 dark:border-slate-800 dark:bg-[#111827] dark:hover:border-indigo-500/60"
              >
                <ItemVisualPreview item={item} variant="card" />
                <div className="mt-3 flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="truncate">
                    {item.sourcePlatform} · {item.category}
                  </span>
                  <span className="shrink-0 font-mono tabular-nums">
                    {item.inferredDate}
                  </span>
                </div>
                <h3 className="mt-1.5 line-clamp-2 font-display text-sm font-semibold text-slate-900 group-hover:text-indigo-600 dark:text-slate-100 dark:group-hover:text-indigo-400">
                  {item.title}
                </h3>
                <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {item.visualSummary}
                </p>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
