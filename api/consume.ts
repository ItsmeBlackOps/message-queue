import type { VercelRequest, VercelResponse } from "@vercel/node";
import { getQueueCollection } from "./_lib/db";
import { authenticate } from "./_lib/auth";

const PROCESSING_TIMEOUT_MS = 5 * 60 * 1000; // 5 minutes

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });
  if (!authenticate(req, res)) return;

  try {
    const topic = (req.query.topic as string) || "intervue";
    const consumerId = (req.query.consumerId as string) || "default";
    const col = await getQueueCollection();
    const now = new Date();

    // First: release any stale "processing" messages whose deadline has passed
    await col.updateMany(
      {
        topic,
        status: "processing",
        processingDeadline: { $lt: now },
      },
      {
        $set: {
          status: "unread",
          processingBy: null,
          processingDeadline: null,
          updatedAt: now,
        },
      }
    );

    // Atomically claim the oldest unread message
    const result = await col.findOneAndUpdate(
      { topic, status: "unread" },
      {
        $set: {
          status: "processing",
          processingBy: consumerId,
          processingDeadline: new Date(now.getTime() + PROCESSING_TIMEOUT_MS),
          updatedAt: now,
        },
        $inc: { consumeAttempts: 1 },
      },
      {
        sort: { createdAt: 1 }, // FIFO — oldest first
        returnDocument: "after",
      }
    );

    if (!result) {
      return res.status(204).end(); // No messages available
    }

    return res.status(200).json({
      messageId: result.messageId,
      topic: result.topic,
      payload: result.payload,
      createdAt: result.createdAt,
      consumeAttempts: result.consumeAttempts,
    });
  } catch (err: any) {
    console.error("Consume error:", err);
    return res.status(500).json({ error: "Internal server error", detail: err.message });
  }
}
