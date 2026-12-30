import { AppError } from './errors.js';

export function createRateLimiter({ max = 120, windowMs = 60_000 } = {}) {
  const buckets = new Map();

  function cleanup(now) {
    if (buckets.size < 1000) return;
    for (const [key, entry] of buckets) {
      if (entry.resetAt <= now) buckets.delete(key);
    }
  }

  return function rateLimit(request, response, next) {
    const now = Date.now();
    cleanup(now);

    const ip = request.ip || request.socket?.remoteAddress || 'unknown';
    let entry = buckets.get(ip);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      buckets.set(ip, entry);
    }

    entry.count += 1;
    const remaining = Math.max(0, max - entry.count);
    const retryAfterSeconds = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));

    response.setHeader('X-RateLimit-Limit', String(max));
    response.setHeader('X-RateLimit-Remaining', String(remaining));

    if (entry.count > max) {
      response.setHeader('Retry-After', String(retryAfterSeconds));
      return next(new AppError(
        429,
        'RATE_LIMITED',
        'Too many submissions from this IP address. Please wait a moment and try again.',
      ));
    }

    return next();
  };
}
