import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { and, desc, eq, sql } from 'drizzle-orm';
import { db } from '../db';
import { savedPhrases } from '../db/schema';
import { translationLimiter } from '../middleware/rateLimit';
import { getAuthUserId, optionalAuth, requireAuth } from '../middleware/auth';
import { parseQuery } from '../utils/parseQuery';
import { logUpstreamError } from '../middleware/errorHandler';
import { bhashiniReadPhoto } from '../services/bhashini';
import { getTranslationConfig } from '../services/translationConfig';
import { AUTO_DETECT_CODE, LANGUAGE_REGISTRY, isSupportedLanguage } from '../services/languages';
import {
  getTranslationCapability,
  transcribeAndTranslate,
  transcribeAudio,
  translateText,
  TranslationServiceError,
} from '../services/translationService';

const router = Router();
export const legacyTranslateRouter = Router();

const translateSchema = z.object({
  text: z.string().min(1).max(5000),
  source: z.string().min(2).max(10).default(AUTO_DETECT_CODE),
  target: z.string().min(2).max(10),
  quality: z.enum(['standard', 'advanced']).optional(),
  context: z.string().trim().max(200).optional(),
});

const transcribeSchema = z.object({
  audioContent: z.string().min(1), // base64-encoded audio
  source: z.string().min(2).max(10).default(AUTO_DETECT_CODE),
  audioFormat: z.string().min(2).max(10).default('wav'),
  samplingRate: z.coerce.number().int().positive().optional(),
  durationSeconds: z.coerce.number().positive().max(300).optional(),
});

const sttTranslateSchema = transcribeSchema.extend({
  target: z.string().min(2).max(10),
  quality: z.enum(['standard', 'advanced']).optional(),
  context: z.string().trim().max(200).optional(),
});

function handleServiceError(err: unknown, req: Request, res: Response, next: NextFunction): void {
  if (err instanceof TranslationServiceError) {
    switch (err.code) {
      case 'unsupported_language':
        res.status(422).json({ error: 'Language pair not supported', code: 'unsupported_language' });
        return;
      case 'input_too_long':
      case 'audio_too_large':
      case 'audio_too_long':
        res.status(413).json({ error: err.message, code: err.code });
        return;
      case 'audio_invalid':
        res.status(400).json({ error: err.message, code: 'audio_invalid' });
        return;
      case 'not_configured':
        logUpstreamError(req, 'translation', err);
        res.status(503).json({ error: 'Translation is not configured', code: 'provider_not_configured' });
        return;
      case 'budget_exhausted':
        res.status(429).json({ error: 'Monthly translation budget reached', code: 'budget_exhausted' });
        return;
      case 'budget_unavailable':
        logUpstreamError(req, 'translation', err);
        res.status(503).json({ error: 'Online translation is temporarily unavailable', code: 'budget_unavailable' });
        return;
      case 'rate_limited':
        res.status(429).json({ error: 'Translation rate limit reached, please retry shortly', code: 'rate_limited' });
        return;
      case 'model_unavailable':
      case 'transcription_unavailable':
        logUpstreamError(req, 'translation', err);
        res.status(503).json({ error: 'Requested translation model is currently unavailable', code: err.code });
        return;
      case 'timeout':
        logUpstreamError(req, 'translation', err);
        res.status(504).json({ error: 'Translation timed out, please retry', code: 'timeout' });
        return;
      case 'invalid_output':
        logUpstreamError(req, 'translation', err);
        res.status(502).json({ error: 'Translation returned an unreadable response, please retry', code: 'invalid_output' });
        return;
      default:
        logUpstreamError(req, 'translation', err);
        res.status(502).json({ error: 'Translation provider failed, please retry', code: 'upstream_error' });
        return;
    }
  }
  next(err);
}

// GET /translation/languages — centralized 23-language registry with script/RTL/capability metadata
router.get('/languages', (_req: Request, res: Response) => {
  res.json({
    data: LANGUAGE_REGISTRY,
    total: LANGUAGE_REGISTRY.length,
    supportsAutoDetect: true,
    coverage: 'scheduled_indian_plus_english',
    note: 'Text and speech recognition capabilities are marked experimental until verified against live benchmark runs. Device speech playback depends on voices installed on your device.',
  });
});

// GET /translation/capabilities — honest pair + service capability discovery
router.get('/capabilities', translationLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { source, target } = z
      .object({
        source: z.string().min(2).max(10),
        target: z.string().min(2).max(10),
      })
      .parse(req.query);
    res.json(await getTranslationCapability(source, target));
  } catch (err) {
    next(err);
  }
});

