import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { JsonWebTokenError, TokenExpiredError } from 'jsonwebtoken';

// ─── Custom Error Class 
export class ApiError extends Error {
    public statusCode: number;
    public isOperational: boolean;

    constructor(message: string, statusCode: number, isOperational = true) {
        super(message);
        this.statusCode = statusCode;
        this.isOperational = isOperational;
        Error.captureStackTrace(this, this.constructor);
    }
}

// Helper to create ApiError (used in middleware/controllers)
export const createApiError = (message: string, statusCode: number): ApiError =>
    new ApiError(message, statusCode);

export const errorHandler = (
    err: unknown,
    _req: Request,
    res: Response,
    _next: NextFunction
): void => {
    
    if (err instanceof ZodError) {
        res.status(422).json({
            success: false,
            message: 'Validation failed',
            errors: err.errors.map((e) => ({
                field: e.path.join('.'),
                message: e.message,
            })),
        });
        return;
    }

    // ── JWT Errors 
    if (err instanceof TokenExpiredError) {
        res.status(401).json({ success: false, message: 'Token has expired' });
        return;
    }
    if (err instanceof JsonWebTokenError) {
        res.status(401).json({ success: false, message: 'Invalid token' });
        return;
    }

    // ── Custom API Error 
    if (err instanceof ApiError) {
        res.status(err.statusCode).json({
            success: false,
            message: err.message,
        });
        return;
    }

    // ── Mongoose Duplicate Key 
    if (
        typeof err === 'object' &&
        err !== null &&
        'code' in err &&
        (err as { code: number }).code === 11000
    ) {
        res.status(409).json({
            success: false,
            message: 'A resource with that value already exists',
        });
        return;
    }

    const isDev = process.env.NODE_ENV === 'development';
    const errObj = err instanceof Error ? err : new Error('Unknown error');

    console.error('Unhandled error:', errObj);

    res.status(500).json({
        success: false,
        message: 'Internal server error',
        // Expose stack only in development — never in production
        ...(isDev && { stack: errObj.stack }),
    });
};
