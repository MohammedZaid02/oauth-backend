import { Request, Response, NextFunction } from 'express';
import config from '../config';


export const ipWhitelist = (
    req: Request,
    res: Response,
    next: NextFunction
): void => {
    // No whitelist configured → allow all traffic
    if (!config.ipWhitelist.length) {
        return next();
    }

    const clientIp =
        (req.ip) ||
        (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
        req.socket.remoteAddress ||
        '';

    // Normalize IPv6-mapped IPv4 addresses (e.g. ::ffff:127.0.0.1 → 127.0.0.1)
    const normalizedIp = clientIp.replace(/^::ffff:/, '');

    if (!config.ipWhitelist.includes(normalizedIp)) {
        res.status(403).json({
            success: false,
            message: 'Access denied: your IP is not whitelisted',
        });
        return;
    }

    next();
};
