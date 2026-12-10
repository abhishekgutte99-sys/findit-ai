import { GoogleGenAI, Type } from "@google/genai";
import dns from "node:dns/promises";
import net from "node:net";

const MODEL_NAME = "gemini-2.5-flash";

const ALLOWED_BINARY_MIMES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "application/pdf",
]);

const ALLOWED_TEXT_MIMES = new Set([
  "text/plain",
  "text/markdown",
  "text/html",
  "text/csv",
  "application/json",
  "message/rfc822",
]);

const ALLOWED_CATEGORIES = [
  "Photo",
  "Screenshot",
  "Document / PDF",
  "Notes / Whiteboard",
  "ID / Receipt",
  "Saved Link",
  "Email Attachment",
  "WhatsApp Media",
] as const;

export type ItemCategory = (typeof ALLOWED_CATEGORIES)[number];

export interface IndexFileInput {
  fileName: string;
  mimeType: string;
  base64Data?: string;
  textContent?: string;
  url?: string;
  sourcePlatform: string;
  fileModifiedDate?: string;
}

export interface IndexedMetadataResult {
  title: string;
  category: ItemCategory;
  extractedText: string;
  visualSummary: string;
  visualAttributes: string;
  tags: string[];
  inferredDate: string;
}

export interface SearchCatalogItem {
  id: string;
  title: string;
  category: string;
  sourcePlatform: string;
  inferredDate: string;
  visualSummary: string;
  visualAttributes?: string;
  extractedText: string;
  tags: string[];
  filePath?: string;
}

export interface SemanticSearchInput {
  query: string;
  items: SearchCatalogItem[];
}

export interface SemanticSearchMatch {
  id: string;
  relevanceScore: number;
  explanation: string;
  matchedSnippet: string;
}

export interface SemanticSearchResult {
  directAnswer: string | null;
  citedItemIds: string[];
  matches: SemanticSearchMatch[];
}

export interface AskFileInput {
  question: string;
  item: {
    title: string;
    category: string;
    sourcePlatform: string;
    inferredDate: string;
    visualSummary: string;
    visualAttributes?: string;
    extractedText: string;
    tags: string[];
    filePath?: string;
    url?: string;
  };
  history?: Array<{ role: "user" | "assistant"; content: string }>;
}

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    throw new Error(
      "GEMINI_API_KEY is not configured on the server. Add GEMINI_API_KEY in your environment variables."
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

async function withRetry<T>(fn: () => Promise<T>, maxAttempts = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (error: unknown) {
      lastError = error;
      const message = error instanceof Error ? error.message : String(error);
      const isTransient =
        message.includes("503") ||
        message.includes("500") ||
        message.includes("UNAVAILABLE") ||
        message.includes("ETIMEDOUT");
      if (!isTransient || attempt === maxAttempts) {
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, 600 * attempt));
    }
  }
  throw lastError;
}

function isPrivateOrReservedIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split(".").map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const lower = ip.toLowerCase();
    if (
      lower === "::1" ||
      lower === "::" ||
      lower.startsWith("fe80:") ||
      lower.startsWith("fc") ||
      lower.startsWith("fd") ||
      lower.startsWith("::ffff:127.") ||
      lower.startsWith("::ffff:10.") ||
      lower.startsWith("::ffff:192.168.") ||
      lower.startsWith("::ffff:169.254.")
    ) {
      return true;
    }
    return false;
  }
  return true;
}

