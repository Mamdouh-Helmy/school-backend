import { HttpError } from "./route";

// In-memory limiter: fine for one instance. Use Redis/Upstash if you scale horizontally.
const hits = new Map<string, number[]>();

export function rateLimit(key: string, max: number, windowMs: number) {
  const now = Date.now();
  const arr = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (arr.length >= max) throw new HttpError(429, "محاولات كتير، جرّب بعد شوية", "RATE_LIMITED");
  arr.push(now);
  hits.set(key, arr);
  if (hits.size > 10000) {
    for (const [k, v] of hits) if (v.every((t) => now - t >= windowMs)) hits.delete(k);
  }
}
