import { Request } from 'express';

export interface AuthRequest extends Request {
    user?: {
        id: string;
        email: string;
        role: string;
    };
    
    token?: string;
}

export interface JwtAccessPayload {
    sub: string;   // user ID
    email: string;
    role: string;
    iat?: number;
    exp?: number;
}

export interface JwtRefreshPayload {
    sub: string;   // user ID
    tokenId: string; // unique ID stored in Redis for invalidation
    iat?: number;
    exp?: number;
}

export interface RegisterDto {
    name: string;
    email: string;
    password: string;
}

export interface LoginDto {
    email: string;
    password: string;
}

export interface TokenPair {
    accessToken: string;
    refreshToken: string;
}

export interface ApiResponse<T = unknown> {
    success: boolean;
    message: string;
    data?: T;
}
