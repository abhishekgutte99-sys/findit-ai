import type { Request, Response } from "express";
import { askAboutFileWithGemini } from "../server/gemini.ts";

export default async function handler(req: Request, res: Response) {
  if (req.method !== "POST") {
    res.status(405).json({ error: "Method not allowed. Use POST." });
    return;
  }

  try {
    const result = await askAboutFileWithGemini(req.body);
    res.status(200).json(result);
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to answer question about file.";
    const status = message.includes("GEMINI_API_KEY") ? 503 : 400;
    res.status(status).json({ error: message });
  }
}
