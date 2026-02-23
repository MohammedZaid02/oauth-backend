import { Response } from 'express';
import User from '../models/User';
import {
    generateTokenPair,
    verifyAccessToken,
    verifyRefreshToken,
    revokeRefreshToken,
    isRefreshTokenValid,
    blacklistAccessToken,
} from '../utils/jwt';
import { createApiError } from '../middleware/errorHandler';
import { RegisterInput, LoginInput } from '../utils/validators';
import { ApiResponse, TokenPair } from '../types';
import config from '../config';

// ─── Cookie Options ───────────────────────────────────────────────────────────
const REFRESH_COOKIE_OPTIONS = {
    httpOnly: true,       
    secure: config.cookie.secure, 
    sameSite: 'strict' as const,    
    maxAge: 7 * 24 * 60 * 60 * 1000, 
    path: '/api/auth',    
};

// ─── Register 
export const registerUser = async (
    dto: RegisterInput,
    res: Response
): Promise<ApiResponse<{ accessToken: string; refreshToken: string; user: object }>> => {
    const { name, email, password } = dto;

   
    const existing = await User.findOne({ email });
    if (existing) {
        throw createApiError('Email is already registered', 409);
    }

    const user = await User.create({ name, email, password });

    
    const tokens: TokenPair = await generateTokenPair(
        user._id.toString(),
        user.email,
        user.role
    );

    res.cookie('refreshToken', tokens.refreshToken, REFRESH_COOKIE_OPTIONS);

    return {
        success: true,
        message: 'Registration successful',
        data: {
            accessToken: tokens.accessToken,
            refreshToken: tokens.refreshToken,
            user: {
                id: user._id.toString(),
                name: user.name,
                email: user.email,
                role: user.role,
            },
        },
    };
};

// ─── Login 
export const loginUser = async (
    dto: LoginInput,
    res: Response
): Promise<ApiResponse<{ accessToken: string; user: object }>> => {
    const { email, password } = dto;

    // Must explicitly select password since schema uses `select: false`
    const user = await User.findOne({ email }).select('+password');
    if (!user) {
        // Use identical error message for non-existent user AND wrong password
        // to prevent user enumeration attacks
        throw createApiError('Invalid email or password', 401);
    }

    if (!user.isActive) {
        throw createApiError('Account has been deactivated', 403);
    }

    const isValid = await user.comparePassword(password);
    if (!isValid) {
        throw createApiError('Invalid email or password', 401);
    }

    const tokens: TokenPair = await generateTokenPair(
        user._id.toString(),
        user.email,
        user.role
    );

    res.cookie('refreshToken', tokens.refreshToken, REFRESH_COOKIE_OPTIONS);

    return {
        success: true,
        message: 'Login successful',
        data: {
            accessToken: tokens.accessToken,
            refreshToken: tokens.refreshToken, // also exposed in body for Postman/API clients
            user: {
                id: user._id.toString(),
                name: user.name,
                email: user.email,
                role: user.role,
            },
        },
    };
};

// ─── Get Me 
export const getMe = async (
    userId: string
): Promise<ApiResponse<object>> => {
    const user = await User.findById(userId);
    if (!user) {
        throw createApiError('User not found', 404);
    }

    return {
        success: true,
        message: 'User data retrieved',
        data: { user },
    };
};

// ─── Refresh Token 
export const refreshAccessToken = async (
    refreshToken: string,
    res: Response
): Promise<ApiResponse<{ accessToken: string }>> => {
    if (!refreshToken) {
        throw createApiError('Refresh token not provided', 401);
    }

    const payload = verifyRefreshToken(refreshToken);

    const valid = await isRefreshTokenValid(payload.sub, payload.tokenId);
    if (!valid) {
        throw createApiError('Refresh token is invalid or expired', 401);
    }

    const user = await User.findById(payload.sub);
    if (!user || !user.isActive) {
        throw createApiError('User not found or deactivated', 401);
    }


    await revokeRefreshToken(payload.sub, payload.tokenId);
    const tokens = await generateTokenPair(
        user._id.toString(),
        user.email,
        user.role
    );

    res.cookie('refreshToken', tokens.refreshToken, REFRESH_COOKIE_OPTIONS);

    return {
        success: true,
        message: 'Token refreshed',
        data: { accessToken: tokens.accessToken },
    };
};

// ─── Logout 
export const logoutUser = async (
    userId: string,
    accessToken: string,
    refreshToken?: string,
    res?: Response
): Promise<ApiResponse> => {
    if (refreshToken) {
        try {
            const payload = verifyRefreshToken(refreshToken);
            await revokeRefreshToken(payload.sub, payload.tokenId);
        } catch {
        }
    }

    try {
        const decoded = verifyAccessToken(accessToken);
        if (decoded.exp) {
            const remainingTtl = decoded.exp - Math.floor(Date.now() / 1000);
            if (remainingTtl > 0) {
                await blacklistAccessToken(accessToken, remainingTtl);
            }
        }
    } catch {
    }

    if (res) {
        res.clearCookie('refreshToken', {
            httpOnly: true,
            secure: config.cookie.secure,
            sameSite: 'strict',
            path: '/api/auth',
        });
    }

    return { success: true, message: 'Logged out successfully' };
};
