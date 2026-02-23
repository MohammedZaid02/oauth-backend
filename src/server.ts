import app from './app';
import { connectDB } from './config/database';
import redisClient from './config/redis';
import config from './config';

const startServer = async (): Promise<void> => {
    try {
        // Connect to MongoDB before accepting requests
        await connectDB();

        // Verify Redis connectivity
        await redisClient.ping();
        console.log('✅ Redis ping successful');

        const server = app.listen(config.port, () => {
            console.log(`🚀 Server running on http://localhost:${config.port}`);
            console.log(`   Environment: ${config.env}`);
        });

       
        const gracefulShutdown = async (signal: string) => {
            console.log(`\n⚡ Received ${signal}. Graceful shutdown started...`);
            server.close(async () => {
                console.log('HTTP server closed');
                await redisClient.quit();
                console.log('Redis connection closed');
                process.exit(0);
            });

            setTimeout(() => {
                console.error('Forced shutdown after timeout');
                process.exit(1);
            }, 10_000);
        };

        process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
        process.on('SIGINT', () => gracefulShutdown('SIGINT'));

        // Handle unhandled promise rejections (programming errors)
        process.on('unhandledRejection', (reason) => {
            console.error('💥 Unhandled Rejection:', reason);
            // In production, restart the process (let the process manager handle recovery)
            process.exit(1);
        });

    } catch (error) {
        console.error('❌ Failed to start server:', error);
        process.exit(1);
    }
};

startServer();
