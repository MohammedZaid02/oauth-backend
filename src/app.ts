import express, { Application } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import config from './config';
import { requestLogger } from './middleware/requestLogger';
import { errorHandler } from './middleware/errorHandler';
import authRoutes from './routes/authRoutes';
import { setupSwagger } from './config/swagger';

const app: Application = express();

// ─── Trust Proxy ──────────────────────────────────────────────────────────────
// Required when behind Nginx/Load Balancer so req.ip is the real client IP
// Set to the number of proxy hops in your infrastructure (1 for most setups)
if (config.env === 'production') {
    app.set('trust proxy', 1);
}

// ─── Security Headers ─────────────────────────────────────────────────────────
// Disable Helmet's CSP for the Swagger UI route (it loads external scripts/styles)
// All other routes remain fully protected
app.use((req, res, next) => {
    if (req.path.startsWith('/api/docs')) {
        return next();
    }
    helmet()(req, res, next);
});

// ─── CORS ─────────────────────────────────────────────────────────────────────
// credentials: true is required to send/receive cookies cross-origin
app.use(
    cors({
        origin: config.cors.origin,
        credentials: true, // Allow cookies in cross-origin requests
        methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization'],
    })
);

// ─── Body Parsers ─────────────────────────────────────────────────────────────
app.use(express.json({ limit: '10kb' })); // Limit body size to prevent DoS
app.use(express.urlencoded({ extended: true, limit: '10kb' }));

// ─── Cookie Parser ────────────────────────────────────────────────────────────
// Required to read req.cookies (used for refresh token HttpOnly cookie)
app.use(cookieParser());

// ─── Request Logger ───────────────────────────────────────────────────────────
app.use(requestLogger);

// ─── Health Check ─────────────────────────────────────────────────────────────
app.get('/health', (_req, res) => {
    res.status(200).json({
        status: 'ok',
        timestamp: new Date().toISOString(),
        environment: config.env,
    });
});

// ─── API Routes ───────────────────────────────────────────────────────────────
app.use('/api/auth', authRoutes);

// ─── Swagger / OpenAPI Docs ───────────────────────────────────────────────────
// Interactive UI → http://localhost:5000/api/docs
// Raw JSON      → http://localhost:5000/api/docs.json  (import into Postman)
setupSwagger(app);

// ─── 404 Handler ─────────────────────────────────────────────────────────────
app.use((_req, res) => {
    res.status(404).json({ success: false, message: 'Route not found' });
});

// ─── Centralized Error Handler ────────────────────────────────────────────────
// Must be last middleware — Express identifies it by the 4-argument signature
app.use(errorHandler);

export default app;
