import { Request, Response, NextFunction } from 'express';

interface RateLimitRecord {
  count: number;
  resetTime: number;
}

const memoryStore = new Map<string, RateLimitRecord>();

/**
 * Basic sliding-window rate limiter for sensitive endpoints (login, register).
 * @param windowMs Time window in milliseconds (default: 15 mins)
 * @param max Max requests per IP in that window (default: 15)
 */
export const rateLimiter = (windowMs: number = 15 * 60 * 1000, max: number = 15) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    // In production or behind reverse proxies, use req.ip or x-forwarded-for
    const clientIp = (req.headers['x-forwarded-for'] as string) || req.ip || 'unknown-ip';
    const key = `${req.baseUrl || ''}${req.path}:${clientIp}`;
    const now = Date.now();

    const record = memoryStore.get(key);

    if (!record || now > record.resetTime) {
      memoryStore.set(key, { count: 1, resetTime: now + windowMs });
      next();
      return;
    }

    if (record.count >= max) {
      const retryAfterSec = Math.ceil((record.resetTime - now) / 1000);
      res.setHeader('Retry-After', retryAfterSec);
      res.status(429).json({
        error: 'Too many requests. Please try again later.',
        retryAfterSeconds: retryAfterSec,
      });
      return;
    }

    record.count += 1;
    next();
  };
};

// Cleanup expired memory records every 10 minutes
setInterval(() => {
  const now = Date.now();
  for (const [key, record] of memoryStore.entries()) {
    if (now > record.resetTime) {
      memoryStore.delete(key);
    }
  }
}, 10 * 60 * 1000);
