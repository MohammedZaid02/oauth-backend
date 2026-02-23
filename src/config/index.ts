import dotenv from 'dotenv';
dotenv.config();

// Validate critical environment variables on startup
const requiredEnvVars = [
    'MONGODB_URI',
    'REDIS_URL',
    'JWT_ACCESS_SECRET',
    'JWT_REFRESH_SECRET',
];

requiredEnvVars.forEach((key) => {
    if (!process.env[key]) {
        console.error(`Missing required environment variable: ${key}`);
        process.exit(1);
    }
});

const config = {
    env: process.env.NODE_ENV || 'development',
    port: parseInt(process.env.PORT || '5000', 10),

    mongo: {
        uri: process.env.MONGODB_URI as string,
    },

    redis: {
        url: process.env.REDIS_URL as string,
    },

    jwt: {
        accessSecret: process.env.JWT_ACCESS_SECRET as string,
        refreshSecret: process.env.JWT_REFRESH_SECRET as string,
        accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
        refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
        // Refresh token TTL for Redis (seconds) = 7 days
        refreshTtlSeconds: 7 * 24 * 60 * 60,
        // Access token TTL for blacklist (seconds) = 15 minutes
        accessTtlSeconds: 15 * 60,
    },

    cors: {
        origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
    },

    cookie: {
        secure: process.env.COOKIE_SECURE === 'true',
    },

    rateLimit: {
        windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '60000', 10),
        max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '5', 10),
    },

    // Comma-separated IP addresses allowed to access auth routes
    // Empty = allow all (default in dev)
    ipWhitelist: process.env.IP_WHITELIST
        ? process.env.IP_WHITELIST.split(',').map((ip) => ip.trim()).filter(Boolean)
        : [],
};

export default config;
