import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { and, desc, eq, sql } from 'drizzle-orm';
import { db } from '../db';
import { savedPhrases } from '../db/schema';
import { translationLimiter } from '../middleware/rateLimit';
import { getAuthUserId, optionalAuth, requireAuth } from '../middleware/auth';
import { parseQuery } from '../utils/parseQuery';
import { logUpstreamError } from '../middleware/errorHandler';
import {
  translate,
  transcribe,
  transcribeAndTranslate,
  SUPPORTED_LANGUAGES,
  translationCapability,
  BhashiniError,
} from '../services/bhashini';

const router = Router();

const translateSchema = z.object({
  text: z.string().min(1).max(5000),
  source: z.string().min(2).max(5),
  target: z.string().min(2).max(5),
});

const transcribeSchema = z.object({
  audioContent: z.string().min(1), // base64-encoded audio
  source: z.string().min(2).max(5),
  audioFormat: z.string().default('wav'),
  samplingRate: z.coerce.number().int().positive().default(16000),
});

const sttTranslateSchema = transcribeSchema.extend({
  target: z.string().min(2).max(5),
});

// Unsupported language pairs are the caller's problem (422, with the reason);
// missing credentials are 503; anything Bhashini itself returns is logged and
// surfaced as a generic 502 so provider payloads never reach the client.
function handleServiceError(err: unknown, req: Request, res: Response, next: NextFunction): void {
  if (err instanceof BhashiniError) {
    if (err.code === 'unsupported_language') {
      res.status(422).json({ error: 'Language pair not supported', code: 'unsupported_language', detail: err.message });
      return;
    }
    logUpstreamError(req, 'translation', err);
    if (err.code === 'not_configured') {
      res.status(503).json({ error: 'Translation is not configured', code: 'provider_not_configured' });
      return;
    }
    res.status(502).json({ error: 'Translation provider failed, please retry', code: 'upstream_error' });
    return;
  }
  next(err);
}

// GET /translation/languages — the languages this pipeline can handle
router.get('/languages', (_req: Request, res: Response) => {
  const languages = Object.entries(SUPPORTED_LANGUAGES).map(([code, name]) => ({
    code,
    name,
  }));
  res.json({ data: languages, total: languages.length, coverage: "candidate_languages", note: "Candidate languages only. Check /translation/capabilities for the actual selected pair." });
});

// Read-only provider configuration check, not a fabricated translation.
router.get('/capabilities', translationLimiter, async (req, res, next) => {
  try {
    const { source, target } = z.object({ source: z.string().min(2).max(5), target: z.string().min(2).max(5) }).parse(req.query);
    res.json(await translationCapability(source, target));
  } catch (err) { next(err); }
});

// POST /translation/translate — text → text between two Indian languages
router.post(
  '/translate',
  translationLimiter,
  optionalAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { text, source, target } = translateSchema.parse(req.body);
      const result = await translate(text, source, target);
      res.json({ data: result });
    } catch (err) {
      handleServiceError(err, req, res, next);
    }
  }
);

// POST /translation/transcribe — speech-to-text (ASR) for one language
router.post(
  '/transcribe',
  translationLimiter,
  optionalAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { audioContent, source, audioFormat, samplingRate } =
        transcribeSchema.parse(req.body);
      const result = await transcribe(audioContent, source, audioFormat, samplingRate);
      res.json({ data: result });
    } catch (err) {
      handleServiceError(err, req, res, next);
    }
  }
);

// POST /translation/speech-to-translation — ASR then translate the transcript.
// This is the "translate once text is parsed" flow: audio in `source`, text out
// in both `source` (transcript) and `target` (translation).
router.post(
  '/speech-to-translation',
  translationLimiter,
  optionalAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { audioContent, source, target, audioFormat, samplingRate } =
        sttTranslateSchema.parse(req.body);
      const result = await transcribeAndTranslate(
        audioContent,
        source,
        target,
        audioFormat,
        samplingRate
      );
      res.json({ data: result });
    } catch (err) {
      handleServiceError(err, req, res, next);
    }
  }
);

const phraseSchema = z.object({
  sourceLang: z.string().min(2).max(5),
  targetLang: z.string().min(2).max(5),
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
