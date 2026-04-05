import type { VercelRequest, VercelResponse } from "@vercel/node";
import { v4 as uuidv4 } from "uuid";
import { getQueueCollection } from "./_lib/db";
import { authenticate } from "./_lib/auth";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  if (!authenticate(req, res)) return;

  try {
    const { messages } = req.body || {};

    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: "'messages' must be a non-empty array" });
    }

    const col = await getQueueCollection();
    const now = new Date();

    const docs = messages.map((m: any) => ({
      messageId: uuidv4(),
      topic: m.topic || "intervue",
      payload: m.payload,
      status: "unread" as const,
      createdAt: now,
      updatedAt: now,
      processedAt: null,
      requeuedAt: null,
      consumeAttempts: 0,
      retryCount: 0,
      lastError: null,
      producedBy: m.producedBy || null,
    }));

    const result = await col.insertMany(docs, { ordered: false });

    return res.status(201).json({
      inserted: result.insertedCount,
      messageIds: docs.map((d) => d.messageId),
    });
  } catch (err: any) {
    console.error("Produce-batch error:", err);
    return res.status(500).json({ error: "Internal server error", detail: err.message });
  }
}
