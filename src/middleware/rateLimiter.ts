import { Request, Response, NextFunction } from 'express';
import rateLimit from 'express-rate-limit';
import { RedisStore } from 'rate-limit-redis';
import redisClient from '../config/redis';
import config from '../config';


export const authRateLimiter = rateLimit({
    windowMs: config.rateLimit.windowMs,
    max: config.rateLimit.max,
    standardHeaders: true,  // Return rate limit info in `RateLimit-*` headers (RFC 6585)
    legacyHeaders: false,   // Disable deprecated `X-RateLimit-*` headers

    store: new RedisStore({
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        sendCommand: (...args: string[]) => (redisClient as any).call(args[0], ...args.slice(1)),
        prefix: 'rl:auth:',
    }),

    // Custom response for rate-limit exceeded
    handler: (_req: Request, res: Response) => {
        res.status(429).json({
            success: false,
            message: 'Too many requests. Please try again later.',
            retryAfter: Math.ceil(config.rateLimit.windowMs / 1000),
        });
    },

    // Use X-Forwarded-For if behind a trusted proxy (set trust proxy in app.ts)
    keyGenerator: (req: Request) => {
        return (req.ip || req.socket.remoteAddress || 'unknown');
    },
});
