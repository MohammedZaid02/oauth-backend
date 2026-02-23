import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import config from '../config';
import redisClient from '../config/redis';
import { JwtAccessPayload, JwtRefreshPayload, TokenPair } from '../types';


const refreshKey = (userId: string, tokenId: string) =>
    `refresh:${userId}:${tokenId}`;
const blacklistKey = (jti: string) => `blacklist:${jti}`;

/**
 * Creates an access+refresh token pair and persists the refresh token
 * meta in Redis (NOT the full token — just the tokenId for fast O(1) lookup).
 */
export const generateTokenPair = async (
    userId: string,
    email: string,
    role: string
): Promise<TokenPair> => {
    const tokenId = uuidv4(); // unique ID for this refresh token issuance

    // Access token: short-lived (15m), contains user claims
    const accessPayload: JwtAccessPayload = { sub: userId, email, role };
    const accessToken = jwt.sign(accessPayload, config.jwt.accessSecret, {
        expiresIn: config.jwt.accessExpiresIn as jwt.SignOptions['expiresIn'],
        algorithm: 'HS256',
    });

    // Refresh token: long-lived (7d), contains minimal claims + tokenId for rotation
    const refreshPayload: JwtRefreshPayload = { sub: userId, tokenId };
    const refreshToken = jwt.sign(refreshPayload, config.jwt.refreshSecret, {
        expiresIn: config.jwt.refreshExpiresIn as jwt.SignOptions['expiresIn'],
        algorithm: 'HS256',
    });


    await redisClient.setex(
        refreshKey(userId, tokenId),
        config.jwt.refreshTtlSeconds,
        '1' // value is irrelevant; existence is the signal
    );

    return { accessToken, refreshToken };
};

export const verifyAccessToken = (token: string): JwtAccessPayload => {
    return jwt.verify(token, config.jwt.accessSecret) as JwtAccessPayload;
};


export const verifyRefreshToken = (token: string): JwtRefreshPayload => {
    return jwt.verify(token, config.jwt.refreshSecret) as JwtRefreshPayload;
};

export const revokeRefreshToken = async (
    userId: string,
    tokenId: string
): Promise<void> => {
    await redisClient.del(refreshKey(userId, tokenId));
};

export const isRefreshTokenValid = async (
    userId: string,
    tokenId: string
): Promise<boolean> => {
    const exists = await redisClient.exists(refreshKey(userId, tokenId));
    return exists === 1;
};


export const blacklistAccessToken = async (
    token: string,
    remainingTtlSeconds: number
): Promise<void> => {

    await redisClient.setex(
        blacklistKey(token),
        Math.max(remainingTtlSeconds, 1),
        '1'
    );
};


export const isTokenBlacklisted = async (token: string): Promise<boolean> => {
    const exists = await redisClient.exists(blacklistKey(token));
    return exists === 1;
};
