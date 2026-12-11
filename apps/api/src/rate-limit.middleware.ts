import { Injectable, NestMiddleware, HttpException, HttpStatus } from '@nestjs/common';

const hits = new Map<string, { count: number; reset: number }>();
const WINDOW_MS = 60_000;
const MAX = 120;

@Injectable()
export class RateLimitMiddleware implements NestMiddleware {
  use(req: any, res: any, next: () => void) {
    const key = `${req.ip}:${req.path}`;
    const now = Date.now();
    const entry = hits.get(key);
    if (!entry || entry.reset < now) {
      hits.set(key, { count: 1, reset: now + WINDOW_MS });
      return next();
    }
    entry.count += 1;
    if (entry.count > MAX) throw new HttpException('Too many requests', HttpStatus.TOO_MANY_REQUESTS);
    next();
  }
}
