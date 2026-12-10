import type { Request, Response } from "express";
import { safeFetchWebPage } from "../server/gemini.ts";

export default async function handler(req: Request, res: Response) {
  if (req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed. Use POST." });
    return;
  }

  try {
    const { url } = req.body || {};
    const page = await safeFetchWebPage(url);
    res.status(200).json(page);
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to fetch web link.";
    res.status(400).json({ error: message });
  }
}
