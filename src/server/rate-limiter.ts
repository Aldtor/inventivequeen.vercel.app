type Bucket = { hits: number[]; expires: number };

// Per-worker backstop. Use the hosting firewall for a shared limit across regions.
// Bounded storage, lazy expiry and no interval holding the worker open.
export function createLimiter(capacity = 4096, now: () => number = Date.now) {
  const buckets = new Map<string, Bucket>();
  let sweepAt = 0;
  return (key: string, limit: number, windowMs = 60_000): number => {
    const time = now();
    if (time >= sweepAt) {
      for (const [id, item] of buckets) if (item.expires <= time) buckets.delete(id);
      sweepAt = time + 5000;
    }
    let item = buckets.get(key);
    if (!item) {
      if (buckets.size >= capacity) return Math.max(1, Math.ceil((sweepAt - time) / 1000));
      item = { hits: [], expires: 0 };
      buckets.set(key, item);
    }
    item.hits = item.hits.filter((t) => t > time - windowMs);
    if (item.hits.length >= limit)
      return Math.max(1, Math.ceil((item.hits[0]! + windowMs - time) / 1000));
    item.hits.push(time);
    item.expires = time + windowMs;
    return 0;
  };
}

export const limitNetwork = createLimiter();
export const limitAccount = createLimiter();

// Trust the edge-managed header only on Vercel. Other deployments share a local bucket.
export function clientKey(request: Request, vercel: boolean): string {
  if (!vercel) return "local";
  const ip =
    request.headers.get("x-vercel-forwarded-for") ?? request.headers.get("x-forwarded-for");
  return ip && /^[\da-f:.]{2,45}$/i.test(ip.trim()) ? ip.trim().toLowerCase() : "unknown";
}
