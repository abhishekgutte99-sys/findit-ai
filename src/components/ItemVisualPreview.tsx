import { useState } from "react";
import {
  FileText,
  Globe,
  Image as ImageIcon,
  Mail,
  MessageCircle,
  Paperclip,
} from "lucide-react";
import type { IndexedItem } from "../types/findit";

interface ItemVisualPreviewProps {
  item: IndexedItem;
  variant?: "card" | "list" | "drawer";
}

export function ItemVisualPreview({
  item,
  variant = "card",
}: ItemVisualPreviewProps) {
  const [imgError, setImgError] = useState(false);

  const imageSrc = item.previewImageUrl || item.thumbnailDataUrl;
  const hasPhoto = Boolean(imageSrc) && !imgError;

  if (hasPhoto) {
    return (
      <div
        className={`relative overflow-hidden bg-slate-900 ${
          variant === "drawer"
            ? "aspect-[16/10] w-full rounded-xl border border-slate-200 dark:border-slate-800"
            : variant === "list"
              ? "h-16 w-24 shrink-0 rounded-lg border border-slate-200 dark:border-slate-800"
              : "aspect-[16/10] w-full rounded-lg border border-slate-200/80 dark:border-slate-800/80"
        }`}
      >
        <img
          src={imageSrc}
          alt={item.title}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
        />
        {variant === "card" && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-black/60 via-black/20 to-transparent" />
        )}
      </div>
    );
  }

  if (variant === "list") {
    const Icon =
      item.sourcePlatform === "WhatsApp"
        ? MessageCircle
        : item.category === "Saved Link"
          ? Globe
          : item.sourcePlatform === "Gmail" || item.category === "Email Attachment"
            ? Mail
            : item.category === "Document / PDF"
              ? FileText
              : ImageIcon;
    return (
      <div className="flex h-16 w-24 shrink-0 flex-col items-center justify-center rounded-lg border border-slate-200 bg-slate-100/80 text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
        <Icon className="h-5 w-5 text-indigo-500 dark:text-indigo-400" />
        <span className="mt-1 text-[10px] font-medium text-slate-500 dark:text-slate-400">
          {item.sourcePlatform === "WhatsApp"
            ? "CHAT"
            : item.category === "Document / PDF"
              ? "PDF"
              : item.category === "Saved Link"
                ? "LINK"
                : item.sourcePlatform === "Gmail"
                  ? "GMAIL"
                  : "FILE"}
        </span>
      </div>
    );
  }

  // WhatsApp Chat Transcript Preview
  if (item.sourcePlatform === "WhatsApp") {
    return (
      <div
        className={`flex flex-col justify-between overflow-hidden rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#101924] ${
          variant === "drawer" ? "min-h-[200px]" : "aspect-[16/10]"
        }`}
      >
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="flex items-center gap-1.5 font-medium text-emerald-600 dark:text-emerald-400">
              <MessageCircle className="h-3.5 w-3.5 shrink-0" />
              WhatsApp Archive
            </span>
            <span className="font-mono text-[11px] tabular-nums">{item.inferredDate}</span>
          </div>
          <p className="line-clamp-2 font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            {item.title}
          </p>
          <p className="line-clamp-3 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            {item.visualSummary}
          </p>
        </div>
        <div className="mt-2 border-t border-slate-100 pt-2 font-mono text-[11px] text-slate-500 truncate dark:border-slate-800/80 dark:text-slate-400">
          {item.fileName}
        </div>
      </div>
    );
  }

  // Email Preview
  if (item.sourcePlatform === "Gmail" || item.category === "Email Attachment") {
    return (
      <div
        className={`flex flex-col justify-between overflow-hidden rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#111726] ${
          variant === "drawer" ? "min-h-[210px]" : "aspect-[16/10]"
        }`}
      >
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="flex items-center gap-1.5 font-medium text-indigo-600 dark:text-indigo-400">
              <Mail className="h-3.5 w-3.5 shrink-0" />
              Gmail
            </span>
            <span className="truncate font-mono text-[11px] tabular-nums">
              {item.inferredDate}
            </span>
          </div>
          <p className="line-clamp-2 font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            {item.title}
          </p>
          <p className="line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            {item.visualSummary}
          </p>
        </div>
        <div className="mt-2 flex items-center gap-1.5 border-t border-slate-100 pt-2 text-[11px] font-medium text-slate-500 dark:border-slate-800/80 dark:text-slate-400">
          <Paperclip className="h-3 w-3 text-cyan-600 dark:text-cyan-400" />
          <span className="truncate font-mono">{item.fileName}</span>
        </div>
      </div>
    );
  }

  // Saved Link Preview
  if (item.category === "Saved Link" || item.externalUrl) {
    let hostname = item.fileName;
    try {
      if (item.externalUrl) hostname = new URL(item.externalUrl).hostname.replace(/^www\./, "");
    } catch {
      // Keep fallback
    }
    return (
      <div
        className={`flex flex-col justify-between overflow-hidden rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-[#101727] ${
          variant === "drawer" ? "min-h-[200px]" : "aspect-[16/10]"
        }`}
      >
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="flex items-center gap-1.5 font-medium text-cyan-600 dark:text-cyan-400">
              <Globe className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate font-mono">{hostname}</span>
            </span>
            <span className="shrink-0 font-mono text-[11px] tabular-nums">
              {item.inferredDate}
            </span>
          </div>
          <p className="line-clamp-2 font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            {item.title}
          </p>
          <p className="line-clamp-3 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            {item.visualSummary}
          </p>
        </div>
      </div>
    );
  }

  // Document / PDF Preview
  return (
    <div
      className={`flex flex-col justify-between overflow-hidden rounded-lg border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#111827] ${
        variant === "drawer" ? "min-h-[210px]" : "aspect-[16/10]"
      }`}
    >
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span className="flex items-center gap-1.5 font-medium text-indigo-600 dark:text-indigo-400">
            <FileText className="h-3.5 w-3.5 shrink-0" />
            {item.category}
          </span>
          <span className="font-mono text-[11px] tabular-nums">{item.inferredDate}</span>
        </div>
        <p className="line-clamp-2 font-display text-sm font-semibold leading-snug text-slate-900 dark:text-slate-100">
          {item.title}
        </p>
        <p className="line-clamp-3 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
          {item.visualSummary}
        </p>
      </div>
      <div className="mt-2 truncate border-t border-slate-100 pt-2 font-mono text-[11px] text-slate-500 dark:border-slate-800/80 dark:text-slate-400">
        {item.fileName}
      </div>
    </div>
  );
}
