import type { SourcePlatform } from "../types/findit";

export interface SyncedRemoteFile {
  externalId: string;
  fileName: string;
  filePath: string;
  mimeType: string;
  sourcePlatform: SourcePlatform;
  base64Data?: string;
  textContent?: string;
  previewImageUrl?: string;
  externalUrl?: string;
  fileSizeBytes?: number;
  fileModifiedDate?: string;
}

function base64UrlToStandard(data: string): string {
  return data.replace(/-/g, "+").replace(/_/g, "/");
}

function decodeBase64UrlText(data: string): string {
  try {
    const standard = base64UrlToStandard(data);
    const binary = atob(standard);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
  } catch {
    return "";
  }
}

function stripHtmlToReadableText(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|tr|li|h1|h2|h3|h4|h5|h6)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

interface GmailPart {
  mimeType?: string;
  filename?: string;
  body?: { data?: string; attachmentId?: string; size?: number };
  parts?: GmailPart[];
}

function walkGmailParts(
  part: GmailPart,
  plainTextChunks: string[],
  htmlTextChunks: string[],
  attachments: Array<{ filename: string; mimeType: string; attachmentId: string; size: number }>
) {
  if (part.filename && part.body?.attachmentId && part.mimeType) {
    const lowerMime = part.mimeType.toLowerCase();
    if (lowerMime.startsWith("image/") || lowerMime === "application/pdf") {
      attachments.push({
        filename: part.filename,
        mimeType: lowerMime,
        attachmentId: part.body.attachmentId,
        size: part.body.size || 0,
      });
    }
  } else if (part.mimeType === "text/plain" && part.body?.data) {
    const decoded = decodeBase64UrlText(part.body.data).trim();
    if (decoded) plainTextChunks.push(decoded);
  } else if (part.mimeType === "text/html" && part.body?.data) {
    const decoded = stripHtmlToReadableText(decodeBase64UrlText(part.body.data));
    if (decoded) htmlTextChunks.push(decoded);
  }

  if (Array.isArray(part.parts)) {
    for (const child of part.parts) {
      walkGmailParts(child, plainTextChunks, htmlTextChunks, attachments);
    }
  }
}

const QUERY_STOP_WORDS = new Set([
  "find",
  "show",
  "search",
  "where",
  "what",
  "when",
  "which",
  "about",
  "from",
  "with",
  "that",
  "this",
  "have",
  "been",
  "were",
  "gmail",
  "email",
  "mail",
  "drive",
  "google",
  "photo",
  "photos",
  "picture",
  "file",
  "files",
  "document",
  "applying",
  "please",
  "give",
  "tell",
  "look",
  "into",
  "mine",
  "your",
]);

