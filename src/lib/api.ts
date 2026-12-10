import type {
  IndexedItem,
  ItemCategory,
  SemanticSearchResponse,
  SourcePlatform,
} from "../types/findit";

export interface IndexFileResponse {
  title: string;
  category: ItemCategory;
  extractedText: string;
  visualSummary: string;
  visualAttributes: string;
  tags: string[];
  inferredDate: string;
}

export function isSafeHttpUrl(value?: string): boolean {
  if (!value) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export async function apiIndexFile(payload: {
  fileName: string;
  mimeType: string;
  base64Data?: string;
  textContent?: string;
  url?: string;
  sourcePlatform: SourcePlatform;
  fileModifiedDate?: string;
}): Promise<IndexFileResponse> {
  const res = await fetch("/api/index-file", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || "Failed to analyze file with Gemini.");
  }
  return data as IndexFileResponse;
}

export async function apiSemanticSearch(
  query: string,
  items: IndexedItem[]
): Promise<SemanticSearchResponse> {
  const catalog = items.map((item) => ({
    id: item.id,
    title: item.title,
    category: item.category,
    sourcePlatform: item.sourcePlatform,
    inferredDate: item.inferredDate,
    visualSummary: item.visualSummary,
    visualAttributes: item.visualAttributes || "",
    extractedText: item.extractedText,
    tags: item.tags,
    filePath: item.filePath,
  }));

  const res = await fetch("/api/search", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query, items: catalog }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || "Semantic search request failed.");
  }
  return data as SemanticSearchResponse;
}

export async function apiAskFile(payload: {
  question: string;
  item: IndexedItem;
  history: Array<{ role: "user" | "assistant"; content: string }>;
}): Promise<{ answer: string }> {
  const res = await fetch("/api/ask-file", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      question: payload.question,
      history: payload.history,
      item: {
        title: payload.item.title,
        category: payload.item.category,
        sourcePlatform: payload.item.sourcePlatform,
        inferredDate: payload.item.inferredDate,
        visualSummary: payload.item.visualSummary,
        visualAttributes: payload.item.visualAttributes || "",
        extractedText: payload.item.extractedText,
        tags: payload.item.tags,
        filePath: payload.item.filePath,
        url: payload.item.externalUrl,
      },
    }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || "Failed to ask follow-up question.");
  }
  return data as { answer: string };
}

export async function apiFetchLink(url: string): Promise<{
  url: string;
  title: string;
  description: string;
  textContent: string;
}> {
  const res = await fetch("/api/fetch-link", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || "Failed to fetch link content.");
  }
  return data;
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error(`Could not read ${file.name}`));
    reader.readAsDataURL(file);
  });
}

export function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error(`Could not read ${file.name}`));
    reader.readAsText(file);
  });
}

export function inferMimeType(file: File): string {
  if (file.type) return file.type;
  const lower = file.name.toLowerCase();
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".gif")) return "image/gif";
  if (lower.endsWith(".pdf")) return "application/pdf";
  if (lower.endsWith(".eml")) return "message/rfc822";
  if (lower.endsWith(".md")) return "text/markdown";
  if (lower.endsWith(".html") || lower.endsWith(".htm")) return "text/html";
  if (lower.endsWith(".csv")) return "text/csv";
  if (lower.endsWith(".json")) return "application/json";
  return "text/plain";
}

export function parseBookmarksHtml(html: string): Array<{ title: string; url: string }> {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, "text/html");
  const links = Array.from(doc.querySelectorAll("a"));
  const results: Array<{ title: string; url: string }> = [];
  const seen = new Set<string>();

  for (const anchor of links) {
    const href = anchor.getAttribute("href")?.trim() || "";
    if (!isSafeHttpUrl(href) || seen.has(href)) continue;
    seen.add(href);
    results.push({
      title: (anchor.textContent || new URL(href).hostname).trim().slice(0, 120),
      url: href,
    });
    if (results.length >= 12) break;
  }
  return results;
}

export function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatRelativeTime(iso: string | null): string {
  if (!iso) return "Not synced yet";
  const diffMs = Date.now() - new Date(iso).getTime();
  if (diffMs < 60_000) return "Just now";
  if (diffMs < 3_600_000) return `${Math.floor(diffMs / 60_000)}m ago`;
  if (diffMs < 86_400_000) return `${Math.floor(diffMs / 3_600_000)}h ago`;
  return new Date(iso).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}
