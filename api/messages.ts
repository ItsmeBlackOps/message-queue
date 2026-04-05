import type { VercelRequest, VercelResponse } from "@vercel/node";
import { getQueueCollection } from "./_lib/db";
import { authenticate } from "./_lib/auth";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });
  if (!authenticate(req, res)) return;

  try {
    const topic = (req.query.topic as string) || "intervue";
    const status = req.query.status as string;
    const search = req.query.search as string;
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string) || 50));
    const skip = (page - 1) * limit;

    const col = await getQueueCollection();

    const filter: Record<string, any> = { topic };

    if (status && status !== "all") {
      filter.status = status;
    }

    if (search) {
      filter.$or = [
        { "payload.subject": { $regex: search, $options: "i" } },
        { "payload.sender": { $regex: search, $options: "i" } },
        { "payload.body": { $regex: search, $options: "i" } },
        { messageId: { $regex: search, $options: "i" } },
      ];
    }

    const [messages, total] = await Promise.all([
      col.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).toArray(),
      col.countDocuments(filter),
    ]);

    return res.status(200).json({
      messages,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (err: any) {
    console.error("Messages error:", err);
    return res.status(500).json({ error: "Internal server error", detail: err.message });
  }
}