function extractLiveSearchTokens(naturalQuery: string): string[] {
  const cleaned = naturalQuery
    .replace(/['"`?.,!()]/g, " ")
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 2 && !QUERY_STOP_WORDS.has(w.toLowerCase()));

  const unique: string[] = [];
  for (const token of cleaned) {
    const lower = token.toLowerCase();
    if (!unique.some((u) => u.toLowerCase() === lower)) {
      unique.push(token);
    }
    // Also add un-comma'd numeric variant e.g. 20,000 -> 20000
    if (/^\d{1,3}(,\d{3})+$/.test(token)) {
      const noComma = token.replace(/,/g, "");
      if (!unique.includes(noComma)) unique.push(noComma);
    }
  }
  return unique.slice(0, 6);
}

async function fetchGmailMessagesByQuery(
  accessToken: string,
  gmailQuery: string,
  existingExternalIds: Set<string>,
  maxMessages = 20
): Promise<SyncedRemoteFile[]> {
  const listUrl = `https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=${maxMessages}&q=${encodeURIComponent(
    gmailQuery
  )}`;
  const listRes = await fetch(listUrl, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (listRes.status === 401 || listRes.status === 403) {
    throw new Error("AUTH_EXPIRED");
  }
  if (!listRes.ok) {
    throw new Error(`Gmail API returned HTTP ${listRes.status}`);
  }

  const listJson = (await listRes.json()) as {
    messages?: Array<{ id: string; threadId: string }>;
  };

  const messages = listJson.messages || [];
  const results: SyncedRemoteFile[] = [];

  for (const msg of messages) {
    const msgExternalId = `gmail_msg_${msg.id}`;
    const msgRes = await fetch(
      `https://gmail.googleapis.com/gmail/v1/users/me/messages/${msg.id}?format=full`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    if (!msgRes.ok) continue;

    const full = (await msgRes.json()) as {
      id: string;
      snippet?: string;
      internalDate?: string;
      payload?: GmailPart & {
        headers?: Array<{ name: string; value: string }>;
      };
    };

    const headers = full.payload?.headers || [];
    const getHeader = (name: string) =>
      headers.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value || "";

    const subject = getHeader("Subject") || "(No Subject)";
    const from = getHeader("From") || "Unknown Sender";
    const dateHeader = getHeader("Date");
    const modifiedIso = full.internalDate
      ? new Date(Number(full.internalDate)).toISOString().slice(0, 10)
      : new Date().toISOString().slice(0, 10);

    const plainTextChunks: string[] = [];
    const htmlTextChunks: string[] = [];
    const attachments: Array<{
      filename: string;
      mimeType: string;
      attachmentId: string;
      size: number;
    }> = [];

    if (full.payload) {
      walkGmailParts(full.payload, plainTextChunks, htmlTextChunks, attachments);
    }

    const gmailUrl = `https://mail.google.com/mail/u/0/#all/${full.id}`;

    // Index real image / PDF attachments (up to 2 per email, <= 6MB each)
    for (const att of attachments.slice(0, 2)) {
      const attExternalId = `gmail_att_${full.id}_${att.attachmentId.slice(0, 24)}`;
      if (existingExternalIds.has(attExternalId) || att.size > 6_000_000) continue;

      const attRes = await fetch(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages/${full.id}/attachments/${att.attachmentId}`,
        { headers: { Authorization: `Bearer ${accessToken}` } }
      );
      if (!attRes.ok) continue;
      const attJson = (await attRes.json()) as { data?: string; size?: number };
      if (!attJson.data) continue;

      const stdBase64 = base64UrlToStandard(attJson.data);
      const dataUrl = `data:${att.mimeType};base64,${stdBase64}`;

      results.push({
        externalId: attExternalId,
        fileName: att.filename,
        filePath: `Gmail / ${subject.slice(0, 80)} / ${att.filename}`,
        mimeType: att.mimeType,
        sourcePlatform: "Gmail",
        base64Data: dataUrl,
        previewImageUrl: att.mimeType.startsWith("image/") ? dataUrl : undefined,
        externalUrl: gmailUrl,
        fileSizeBytes: attJson.size || att.size,
        fileModifiedDate: modifiedIso,
      });
    }

    // Index the email body (using plain text OR stripped HTML body so payment receipts are fully read!)
    if (!existingExternalIds.has(msgExternalId)) {
      const preferredBody =
        plainTextChunks.join("\n\n") ||
        htmlTextChunks.join("\n\n") ||
        full.snippet ||
        "";
      const bodyText = preferredBody.slice(0, 14000);
      results.push({
        externalId: msgExternalId,
        fileName: `${subject.slice(0, 90)}.eml`,
        filePath: `Gmail / ${from.slice(0, 70)}`,
        mimeType: "message/rfc822",
        sourcePlatform: "Gmail",
        textContent: [
          `From: ${from}`,
          `Subject: ${subject}`,
          dateHeader ? `Date: ${dateHeader}` : "",
          "",
          bodyText,
        ]
          .filter(Boolean)
          .join("\n"),
        externalUrl: gmailUrl,
        fileSizeBytes: new Blob([bodyText]).size,
        fileModifiedDate: modifiedIso,
      });
    }
  }

  return results;
}

export async function fetchRealGmailItems(
  accessToken: string,
  existingExternalIds: Set<string>,
  maxMessages = 20
): Promise<SyncedRemoteFile[]> {
  return fetchGmailMessagesByQuery(
    accessToken,
    "-in:spam -in:trash",
    existingExternalIds,
    maxMessages
  );
}

/**
 * Searches the user's ENTIRE Gmail history in real time using keywords extracted
 * from their natural language prompt (so older emails like receipts or seat payments are always found).
 */
export async function searchRealGmailLive(
  accessToken: string,
  naturalQuery: string,
  existingExternalIds: Set<string>,
  maxMessages = 8
): Promise<SyncedRemoteFile[]> {
  const tokens = extractLiveSearchTokens(naturalQuery);
  if (tokens.length === 0) return [];

  // First try focused OR query across all non-spam/non-trash mail (including archived & promotions)
  const orClause = tokens.map((t) => `"${t.replace(/"/g, "")}"`).join(" OR ");
  const gmailQuery = `(${orClause}) -in:spam -in:trash`;
  return fetchGmailMessagesByQuery(
    accessToken,
    gmailQuery,
    existingExternalIds,
    maxMessages
  );
}

export async function fetchRealDriveFolders(
  accessToken: string
): Promise<Array<{ id: string; name: string }>> {
  const q = encodeURIComponent(
    "mimeType = 'application/vnd.google-apps.folder' and trashed = false"
  );
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)&pageSize=25&orderBy=modifiedTime desc`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (res.status === 401 || res.status === 403) {
    throw new Error("AUTH_EXPIRED");
  }
  if (!res.ok) {
    throw new Error(`Google Drive API returned HTTP ${res.status}`);
  }
  const data = (await res.json()) as {
    files?: Array<{ id: string; name: string }>;
  };
  return data.files || [];
}

async function fetchDriveFilesByQuery(
  accessToken: string,
  queryStr: string,
  existingExternalIds: Set<string>,
  maxFiles = 15
): Promise<SyncedRemoteFile[]> {
  const url = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
    queryStr
  )}&fields=files(id,name,mimeType,size,modifiedTime,webViewLink)&pageSize=${maxFiles}&orderBy=modifiedTime desc`;

  const listRes = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (listRes.status === 401 || listRes.status === 403) {
    throw new Error("AUTH_EXPIRED");
  }
  if (!listRes.ok) {
    throw new Error(`Google Drive API returned HTTP ${listRes.status}`);
  }

  const listJson = (await listRes.json()) as {
    files?: Array<{
      id: string;
      name: string;
      mimeType: string;
      size?: string;
      modifiedTime?: string;
      webViewLink?: string;
    }>;
  };

  const results: SyncedRemoteFile[] = [];

  for (const file of listJson.files || []) {
    const extId = `gdrive_${file.id}`;
    if (existingExternalIds.has(extId)) continue;

    const sizeNum = file.size ? Number(file.size) : 0;
    if (sizeNum > 7_000_000) continue;

    const modifiedDate = file.modifiedTime
      ? file.modifiedTime.slice(0, 10)
      : new Date().toISOString().slice(0, 10);

    try {
      if (file.mimeType === "application/vnd.google-apps.document") {
        const exportRes = await fetch(
          `https://www.googleapis.com/drive/v3/files/${file.id}/export?mimeType=text/plain`,
          { headers: { Authorization: `Bearer ${accessToken}` } }
        );
        if (!exportRes.ok) continue;
        const docText = (await exportRes.text()).slice(0, 18000);
        results.push({
          externalId: extId,
          fileName: `${file.name}.txt`,
          filePath: `Google Drive / ${file.name}`,
          mimeType: "text/plain",
          sourcePlatform: "Google Drive",
          textContent: docText,
          externalUrl: file.webViewLink,
          fileSizeBytes: new Blob([docText]).size,
          fileModifiedDate: modifiedDate,
        });
      } else if (
        file.mimeType.startsWith("image/") ||
        file.mimeType === "application/pdf"
      ) {
        const mediaRes = await fetch(
          `https://www.googleapis.com/drive/v3/files/${file.id}?alt=media`,
          { headers: { Authorization: `Bearer ${accessToken}` } }
        );
        if (!mediaRes.ok) continue;
        const buf = await mediaRes.arrayBuffer();
        if (buf.byteLength > 7_000_000) continue;
        const base64 = arrayBufferToBase64(buf);
        const dataUrl = `data:${file.mimeType};base64,${base64}`;
        results.push({
          externalId: extId,
          fileName: file.name,
          filePath: `Google Drive / ${file.name}`,
          mimeType: file.mimeType,
          sourcePlatform: "Google Drive",
          base64Data: dataUrl,
          previewImageUrl: file.mimeType.startsWith("image/") ? dataUrl : undefined,
          externalUrl: file.webViewLink,
          fileSizeBytes: buf.byteLength,
          fileModifiedDate: modifiedDate,
        });
      } else {
        const textRes = await fetch(
          `https://www.googleapis.com/drive/v3/files/${file.id}?alt=media`,
          { headers: { Authorization: `Bearer ${accessToken}` } }
        );
        if (!textRes.ok) continue;
        const text = (await textRes.text()).slice(0, 18000);
        results.push({
          externalId: extId,
          fileName: file.name,
          filePath: `Google Drive / ${file.name}`,
          mimeType: file.mimeType || "text/plain",
          sourcePlatform: "Google Drive",
          textContent: text,
          externalUrl: file.webViewLink,
          fileSizeBytes: sizeNum || new Blob([text]).size,
          fileModifiedDate: modifiedDate,
        });
      }
    } catch {
      // Skip individual unreadable Drive items
    }
  }

  return results;
}

export async function fetchRealDriveItems(
  accessToken: string,
  existingExternalIds: Set<string>,
  selectedFolderIds: string[] = [],
  maxFiles = 15
): Promise<SyncedRemoteFile[]> {
  const mimeClauses = [
    "mimeType contains 'image/'",
    "mimeType = 'application/pdf'",
    "mimeType = 'application/vnd.google-apps.document'",
    "mimeType = 'text/plain'",
    "mimeType = 'text/markdown'",
  ].join(" or ");

  let queryStr = `(${mimeClauses}) and trashed = false`;
  if (selectedFolderIds.length > 0) {
    const folderFilter = selectedFolderIds
      .slice(0, 10)
      .map((fid) => `'${fid.replace(/[^a-zA-Z0-9_-]/g, "")}' in parents`)
      .join(" or ");
    queryStr = `(${folderFilter}) and ${queryStr}`;
  }

  return fetchDriveFilesByQuery(
    accessToken,
    queryStr,
    existingExternalIds,
    maxFiles
  );
}

/**
 * Searches the user's ENTIRE Google Drive in real time using fullText/name matching.
 */
export async function searchRealDriveLive(
  accessToken: string,
  naturalQuery: string,
  existingExternalIds: Set<string>,
  maxFiles = 6
): Promise<SyncedRemoteFile[]> {
  const tokens = extractLiveSearchTokens(naturalQuery).slice(0, 4);
  if (tokens.length === 0) return [];

  const mimeClauses = [
    "mimeType contains 'image/'",
    "mimeType = 'application/pdf'",
    "mimeType = 'application/vnd.google-apps.document'",
    "mimeType = 'text/plain'",
    "mimeType = 'text/markdown'",
  ].join(" or ");

  const textClauses = tokens
    .map((t) => {
      const safe = t.replace(/['\\]/g, "");
      return `fullText contains '${safe}' or name contains '${safe}'`;
    })
    .join(" or ");

  const queryStr = `(${mimeClauses}) and (${textClauses}) and trashed = false`;
  return fetchDriveFilesByQuery(
    accessToken,
    queryStr,
    existingExternalIds,
    maxFiles
  );
}