export async function safeFetchWebPage(rawUrl: string): Promise<{
  url: string;
  title: string;
  description: string;
  textContent: string;
}> {
  if (typeof rawUrl !== "string" || rawUrl.trim().length === 0 || rawUrl.length > 2048) {
    throw new Error("Please enter a valid web URL.");
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error("Invalid URL format. Include https:// or http://.");
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error("Only http:// and https:// URLs are supported.");
  }

  const hostname = parsed.hostname.toLowerCase();
  if (
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal") ||
    hostname === "metadata.google.internal"
  ) {
    throw new Error("Local or internal network URLs cannot be fetched.");
  }

  if (net.isIP(hostname) && isPrivateOrReservedIp(hostname)) {
    throw new Error("Private or reserved IP addresses cannot be fetched.");
  }

  const resolved = await dns.lookup(hostname, { all: true }).catch(() => {
    throw new Error(`Could not resolve domain "${hostname}".`);
  });

  if (!resolved.length || resolved.some((entry) => isPrivateOrReservedIp(entry.address))) {
    throw new Error("This host resolves to a restricted network address.");
  }

  const response = await fetch(parsed.toString(), {
    method: "GET",
    redirect: "manual",
    headers: {
      "User-Agent": "FindItAI-LinkIndexer/1.0 (+https://findit.ai)",
      Accept: "text/html,text/plain,application/xhtml+xml;q=0.9,*/*;q=0.1",
    },
    signal: AbortSignal.timeout(6500),
  });

  if (response.status >= 300 && response.status < 400) {
    const location = response.headers.get("location");
    if (location) {
      const redirectedParsed = new URL(location, parsed);
      const redirectHost = redirectedParsed.hostname.toLowerCase();
      if (
        (redirectedParsed.protocol === "https:" || redirectedParsed.protocol === "http:") &&
        (redirectHost === hostname ||
          redirectHost === `www.${hostname}` ||
          `www.${redirectHost}` === hostname)
      ) {
        const redirectResolved = await dns.lookup(redirectHost, { all: true }).catch(() => []);
        if (
          redirectResolved.length > 0 &&
          !redirectResolved.some((entry) => isPrivateOrReservedIp(entry.address))
        ) {
          const nextRes = await fetch(redirectedParsed.toString(), {
            method: "GET",
            redirect: "manual",
            headers: {
              "User-Agent": "FindItAI-LinkIndexer/1.0 (+https://findit.ai)",
              Accept: "text/html,text/plain",
            },
            signal: AbortSignal.timeout(6500),
          });
          return extractTextFromResponse(redirectedParsed.toString(), nextRes);
        }
      }
    }
    throw new Error("Cross-domain or restricted redirect skipped for safety. Enter the final destination URL directly.");
  }

  return extractTextFromResponse(parsed.toString(), response);
}

