import Redis from 'ioredis';
import config from './index';

const redisClient = new Redis(config.redis.url, {
    maxRetriesPerRequest: null, 
    enableOfflineQueue: true,   
    retryStrategy: (times: number) => {
        return Math.min(times * 200, 5000);
    },
});

redisClient.on('connect', () => {
    console.log('Redis connected');
});

redisClient.on('error', (err) => {
    console.error('Redis error:', err.message);
});

redisClient.on('close', () => {
    console.warn(' Redis connection closed');
});

export default redisClient;
