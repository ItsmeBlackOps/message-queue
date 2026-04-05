import type { VercelRequest, VercelResponse } from "@vercel/node";
import { getQueueCollection } from "./_lib/db";
import { authenticate } from "./_lib/auth";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  if (!authenticate(req, res)) return;

  try {
    const { messageId, error: errorMsg = null } = req.body || {};

    if (!messageId) {
      return res.status(400).json({ error: "Missing 'messageId'" });
    }

    const col = await getQueueCollection();
    const now = new Date();

    const result = await col.findOneAndUpdate(
      { messageId },
      {
        $set: {
          status: "unread",
          processingBy: null,
          processingDeadline: null,
          lastError: errorMsg,
          updatedAt: now,
        },
      },
      { returnDocument: "after" }
    );

    if (!result) {
      return res.status(404).json({ error: "Message not found" });
    }

    return res.status(200).json({
      messageId: result.messageId,
      status: "unread",
    });
  } catch (err: any) {
    console.error("Nack error:", err);
    return res.status(500).json({ error: "Internal server error", detail: err.message });
  }
}