async function extractTextFromResponse(
  finalUrl: string,
  response: Response
): Promise<{
  url: string;
  title: string;
  description: string;
  textContent: string;
}> {
  if (!response.ok) {
    throw new Error(`Unable to fetch page (HTTP ${response.status}).`);
  }

  const reader = response.body?.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  const MAX_BYTES = 512 * 1024;

  if (reader) {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        totalBytes += value.byteLength;
        chunks.push(value);
        if (totalBytes >= MAX_BYTES) {
          await reader.cancel().catch(() => {});
          break;
        }
      }
    }
  }

  const decoder = new TextDecoder("utf-8", { fatal: false });
  const rawHtml = decoder.decode(Buffer.concat(chunks));

  const titleMatch = rawHtml.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const metaDescMatch =
    rawHtml.match(/<meta[^>]*name=["']description["'][^>]*content=["']([\s\S]*?)["'][^>]*>/i) ||
    rawHtml.match(/<meta[^>]*content=["']([\s\S]*?)["'][^>]*name=["']description["'][^>]*>/i);

  const cleanedText = rawHtml
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 12000);

  const hostFallback = new URL(finalUrl).hostname.replace(/^www\./, "");
  const title = (titleMatch?.[1] || hostFallback).replace(/\s+/g, " ").trim().slice(0, 160);
  const description = (metaDescMatch?.[1] || "").replace(/\s+/g, " ").trim().slice(0, 400);

  return {
    url: finalUrl,
    title,
    description,
    textContent: cleanedText || description || title,
  };
}

export async function indexFileWithGemini(
  input: IndexFileInput
): Promise<IndexedMetadataResult> {
  if (!input || typeof input.fileName !== "string" || !input.fileName.trim()) {
    throw new Error("A valid fileName is required for indexing.");
  }

  const ai = getAiClient();
  const mimeType = (input.mimeType || "text/plain").toLowerCase().trim();
  const fallbackDate =
    input.fileModifiedDate || new Date().toISOString().slice(0, 10);

  const systemPrompt = [
    "You are FindIt AI's multimodal personal memory indexing engine.",
    "Analyze the provided file (personal photo, selfie, group picture, screenshot, whiteboard, ID card, receipt, PDF document, Gmail thread, WhatsApp chat/media, or saved webpage).",
    "Extract accurate, complete OCR / text transcription AND rich visual memory attributes so the user can find this item weeks or months later from vague natural-language recall (for example: 'my photo in a red shirt', 'picture with sunglasses at the beach', 'whiteboard Python code', 'flight confirmation from Gmail').",
    "In visualAttributes, explicitly list observable visual facts whenever an image is present: people count & apparent pose, exact clothing items and colors (e.g., 'red t-shirt', 'black hoodie', 'blue jeans', 'glasses'), dominant colors, indoor/outdoor setting, lighting/time of day, objects, vehicles, food, or UI/app type if screenshot.",
    `Choose category strictly from: ${ALLOWED_CATEGORIES.join(", ")}.`,
    "Return 6 to 10 concise lowercase contextual tags including colors, clothing, subjects, locations, and topics.",
    `For inferredDate, extract any date explicitly shown inside the document/photo/email/chat (YYYY-MM-DD format if possible); otherwise use "${fallbackDate}".`,
  ].join(" ");

  const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];

  if (input.base64Data && ALLOWED_BINARY_MIMES.has(mimeType)) {
    const cleanBase64 = input.base64Data.includes(",")
      ? input.base64Data.split(",")[1]
      : input.base64Data;
    if (cleanBase64.length > 14_000_000) {
      throw new Error("File exceeds the 10MB indexing size limit.");
    }
    parts.push({
      inlineData: {
        mimeType,
        data: cleanBase64,
      },
    });
    parts.push({
      text: `Analyze this ${mimeType} file named "${input.fileName}" from source "${input.sourcePlatform}". Extract all legible text (OCR), describe people, clothing garments & colors, objects, background/location, lighting, and topics in detail so a user can search for it naturally later.`,
    });
  } else {
    const textBody = (input.textContent || "").slice(0, 24000);
    if (!textBody && !ALLOWED_TEXT_MIMES.has(mimeType)) {
      throw new Error(`Unsupported file type "${mimeType}". Upload an image, PDF, email, WhatsApp export, text, or web link.`);
    }
    parts.push({
      text: [
        `Source Platform: ${input.sourcePlatform}`,
        `File / Title: ${input.fileName}`,
        input.url ? `URL: ${input.url}` : "",
        `Modified Date: ${fallbackDate}`,
        "",
        "Content to index:",
        textBody || "(Empty document)",
      ]
        .filter(Boolean)
        .join("\n"),
    });
  }

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
      contents: { parts },
      config: {
        systemInstruction: systemPrompt,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: {
              type: Type.STRING,
              description: "Clear, human-readable inferred title (e.g., 'Outdoor Portrait in Red Shirt' or 'Flight Confirmation SK305').",
            },
            category: {
              type: Type.STRING,
              description:
                "One of: Photo, Screenshot, Document / PDF, Notes / Whiteboard, ID / Receipt, Saved Link, Email Attachment, WhatsApp Media",
            },
            extractedText: {
              type: Type.STRING,
              description: "Complete OCR transcription or extracted document/email/chat text (empty string if pure photo with no text).",
            },
            visualSummary: {
              type: Type.STRING,
              description:
                "2-4 sentence semantic summary of what is visible or written, key facts, people, clothing, locations, numbers, and context.",
            },
            visualAttributes: {
              type: Type.STRING,
              description:
                "Detailed comma-separated observable visual traits: clothing & colors (e.g. red shirt, blue jacket), people/poses, setting/location, objects, colors, lighting.",
            },
            tags: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "6 to 10 contextual lowercase tags including colors, clothing, scenes, and keywords.",
            },
            inferredDate: {
              type: Type.STRING,
              description: "Date mentioned inside the content (YYYY-MM-DD) or fallback modified date.",
            },
          },
          required: [
            "title",
            "category",
            "extractedText",
            "visualSummary",
            "visualAttributes",
            "tags",
            "inferredDate",
          ],
        },
      },
    })
  );

  const rawText = (response.text ?? "{}").trim();
  const parsed = JSON.parse(rawText) as Partial<IndexedMetadataResult>;

  const validCategory = ALLOWED_CATEGORIES.includes(parsed.category as ItemCategory)
    ? (parsed.category as ItemCategory)
    : input.sourcePlatform === "WhatsApp"
      ? "WhatsApp Media"
      : input.url
        ? "Saved Link"
        : mimeType === "application/pdf"
          ? "Document / PDF"
          : mimeType.startsWith("image/")
            ? "Photo"
            : "Document / PDF";

  return {
    title: (parsed.title || input.fileName).trim().slice(0, 155),
    category: validCategory,
    extractedText: (parsed.extractedText || "").trim().slice(0, 23500),
    visualSummary: (parsed.visualSummary || `Indexed file ${input.fileName}`).trim().slice(0, 2900),
    visualAttributes: (parsed.visualAttributes || "").trim().slice(0, 1450),
    tags: Array.isArray(parsed.tags)
      ? parsed.tags
          .filter((t): t is string => typeof t === "string" && t.trim().length > 0)
          .map((t) => t.trim().toLowerCase().slice(0, 40))
          .slice(0, 10)
      : ["indexed", input.sourcePlatform.toLowerCase()],
    inferredDate: (parsed.inferredDate || fallbackDate).trim().slice(0, 30),
  };
}

