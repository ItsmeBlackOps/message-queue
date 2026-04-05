import type { VercelRequest, VercelResponse } from "@vercel/node";

export function authenticate(
  req: VercelRequest,
  res: VercelResponse
): boolean {
  const apiKey = process.env.MQ_API_KEY;
  if (!apiKey) return true; // No key configured = open access

  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith("Bearer ")) {
    res.status(401).json({ error: "Missing Authorization header" });
    return false;
  }

  const token = auth.slice(7);
  if (token !== apiKey) {
    res.status(403).json({ error: "Invalid API key" });
    return false;
  }

  return true;
}
