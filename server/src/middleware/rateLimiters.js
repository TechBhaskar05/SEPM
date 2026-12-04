import { ipKeyGenerator, rateLimit } from 'express-rate-limit';

const WINDOW_15_MINUTES = 15 * 60 * 1000;
const WRITE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function limitFromEnv(name, fallback) {
  const parsed = Number.parseInt(process.env[name] ?? '', 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function rateLimitHandler(message) {
  return (_req, res) => {
    res.status(429).json({
      error: { code: 'RATE_LIMITED', message },
    });
  };
}

/**
 * Every mutating request. Read-only endpoints are not counted, so loading a
 * page cannot use up a user's write budget.
 */
export const writeLimiter = rateLimit({
  windowMs: WINDOW_15_MINUTES,
  limit: limitFromEnv('RATE_LIMIT_WRITE_MAX', 100),
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: (req) => !WRITE_METHODS.has(req.method),
  handler: rateLimitHandler(
    'Too many write requests. Please wait a few minutes and try again.',
  ),
});

/** Login and registration attempts, keyed by IP to slow password guessing. */
export const authLimiter = rateLimit({
  windowMs: WINDOW_15_MINUTES,
  limit: limitFromEnv('RATE_LIMIT_AUTH_MAX', 20),
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: rateLimitHandler(
    'Too many authentication attempts. Please wait a few minutes and try again.',
  ),
});

/**
 * Per-user budget for endpoints that call the AI provider. Authenticated
 * requests are keyed by user id so one user cannot consume another user's
 * allowance by sharing an IP; the IP fallback is only for an unexpected
 * unauthenticated call.
 */
export const aiLimiter = rateLimit({
  windowMs: WINDOW_15_MINUTES,
  limit: limitFromEnv('RATE_LIMIT_AI_MAX', 30),
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  keyGenerator: (req) => req.user?.id ?? ipKeyGenerator(req.ip ?? '0.0.0.0'),
  handler: rateLimitHandler(
    'Too many AI requests. Please wait a few minutes and try again.',
  ),
});