export async function semanticSearchWithGemini(
  input: SemanticSearchInput
): Promise<SemanticSearchResult> {
  if (!input || typeof input.query !== "string" || !input.query.trim()) {
    throw new Error("A search query is required.");
  }
  if (!Array.isArray(input.items) || input.items.length === 0) {
    return { directAnswer: null, citedItemIds: [], matches: [] };
  }

  const ai = getAiClient();
  const query = input.query.trim().slice(0, 1000);
  const catalog = input.items.slice(0, 150).map((item) => ({
    id: item.id,
    title: item.title,
    category: item.category,
    sourcePlatform: item.sourcePlatform,
    inferredDate: item.inferredDate,
    tags: item.tags,
    filePath: item.filePath || "",
    visualAttributes: (item.visualAttributes || "").slice(0, 500),
    visualSummary: (item.visualSummary || "").slice(0, 600),
    extractedText: (item.extractedText || "").slice(0, 1200),
  }));

  const currentDate = new Date().toISOString().slice(0, 10);

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
      contents: JSON.stringify({
        currentDate,
        userQuery: query,
        indexedCatalog: catalog,
      }),
      config: {
        systemInstruction: [
          "You are FindIt AI's cross-platform semantic memory search engine.",
          "Given the user's natural-language query (such as 'find my photo in a red shirt', 'where is my passport photo', 'flight booking from Gmail', 'WhatsApp photo at the beach') and their indexed catalog across Gmail, Google Drive, Device Gallery, Local Storage, WhatsApp, and Web Links, rank all genuinely relevant items (relevanceScore 0-100). Exclude irrelevant items (relevanceScore < 45).",
          "Check visualAttributes, visualSummary, extractedText, tags, sourcePlatform, filePath, and inferredDate carefully so visual appearance queries (clothing colors, people, scenes, objects) match accurately even when there is zero OCR text.",
          "Write a specific explanation for EACH match citing the exact visual attribute, OCR text, source platform, or date that caused it to match (e.g., \"Found in Google Drive — visual analysis detected a person wearing a red shirt outdoors\").",
          "If the user asks a specific question OR asks where a remembered item is located, provide a helpful, concise direct answer in `directAnswer` (mentioning which platform/folder it was found in) and list the matching item IDs in `citedItemIds`. Never fabricate items not present in indexedCatalog.",
        ].join(" "),
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            directAnswer: {
              type: Type.STRING,
              description:
                "Direct helpful answer citing where the matching photo/file was found or answering a specific factual question; empty string if no match.",
            },
            citedItemIds: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "IDs of items cited in directAnswer.",
            },
            matches: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  relevanceScore: {
                    type: Type.INTEGER,
                    description: "Integer from 45 to 100 representing semantic relevance.",
                  },
                  explanation: {
                    type: Type.STRING,
                    description: "Specific explanation of why this item matched the user query.",
                  },
                  matchedSnippet: {
                    type: Type.STRING,
                    description: "Short quote from visualAttributes, visualSummary, or extractedText.",
                  },
                },
                required: ["id", "relevanceScore", "explanation", "matchedSnippet"],
              },
            },
          },
          required: ["directAnswer", "citedItemIds", "matches"],
        },
      },
    })
  );

  const rawText = (response.text ?? "{}").trim();
  const parsed = JSON.parse(rawText) as {
    directAnswer?: string;
    citedItemIds?: string[];
    matches?: SemanticSearchMatch[];
  };

  const validIds = new Set(catalog.map((c) => c.id));
  const matches = (Array.isArray(parsed.matches) ? parsed.matches : [])
    .filter((m) => m && validIds.has(m.id) && typeof m.relevanceScore === "number")
    .sort((a, b) => b.relevanceScore - a.relevanceScore)
    .map((m) => ({
      id: m.id,
      relevanceScore: Math.max(1, Math.min(100, Math.round(m.relevanceScore))),
      explanation: m.explanation || "Matched via semantic visual and text context.",
      matchedSnippet: m.matchedSnippet || "",
    }));

  const directAnswer =
    typeof parsed.directAnswer === "string" && parsed.directAnswer.trim().length > 0
      ? parsed.directAnswer.trim()
      : null;

  const citedItemIds = (Array.isArray(parsed.citedItemIds) ? parsed.citedItemIds : []).filter(
    (id) => validIds.has(id)
  );

  return { directAnswer, citedItemIds, matches };
}

