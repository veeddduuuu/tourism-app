import { apiDelete, apiGet, apiPost } from "../http";
import type {
  ListResponse,
  NewSavedPhrase,
  Paginated,
  SavedPhrase,
  SpeechTranslationResult,
  TranslationCapability,
  TranslationLanguage,
  TranslationResult,
} from "../contracts";

/** GET /translation/languages — centralized 23-language registry. */
export async function getTranslationLanguages(
  signal?: AbortSignal
): Promise<TranslationLanguage[]> {
  const res = await apiGet<{ data: TranslationLanguage[] }>(
    "/translation/languages",
    undefined,
    { signal }
  );
  return res.data;
}

/** GET /translation/capabilities — honest pair + service capability discovery. */
export async function getTranslationCapability(
  source: string,
  target: string,
  signal?: AbortSignal
): Promise<TranslationCapability> {
  return apiGet<TranslationCapability>(
    "/translation/capabilities",
    { source, target },
    { signal, timeoutMs: 16_000 }
  );
}

/** POST /translation/translate — text → validated translation + transliteration. */
export async function translateText(
  text: string,
  source: string,
  target: string,
  signal?: AbortSignal,
  opts?: { quality?: "standard" | "advanced"; context?: string }
): Promise<TranslationResult> {
  const res = await apiPost<{ data: TranslationResult }>(
    "/translation/translate",
    {
      text,
      source,
      target,
      ...(opts?.quality ? { quality: opts.quality } : {}),
      ...(opts?.context ? { context: opts.context } : {}),
    },
    { signal, timeoutMs: 25_000 }
  );
  return res.data;
}

/** POST /translation/speech-to-translation — base64 audio → transcript + translation. */
export async function translateSpeech(
  input: {
    audioContent: string;
    source: string;
    target: string;
    audioFormat?: string;
    samplingRate?: number;
    durationSeconds?: number;
    quality?: "standard" | "advanced";
    context?: string;
  },
  signal?: AbortSignal
): Promise<SpeechTranslationResult> {
  const res = await apiPost<{ data: SpeechTranslationResult }>(
    "/translation/speech-to-translation",
    input,
    { signal, timeoutMs: 45_000 }
  );
  return res.data;
}

/** GET /translation/phrases — the signed-in user's saved phrases. */
export async function getSavedPhrases(
  query: { page?: number; limit?: number } = {},
  signal?: AbortSignal
): Promise<Paginated<SavedPhrase>> {
  const res = await apiGet<ListResponse<SavedPhrase>>(
    "/translation/phrases",
    { ...query },
    { signal }
  );
  return { items: res.data, total: res.total, page: res.page, limit: res.limit };
}

/** POST /translation/phrases */
export async function savePhrase(phrase: NewSavedPhrase): Promise<SavedPhrase> {
  const res = await apiPost<{ data: SavedPhrase }>("/translation/phrases", phrase);
  return res.data;
}

/** DELETE /translation/phrases/:id */
export async function deleteSavedPhrase(id: string): Promise<void> {
  await apiDelete(`/translation/phrases/${encodeURIComponent(id)}`);
}

export async function readTranslationPhoto(
  imageContent: string,
  source: string,
  signal: AbortSignal
): Promise<string> {
  const result = await apiPost<{ data: { text: string } }>(
    "/translation/ocr", { imageContent, source }, { signal, timeoutMs: 25_000 }
  );
  return result.data.text;
}
