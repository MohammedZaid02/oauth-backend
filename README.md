# Auth Backend — Node.js / Express / TypeScript / MongoDB / Redis

Production-grade JWT authentication API with Redis-backed session management.

## Prerequisites

- Node.js 18+
- MongoDB (local or Atlas)
- Redis (local or Upstash/Redis Cloud)

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Copy and configure environment
cp .env.example .env
# Edit .env with your MongoDB URI, Redis URL, and JWT secrets

# 3. Start development server
npm run dev

# 4. Build for production
npm run build && npm start
```

## Environment Variables

| Variable | Description | Default |
|---|---|---|
| `MONGODB_URI` | MongoDB connection string | — |
| `REDIS_URL` | Redis connection string | — |
| `JWT_ACCESS_SECRET` | Secret for access tokens (use 64+ random bytes) | — |
| `JWT_REFRESH_SECRET` | Secret for refresh tokens (different from access!) | — |
| `JWT_ACCESS_EXPIRES_IN` | Access token TTL | `15m` |
| `JWT_REFRESH_EXPIRES_IN` | Refresh token TTL | `7d` |
| `CORS_ORIGIN` | Frontend URL for CORS | `http://localhost:3000` |
| `COOKIE_SECURE` | Set `true` in production (HTTPS only) | `false` |
| `IP_WHITELIST` | Comma-separated IPs (empty = allow all) | `` |
| `RATE_LIMIT_MAX_REQUESTS` | Max auth requests per window per IP | `5` |
| `RATE_LIMIT_WINDOW_MS` | Rate limit window in ms | `60000` |

> **Generate secrets**: `node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"`

## API Endpoints

| Method | Path | Auth | Description |
|---|---|---|---|
| `POST` | `/api/auth/register` | No | Register new user |
| `POST` | `/api/auth/login` | No | Login, receive access + refresh token |
| `POST` | `/api/auth/refresh` | Cookie | Silently refresh access token |
| `GET` | `/api/auth/me` | Bearer | Get current user |
| `POST` | `/api/auth/logout` | Bearer | Logout, revoke tokens |
| `GET` | `/health` | No | Health check |

## Architecture

```
src/
├── config/         # DB, Redis, env config (validated on startup)
├── controllers/    # Thin request handlers — delegate to services
├── services/       # Business logic (auth flow, token management)
├── routes/         # Route definitions with middleware chains
├── middleware/     # Auth, rate limiter, IP whitelist, error handler
├── models/         # Mongoose schemas
├── utils/          # JWT helpers, Zod validators
├── types/          # TypeScript type definitions
├── app.ts          # Express setup (Helmet, CORS, middleware)
└── server.ts       # Startup, graceful shutdown
```

## Security Decisions

| Feature | Implementation |
|---|---|
| Password hashing | bcrypt with cost factor 12 |
| Access token | JWT, 15m TTL, stored in client memory |
| Refresh token | JWT, 7d TTL, HttpOnly + Secure + SameSite=Strict cookie |
| Token revocation | Redis blacklist for access tokens; Redis deletion for refresh tokens |
| Refresh token rotation | New refresh token issued on every refresh call |
| Rate limiting | Redis store — shared across all server instances |
| Input validation | Zod schemas with coercion |
| User enumeration | Identical error messages for wrong email / wrong password |

## Postman Collection

Import `postman_collection.json` — it auto-captures the access token after login.