export async function askAboutFileWithGemini(
  input: AskFileInput
): Promise<{ answer: string }> {
  if (!input || typeof input.question !== "string" || !input.question.trim()) {
    throw new Error("Please enter a question.");
  }
  if (!input.item || typeof input.item.title !== "string") {
    throw new Error("Item context is required.");
  }

  const ai = getAiClient();
  const historyText = (input.history || [])
    .slice(-8)
    .map((m) => `${m.role === "user" ? "User" : "Assistant"}: ${m.content}`)
    .join("\n");

  const prompt = [
    "File Context:",
    `Title: ${input.item.title}`,
    `Category: ${input.item.category}`,
    `Source: ${input.item.sourcePlatform}`,
    `Date: ${input.item.inferredDate}`,
    input.item.filePath ? `Path: ${input.item.filePath}` : "",
    input.item.url ? `URL: ${input.item.url}` : "",
    `Tags: ${(input.item.tags || []).join(", ")}`,
    "",
    "Visual Summary:",
    input.item.visualSummary || "(None)",
    "",
    input.item.visualAttributes ? `Visual Attributes:\n${input.item.visualAttributes}\n` : "",
    "Extracted OCR / Document Text:",
    (input.item.extractedText || "(None)").slice(0, 16000),
    "",
    historyText ? `Previous Conversation:\n${historyText}\n` : "",
    `User Question: ${input.question.trim().slice(0, 1000)}`,
  ]
    .filter(Boolean)
    .join("\n");

  const response = await withRetry(() =>
    ai.models.generateContent({
      model: MODEL_NAME,
      contents: prompt,
      config: {
        systemInstruction:
          "You are FindIt AI answering a follow-up question about a single file in the user's personal index. Answer concisely, accurately, and strictly using the provided visual description, attributes, and OCR text. If a detail is not present in the file, state that clearly.",
      },
    })
  );

  return {
    answer: (response.text ?? "I could not generate an answer from this file.").trim(),
  };
}
