import type { VercelRequest, VercelResponse } from "@vercel/node";
import { v4 as uuidv4 } from "uuid";
import { getQueueCollection } from "./_lib/db";
import { authenticate } from "./_lib/auth";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  if (!authenticate(req, res)) return;

  try {
    const { topic = "intervue", payload, producedBy = null } = req.body || {};

    if (!payload || typeof payload !== "object") {
      return res.status(400).json({ error: "Missing or invalid 'payload' object" });
    }

    const col = await getQueueCollection();
    const messageId = uuidv4();
    const now = new Date();

    const doc = {
      messageId,
      topic,
      payload,
      status: "unread" as const,
      createdAt: now,
      updatedAt: now,
      processedAt: null,
      requeuedAt: null,
      consumeAttempts: 0,
      retryCount: 0,
      lastError: null,
      producedBy,
    };

    await col.insertOne(doc);

    return res.status(201).json({
      messageId,
      topic,
      status: "unread",
      createdAt: now.toISOString(),
    });
  } catch (err: any) {
    console.error("Produce error:", err);
    return res.status(500).json({ error: "Internal server error", detail: err.message });
  }
}
