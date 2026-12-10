import type { Request, Response } from "express";
import { safeFetchWebPage } from "../server/gemini.ts";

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
    const page = await safeFetchWebPage(String(payload.url ?? ""));
    res.status(200).json(page);
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to fetch web link.";
    res.status(400).json({ error: message });
  }
}
