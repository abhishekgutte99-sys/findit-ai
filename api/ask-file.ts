import type { Request, Response } from "express";
import { askAboutFileWithGemini } from "../server/gemini.ts";

function parseJsonBody(body: unknown): Record<string, unknown> {
  if (typeof body === "string") {
    return JSON.parse(body) as Record<string, unknown>;
  }
  return (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
}

export default async function handler(req: Request, res: Response) {
  if (req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed. Use POST." });
    return;
  }

  try {
    const payload = parseJsonBody(req.body);
    const result = await askAboutFileWithGemini(payload as never);
    res.status(200).json(result);
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to answer question about file.";
    const status = message.includes("GEMINI_API_KEY") ? 503 : 400;
    res.status(status).json({ error: message });
  }
}
