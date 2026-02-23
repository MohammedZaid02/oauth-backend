import { Router } from 'express';
import * as authController from '../controllers/authController';
import { authenticateJWT } from '../middleware/authenticateJWT';
import { authRateLimiter } from '../middleware/rateLimiter';
import { ipWhitelist } from '../middleware/ipWhitelist';
import { validate } from '../middleware/validate';
import { registerSchema, loginSchema } from '../utils/validators';

const router: Router = Router();

router.use(ipWhitelist);
router.use(authRateLimiter);

// ─────────────────────────────────────────────────────────────────────────────
// SWAGGER ANNOTATIONS
// ─────────────────────────────────────────────────────────────────────────────

/**
 * @openapi
 * /api/auth/register:
 *   post:
 *     tags: [Auth]
 *     summary: Create a new user account
 *     description: |
 *       Registers a new user and immediately returns tokens — no separate login step needed.
 *       Password is hashed with bcrypt (cost 12).
 *       The refreshToken is also set as an HttpOnly cookie for browser-based clients.
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/RegisterRequest'
 *     responses:
 *       201:
 *         description: Account created — tokens returned
 *         headers:
 *           Set-Cookie:
 *             description: HttpOnly refresh token cookie
 *             schema:
 *               type: string
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/LoginResponse'
 *             example:
 *               success: true
 *               message: Registration successful
 *               data:
 *                 accessToken: eyJhbGci...
 *                 refreshToken: eyJhbGci...
 *                 user:
 *                   id: 64a7f3b2c1234567890abcde
 *                   name: Jane Doe
 *                   email: jane@example.com
 *                   role: user
 *       409:
 *         description: Email already registered
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       422:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ValidationError'
 *       429:
 *         $ref: '#/components/responses/TooManyRequests'
 */
router.post(
    '/register',
    validate(registerSchema),
    authController.register
);

/**
 * @openapi
 * /api/auth/login:
 *   post:
 *     tags: [Auth]
 *     summary: Authenticate and receive tokens
 *     description: |
 *       Validates credentials and returns:
 *       - **accessToken** in the JSON body (store in memory, NOT localStorage)
 *       - **refreshToken** in an HttpOnly `SameSite=Strict` cookie (automatic, not visible in JS)
 *
 *       The access token expires in **15 minutes**.
 *       The refresh token expires in **7 days**.
 *     security: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/LoginRequest'
 *     responses:
 *       200:
 *         description: Login successful
 *         headers:
 *           Set-Cookie:
 *             description: HttpOnly refresh token cookie (refreshToken=...; Path=/api/auth; HttpOnly; SameSite=Strict)
 *             schema:
 *               type: string
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/LoginResponse'
 *       401:
 *         description: Invalid credentials
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *             example:
 *               success: false
 *               message: Invalid email or password
 *       403:
 *         description: Account deactivated
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       422:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ValidationError'
 *       429:
 *         $ref: '#/components/responses/TooManyRequests'
 */
router.post(
    '/login',
    validate(loginSchema),
    authController.login
);

/**
 * @openapi
 * /api/auth/refresh:
 *   post:
 *     tags: [Auth]
 *     summary: Silently refresh the access token
 *     description: |
 *       Uses the HttpOnly **refreshToken cookie** (sent automatically by the browser)
 *       to issue a new access token.
 *
 *       **Refresh token rotation** is implemented:
 *       - The old refresh token is revoked in Redis
 *       - A brand-new refresh token is set in the cookie
 *
 *       If you replay an old refresh token after rotation, you receive `401`
 *       (the tokenId no longer exists in Redis).
 *
 *       > **Note:** In Swagger UI, cookies cannot be sent cross-origin.
 *       > Test this endpoint with Postman or the frontend flow.
 *     security: []
 *     parameters:
 *       - in: cookie
 *         name: refreshToken
 *         required: true
 *         schema:
 *           type: string
 *         description: HttpOnly refresh token (set automatically by /login)
 *     responses:
 *       200:
 *         description: New access token issued
 *         headers:
 *           Set-Cookie:
 *             description: New HttpOnly refresh token cookie (rotation)
 *             schema:
 *               type: string
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/AccessTokenResponse'
 *       401:
 *         description: No refresh token, token revoked, or token expired
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       429:
 *         $ref: '#/components/responses/TooManyRequests'
 */
router.post('/refresh', authController.refreshToken);

/**
 * @openapi
 * /api/auth/me:
 *   get:
 *     tags: [Auth]
 *     summary: Get current user profile
 *     description: |
 *       Returns the authenticated user's data.
 *
 *       **Auth middleware checks:**
 *       1. `Authorization: Bearer <accessToken>` header must be present
 *       2. JWT signature and expiry verified
 *       3. Access token checked against Redis blacklist (handles pre-expiry logout)
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: User profile
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/MeResponse'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       429:
 *         $ref: '#/components/responses/TooManyRequests'
 */
router.get('/me', authenticateJWT, authController.getMe);

/**
 * @openapi
 * /api/auth/logout:
 *   post:
 *     tags: [Auth]
 *     summary: Revoke session and clear tokens
 *     description: |
 *       Performs a full, server-side logout:
 *
 *       1. **Refresh token** — deleted from Redis (immediate revocation)
 *       2. **Access token** — blacklisted in Redis for its remaining TTL
 *       3. **Cookie** — cleared (`maxAge: 0`)
 *
 *       After this call, neither token can be reused.
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: Logged out successfully
 *         headers:
 *           Set-Cookie:
 *             description: Clears the refreshToken cookie (maxAge=0)
 *             schema:
 *               type: string
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessMessage'
 *             example:
 *               success: true
 *               message: Logged out successfully
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       429:
 *         $ref: '#/components/responses/TooManyRequests'
 */
router.post('/logout', authenticateJWT, authController.logout);

export default router;
