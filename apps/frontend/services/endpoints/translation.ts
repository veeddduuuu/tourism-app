import { apiDelete, apiGet, apiPost } from "../http";
import type {
  ListResponse,
  NewSavedPhrase,
  Paginated,
  SavedPhrase,
  SpeechTranslationResult,
  TranslationLanguage,
  TranslationResult,
} from "../contracts";

/** GET /translation/languages — languages the Bhashini pipeline accepts. */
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

/** POST /translation/translate — text → text. 422 `unsupported_language` for bad pairs. */
export async function translateText(
  text: string,
  source: string,
  target: string,
  signal?: AbortSignal
): Promise<TranslationResult> {
  const res = await apiPost<{ data: TranslationResult }>(
    "/translation/translate",
    { text, source, target },
    { signal, timeoutMs: 20_000 }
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
