import swaggerJsdoc from 'swagger-jsdoc';
import swaggerUi from 'swagger-ui-express';
import { Application, Request, Response } from 'express';
import config from './index';

// ─── OpenAPI Definition ───────────────────────────────────────────────────────
const options: swaggerJsdoc.Options = {
    definition: {
        openapi: '3.0.0',
        info: {
            title: 'OAuthShield',
            version: '1.0.0',
            description:
                'Production-grade JWT authentication API — access token (15m) + HttpOnly refresh token cookie (7d) with rotation, Redis blacklisting, and rate limiting.',
            contact: { name: 'API Support' },
        },
        servers: [
            {
                url: `http://localhost:${config.port}`,
                description: 'Development',
            },
            {
                url: 'https://your-backend.railway.app',
                description: 'Production',
            },
        ],
        // ─── Reusable Components ───────────────────────────────────────────
        components: {
            securitySchemes: {
                BearerAuth: {
                    type: 'http',
                    scheme: 'bearer',
                    bearerFormat: 'JWT',
                    description: 'Access token received from /login or /refresh',
                },
            },
            schemas: {
                // ── Request Bodies ─────────────────────────────────────────
                RegisterRequest: {
                    type: 'object',
                    required: ['name', 'email', 'password'],
                    properties: {
                        name: {
                            type: 'string',
                            minLength: 2,
                            maxLength: 100,
                            example: 'Jane Doe',
                        },
                        email: {
                            type: 'string',
                            format: 'email',
                            example: 'jane@example.com',
                        },
                        password: {
                            type: 'string',
                            minLength: 8,
                            description: 'Must contain uppercase, lowercase, and a digit',
                            example: 'Secret123',
                        },
                    },
                },
                LoginRequest: {
                    type: 'object',
                    required: ['email', 'password'],
                    properties: {
                        email: { type: 'string', format: 'email', example: 'jane@example.com' },
                        password: { type: 'string', example: 'Secret123' },
                    },
                },
                // ── Response Models ────────────────────────────────────────
                User: {
                    type: 'object',
                    properties: {
                        id: { type: 'string', example: '64a7f3b2c1234567890abcde' },
                        name: { type: 'string', example: 'Jane Doe' },
                        email: { type: 'string', example: 'jane@example.com' },
                        role: { type: 'string', enum: ['user', 'admin'], example: 'user' },
                    },
                },
                LoginResponse: {
                    type: 'object',
                    properties: {
                        success: { type: 'boolean', example: true },
                        message: { type: 'string', example: 'Login successful' },
                        data: {
                            type: 'object',
                            properties: {
                                accessToken: { type: 'string', example: 'eyJhbGci...' },
                                refreshToken: { type: 'string', example: 'eyJhbGci...', description: 'Also set as HttpOnly cookie for browser clients' },
                                user: { $ref: '#/components/schemas/User' },
                            },
                        },
                    },
                },
                AccessTokenResponse: {
                    type: 'object',
                    properties: {
                        success: { type: 'boolean', example: true },
                        message: { type: 'string', example: 'Token refreshed' },
                        data: {
                            type: 'object',
                            properties: {
                                accessToken: { type: 'string', example: 'eyJhbGci...' },
                            },
                        },
                    },
                },
                MeResponse: {
                    type: 'object',
                    properties: {
                        success: { type: 'boolean', example: true },
                        message: { type: 'string', example: 'User data retrieved' },
                        data: {
                            type: 'object',
                            properties: {
                                user: { $ref: '#/components/schemas/User' },
                            },
                        },
                    },
                },
                SuccessMessage: {
                    type: 'object',
                    properties: {
                        success: { type: 'boolean', example: true },
                        message: { type: 'string', example: 'Operation successful' },
                    },
                },
                // ── Error Models ───────────────────────────────────────────
                ErrorResponse: {
                    type: 'object',
                    properties: {
                        success: { type: 'boolean', example: false },
                        message: { type: 'string', example: 'Error description' },
                    },
                },
                ValidationError: {
                    type: 'object',
                    properties: {
                        success: { type: 'boolean', example: false },
                        message: { type: 'string', example: 'Validation failed' },
                        errors: {
                            type: 'array',
                            items: {
                                type: 'object',
                                properties: {
                                    field: { type: 'string', example: 'body.email' },
                                    message: { type: 'string', example: 'Invalid email address' },
                                },
                            },
                        },
                    },
                },
            },
            // ── Reusable Responses ─────────────────────────────────────────
            responses: {
                Unauthorized: {
                    description: 'Missing or invalid access token',
                    content: {
                        'application/json': {
                            schema: { $ref: '#/components/schemas/ErrorResponse' },
                        },
                    },
                },
                TooManyRequests: {
                    description: 'Rate limit exceeded (5 req/min/IP)',
                    content: {
                        'application/json': {
                            schema: { $ref: '#/components/schemas/ErrorResponse' },
                        },
                    },
                },
            },
        },
        // Global security default (overridden on public routes)
        security: [{ BearerAuth: [] }],
        tags: [
            {
                name: 'Auth',
                description:
                    'Register, login, token refresh, user profile, and logout endpoints',
            },
            // {
            //     name: 'Health',
            //     description: 'Server health check',
            // },
        ],
    },
    // Tell swagger-jsdoc where to find @openapi JSDoc annotations
    apis: ['./src/routes/*.ts'],
};

export const swaggerSpec = swaggerJsdoc(options);

// ─── Mount Swagger UI in Express ──────────────────────────────────────────────
export function setupSwagger(app: Application): void {
    // Serve the interactive Swagger UI
    app.use(
        '/api/docs',
        swaggerUi.serve,
        swaggerUi.setup(swaggerSpec, {
            customSiteTitle: 'Auth API Docs',
            customCss: `
                .swagger-ui .topbar { background-color: #1e293b; }
                .swagger-ui .topbar .download-url-wrapper { display: none; }
            `,
            swaggerOptions: {
                persistAuthorization: true,    // keeps token between page refreshes
                displayRequestDuration: true,  // shows how long each request took
                tryItOutEnabled: true,         // opens Try It Out by default
            },
        })
    );

    // Expose raw OpenAPI JSON for Postman import
    app.get('/api/docs.json', (_req: Request, res: Response) => {
        res.setHeader('Content-Type', 'application/json');
        res.json(swaggerSpec);
    });

    console.log(`Swagger UI  → http://localhost:${config.port}/api/docs`);
    console.log(`OpenAPI JSON → http://localhost:${config.port}/api/docs.json`);
}
