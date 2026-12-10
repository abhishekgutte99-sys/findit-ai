import JSZip from "jszip";

export interface ExtractedWhatsAppEntry {
  file: File;
  relativePath: string;
}

const SUPPORTED_WA_EXT = /\.(jpe?g|png|webp|gif|pdf|txt)$/i;

function guessMimeFromName(name: string): string {
  const lower = name.toLowerCase();
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".gif")) return "image/gif";
  if (lower.endsWith(".pdf")) return "application/pdf";
  return "text/plain";
}

/**
 * Extracts real chat transcripts (_chat.txt) and media attachments (photos, PDFs)
 * from a WhatsApp "Export Chat -> Include Media" .zip archive directly in the browser.
 */
export async function extractWhatsAppZip(
  zipFile: File,
  maxItems = 25
): Promise<ExtractedWhatsAppEntry[]> {
  const zip = await JSZip.loadAsync(zipFile);
  const entries: ExtractedWhatsAppEntry[] = [];

  const fileList = Object.values(zip.files).filter(
    (entry) =>
      !entry.dir &&
      !entry.name.startsWith("__MACOSX/") &&
      !entry.name.split("/").pop()?.startsWith(".") &&
      SUPPORTED_WA_EXT.test(entry.name)
  );

  // Prioritize chat transcript + images/PDFs
  fileList.sort((a, b) => {
    const aIsChat = a.name.toLowerCase().includes("chat") && a.name.endsWith(".txt");
    const bIsChat = b.name.toLowerCase().includes("chat") && b.name.endsWith(".txt");
    if (aIsChat && !bIsChat) return -1;
    if (!aIsChat && bIsChat) return 1;
    return a.name.localeCompare(b.name);
  });

  for (const entry of fileList.slice(0, maxItems)) {
    const blob = await entry.async("blob");
    if (blob.size === 0 || blob.size > 9_000_000) continue;
    const baseName = entry.name.split("/").pop() || entry.name;
    const mime = guessMimeFromName(baseName);
    const extractedFile = new File([blob], baseName, {
      type: mime,
      lastModified: entry.date ? entry.date.getTime() : Date.now(),
    });
    entries.push({
      file: extractedFile,
      relativePath: `WhatsApp / ${zipFile.name.replace(/\.zip$/i, "")} / ${baseName}`,
    });
  }

  return entries;
}

/**
 * Creates a compact JPEG thumbnail (<= 480px wide, < 95KB) so photos sync
 * safely to Firestore across all devices while full-res images stay cached locally.
 */
export async function createCloudThumbnail(dataUrl: string): Promise<string | undefined> {
  if (!dataUrl.startsWith("data:image/")) return undefined;

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const maxDim = 480;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(undefined);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);

        let quality = 0.72;
        let output = canvas.toDataURL("image/jpeg", quality);
        while (output.length > 95_000 && quality > 0.3) {
          quality -= 0.12;
          output = canvas.toDataURL("image/jpeg", quality);
        }
        resolve(output.length <= 110_000 ? output : undefined);
      } catch {
        resolve(undefined);
      }
    };
    img.onerror = () => resolve(undefined);
    img.src = dataUrl;
  });
}
