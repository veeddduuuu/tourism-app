import { isIP } from 'node:net';
import rateLimit, { ipKeyGenerator, type Options } from 'express-rate-limit';

// Render Free receives public traffic through Cloudflare and has no private ingress.
const renderClientIp: Partial<Options> = process.env.TRUST_RENDER_CLIENT_IP === 'true' ? {
  keyGenerator: (req) => {
    const clientIp = req.get('CF-Connecting-IP');
    return ipKeyGenerator(clientIp && isIP(clientIp) ? clientIp : req.ip ?? 'unknown');
  },
} : {};

/** Same error envelope as every other route: { error, code }. */
function limiter(windowMs: number, limit: number, error: string) {
  return rateLimit({
    ...renderClientIp,
    windowMs,
    limit,
    standardHeaders: 'draft-7', // combined `RateLimit` header
    legacyHeaders: false,
    message: { error, code: 'rate_limited' },
  });
}

// Standard API limiter: 100 requests / 15 min per IP
export const apiLimiter = limiter(
  15 * 60 * 1000,
  100,
  'Too many requests from this IP, please try again after 15 minutes'
);

// Full trip planning: 10 requests / hour per IP
export const aiLimiter = limiter(
  60 * 60 * 1000,
  10,
  'Too many AI requests from this IP, please try again after an hour'
);

// Place hub (story + catalog) — cached story, but first open per place hits OpenRouter.
export const placeHubLimiter = limiter(
  60 * 60 * 1000,
  30,
  'Too many place hub requests. Please try again later.'
);

// Place hub chat — conversational, so more generous than trip planning.
export const placeChatLimiter = limiter(
  15 * 60 * 1000,
  40,
  'Too many place chat requests. Please try again in a few minutes.'
);

// Trip editor chat + weather reroute — one small LLM call each, so looser
// than full trip planning.
export const tripAssistLimiter = limiter(
  15 * 60 * 1000,
  30,
  'Too many trip edit requests. Please try again in a few minutes.'
);

// Clothing try-on image generation.
export const tryOnLimiter = limiter(
  60 * 60 * 1000,
  20,
  'Too many try-on requests. Please try again later.'
);

export const translationLimiter = limiter(
  15 * 60 * 1000,
  60,
  'Too many translation requests from this IP, please try again after 15 minutes'
);

// Account creation through the Clerk Backend API.
export const authLimiter = limiter(
  15 * 60 * 1000,
  10,
  'Too many sign-up attempts. Please try again later.'
);

// Passport visit check-ins — a few per place visit is plenty.
export const passportLimiter = limiter(
  15 * 60 * 1000,
  30,
  'Too many check-ins. Please try again in a few minutes.'
);
