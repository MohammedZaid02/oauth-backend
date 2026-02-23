import { Request, Response, NextFunction } from 'express';
import { AuthRequest } from '../types';
import {
    verifyAccessToken,
    isTokenBlacklisted,
} from '../utils/jwt';
import { createApiError } from './errorHandler';


export const authenticateJWT = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader?.startsWith('Bearer ')) {
            return next(createApiError('Access token required', 401));
        }

        const token = authHeader.split(' ')[1];

        const blacklisted = await isTokenBlacklisted(token);
        if (blacklisted) {
            return next(createApiError('Token has been revoked', 401));
        }

        const payload = verifyAccessToken(token);

        (req as AuthRequest).user = {
            id: payload.sub,
            email: payload.email,
            role: payload.role,
        };
        (req as AuthRequest).token = token;

        next();
    } catch (error: unknown) {
        if (error instanceof Error) {
            if (error.name === 'TokenExpiredError') {
                return next(createApiError('Access token has expired', 401));
            }
            if (error.name === 'JsonWebTokenError') {
                return next(createApiError('Invalid access token', 401));
            }
        }
        next(createApiError('Authentication failed', 401));
    }
};