function handleTextTranslation(legacy = false) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (legacy) res.set('Link', '</api/translation/translate>; rel="successor-version"');
      const { text, source, target, quality, context } = translateSchema.parse(req.body);
      const userScope = getAuthUserId(req) ?? `guest:${req.ip ?? 'anon'}`;
      const result = await translateText({ text, source, target, quality, context, userScope });
      if (legacy) {
        res.json({
          translation: result.translatedText,
          source: result.source,
          target: result.target,
          cached: result.cached,
        });
        return;
      }
      res.json({ data: result });
    } catch (err) {
      handleServiceError(err, req, res, next);
    }
  };
}

router.post('/translate', translationLimiter, optionalAuth, handleTextTranslation());
legacyTranslateRouter.post('/', translationLimiter, optionalAuth, handleTextTranslation(true));

const ocrSchema = z.object({
  source: z.string().trim().toLowerCase().refine(isSupportedLanguage),
  imageContent: z.string().min(4).max(2_800_000).regex(/^\/9j\/[A-Za-z0-9+/]*={0,2}$/),
});

router.post('/ocr', translationLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { source, imageContent } = ocrSchema.parse(req.body);
    const { bhashiniKey, requestTimeoutMs } = getTranslationConfig();
    if (!bhashiniKey) throw new TranslationServiceError('Photo text recognition is not configured', 'not_configured');
    const text = await bhashiniReadPhoto(bhashiniKey, source, imageContent, requestTimeoutMs).catch(() => {
      throw new TranslationServiceError('Photo text recognition failed', 'upstream_error');
    });
    res.json({ data: { text } });
  } catch (err) {
    handleServiceError(err, req, res, next);
  }
});

// POST /translation/transcribe — bounded audio upload -> OpenRouter transcription
router.post(
  '/transcribe',
  translationLimiter,
  optionalAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { audioContent, source, audioFormat, durationSeconds } = transcribeSchema.parse(req.body);
      const result = await transcribeAudio({
        audioBase64: audioContent,
        source,
        audioFormat,
        durationSeconds,
      });
      res.json({ data: result });
    } catch (err) {
      handleServiceError(err, req, res, next);
    }
  }
);

// POST /translation/speech-to-translation — audio -> transcription -> same translation service
router.post(
  '/speech-to-translation',
  translationLimiter,
  optionalAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { audioContent, source, target, audioFormat, durationSeconds, quality, context } =
        sttTranslateSchema.parse(req.body);
      const userScope = getAuthUserId(req) ?? `guest:${req.ip ?? 'anon'}`;
      const result = await transcribeAndTranslate({
        audioBase64: audioContent,
        source,
        target,
        audioFormat,
        durationSeconds,
        quality,
        context,
        userScope,
      });
      res.json({ data: result });
    } catch (err) {
      handleServiceError(err, req, res, next);
    }
  }
);

const phraseSchema = z.object({
  sourceLang: z.string().min(2).max(10),
  targetLang: z.string().min(2).max(10),
  sourceText: z.string().trim().min(1).max(1000),
  translatedText: z.string().trim().min(1).max(2000),
  transliteration: z.string().trim().max(2000).nullish(),
});

const phrasesQuerySchema = z.object({
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(50),
});

// GET /translation/phrases — the caller's saved phrases, newest first
router.get('/phrases', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { page, limit } = parseQuery(phrasesQuerySchema, req.query);
    const where = eq(savedPhrases.userId, getAuthUserId(req)!);
    const [rows, countRows] = await Promise.all([
      db
        .select()
        .from(savedPhrases)
        .where(where)
        .orderBy(desc(savedPhrases.createdAt))
        .limit(limit)
        .offset((page - 1) * limit),
      db.select({ count: sql<number>`count(*)`.mapWith(Number) }).from(savedPhrases).where(where),
    ]);
    res.json({ data: rows, total: countRows[0]?.count ?? 0, page, limit });
  } catch (err) {
    next(err);
  }
});

// POST /translation/phrases — keep a translation
router.post('/phrases', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = phraseSchema.parse(req.body);
    const [row] = await db
      .insert(savedPhrases)
      .values({ ...body, transliteration: body.transliteration ?? null, userId: getAuthUserId(req)! })
      .returning();
    res.status(201).json({ data: row });
  } catch (err) {
    next(err);
  }
});

// DELETE /translation/phrases/:id — owner only; other users' ids are 404
router.delete('/phrases/:id', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const id = z.string().uuid().safeParse(req.params.id);
    const deleted = id.success
      ? await db
          .delete(savedPhrases)
          .where(and(eq(savedPhrases.id, id.data), eq(savedPhrases.userId, getAuthUserId(req)!)))
          .returning({ id: savedPhrases.id })
      : [];
    if (!deleted.length) {
      res.status(404).json({ error: 'Phrase not found' });
      return;
    }
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

export default router;
