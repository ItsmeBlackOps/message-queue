import type { VercelRequest, VercelResponse } from "@vercel/node";
import { getQueueCollection } from "./_lib/db";
import { authenticate } from "./_lib/auth";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });
  if (!authenticate(req, res)) return;

  try {
    const col = await getQueueCollection();

    const pipeline = [
      {
        $group: {
          _id: { topic: "$topic", status: "$status" },
          count: { $sum: 1 },
        },
      },
    ];

    const results = await col.aggregate(pipeline).toArray();

    const stats: Record<string, Record<string, number>> = {};

    for (const r of results) {
      const topic = r._id.topic;
      const status = r._id.status;
      if (!stats[topic]) stats[topic] = { unread: 0, processing: 0, read: 0, total: 0 };
      stats[topic][status] = r.count;
      stats[topic].total += r.count;
    }

    return res.status(200).json(stats);
  } catch (err: any) {
    console.error("Stats error:", err);
    return res.status(500).json({ error: "Internal server error", detail: err.message });
  }
}
