import rateLimit from 'express-rate-limit';

// Standard API limiter (e.g., 100 requests / 15 mins)
export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 100, // Limit each IP to 100 requests per `window`
  standardHeaders: 'draft-7', // draft-6: `RateLimit-*` headers; draft-7: combined `RateLimit` header
  legacyHeaders: false, // Disable the `X-RateLimit-*` headers
  message: {
    status: 429,
    message: 'Too many requests from this IP, please try again after 15 minutes'
  }
});

// Stricter AI limiter (e.g., 10 requests / hr)
export const aiLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  limit: 10, // Limit each IP to 10 requests per `window`
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    status: 429,
    message: 'Too many AI requests from this IP, please try again after an hour'
  }
});

// Place hub (story + catalog) — cached story, but first open per place hits Groq.
export const placeHubLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    status: 429,
    message: 'Too many place hub requests. Please try again later.',
  },
});

// Place hub chat — conversational, so more generous than trip planning.
export const placeChatLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 40,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    status: 429,
    message: 'Too many place chat requests. Please try again in a few minutes.',
  },
});

// Trip editor chat + weather reroute — one small LLM call each, so looser
// than full trip planning.
export const tripAssistLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    status: 429,
    message: 'Too many trip edit requests. Please try again in a few minutes.',
  },
});

// Clothing try-on image generation.
export const tryOnLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    status: 429,
    message: 'Too many try-on requests. Please try again later.',
  },
});

export const translationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 60, // Limit each IP to 60 translation/ASR requests per `window`
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: {
    status: 429,
    message: 'Too many translation requests from this IP, please try again after 15 minutes'
  }
});
