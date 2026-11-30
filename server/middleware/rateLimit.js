/*
  Simple in-memory rate limiter (no extra package needed).
  Stops one person (or a bot) from flooding the server or using up the free AI quota.

  Students in the same college share one internet IP, so limits are counted
  PER LOGGED-IN USER (their login token) where possible, not per IP.
*/

export function rateLimit({ windowMs, max, message, key, methods }) {
  const hits = new Map(); // key -> { count, reset }

  // forget old entries so memory stays small
  setInterval(() => {
    const now = Date.now();
    for (const [k, v] of hits) if (v.reset <= now) hits.delete(k);
  }, windowMs).unref();

  return (req, res, next) => {
    if (methods && !methods.includes(req.method)) return next();
    const id = key(req);
    const now = Date.now();
    let entry = hits.get(id);
    if (!entry || entry.reset <= now) {
      entry = { count: 0, reset: now + windowMs };
      hits.set(id, entry);
    }
    entry.count++;
    if (entry.count > max) {
      res.set("Retry-After", String(Math.ceil((entry.reset - now) / 1000)));
      return res.status(429).json({ message });
    }
    next();
  };
}

// The login token identifies one student; fall back to the IP for logged-out requests
export const byUser = (req) => req.headers.authorization || `ip:${req.ip}`;

// Login attempts: per email + IP, so a whole class can log in at the same time
export const byLogin = (req) => `${req.ip}:${String(req.body?.email || "").toLowerCase()}`;
