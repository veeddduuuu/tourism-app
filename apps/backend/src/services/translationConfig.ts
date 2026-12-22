/**
 * Validated runtime configuration and verified OpenRouter tariff estimates for
 * D04 Translate. All model IDs are configurable via environment variables and
 * default to live-verified OpenRouter catalog slugs (verified 2026-12-19).
 *
 * Missing optional advanced or transcription models never crash startup.
 */

export type TranslationMode = 'free_only' | 'free_first' | 'low_cost';

export interface TranslationConfig {
  apiKey: string | null;
  bhashiniKey: string | null;
  baseUrl: string;
  primaryModel: string;
  fallbackModels: string[];
  languagePairOverrides: Record<string, string>;
  freeModels: string[];
  advancedModel: string | null;
  transcriptionModel: string | null;
  transcriptionFallbackModels: string[];
  mode: TranslationMode;
  paidFallbackEnabled: boolean;
  monthlyBudgetUsd: number;
  requirePersistentBudget: boolean;
  maxInputChars: number;
  maxAudioSeconds: number;
  maxAudioBytes: number;
  requestTimeoutMs: number;
  audioTimeoutMs: number;
}

// Verified live OpenRouter catalog defaults (2026-12-19):
export const DEFAULT_PRIMARY_MODEL = 'qwen/qwen4-35b-a3b';
export const DEFAULT_FALLBACK_MODELS = [
  'deepseek/deepseek-v4-flash-0731',
  'z-ai/glm-5.3-flash',
  'meta/muse-ember-1.1',
];
export const DEFAULT_FREE_MODELS = [
  'google/gemma-4-31b-it:free',
  'google/gemma-4-26b-a4b-it:free',
  'z-ai/glm-5.3:free',
];
export const DEFAULT_ADVANCED_MODEL = 'google/gemini-3.1-flash-lite';
export const DEFAULT_TRANSCRIPTION_MODEL = 'openai/whisper-large-v3-turbo';
export const DEFAULT_TRANSCRIPTION_FALLBACK_MODELS = [
  'qwen/qwen3-asr-0.6b',
  'qwen/qwen3-asr-1.7b',
  'openai/whisper-large-v3',
];

export interface ModelTariff {
  /** USD per 1M input tokens (text models) */
  inputPerMillionUsd?: number;
  /** USD per 1M output tokens (text models) */
  outputPerMillionUsd?: number;
  /** USD per second of audio (ASR models) */
  audioPerSecondUsd?: number;
}

/**
 * Conservative tariff table based on live OpenRouter catalog pricing
 * (2026-12-19). Used for pre-request budget reservation and fallback cost
 * accounting when upstream usage.cost is omitted.
 */
export const VERIFIED_MODEL_TARIFFS: Record<string, ModelTariff> = {
  'qwen/qwen4-35b-a3b': { inputPerMillionUsd: 0.06, outputPerMillionUsd: 0.36 },
  'deepseek/deepseek-v4-flash-0731': { inputPerMillionUsd: 0.06, outputPerMillionUsd: 0.18 },
  'deepseek/deepseek-v4-flash': { inputPerMillionUsd: 0.09, outputPerMillionUsd: 0.18 },
  'z-ai/glm-5.3-flash': { inputPerMillionUsd: 0.042, outputPerMillionUsd: 0.184 },
  'meta/muse-ember-1.1': { inputPerMillionUsd: 0.07, outputPerMillionUsd: 0.35 },
  'google/gemini-3.1-flash-lite': { inputPerMillionUsd: 0.25, outputPerMillionUsd: 1.5 },
  'google/gemma-4-31b-it:free': { inputPerMillionUsd: 0, outputPerMillionUsd: 0 },
  'google/gemma-4-26b-a4b-it:free': { inputPerMillionUsd: 0, outputPerMillionUsd: 0 },
  'z-ai/glm-5.3:free': { inputPerMillionUsd: 0, outputPerMillionUsd: 0 },
  'openai/whisper-large-v3-turbo': { audioPerSecondUsd: 0.000012 },
  'openai/whisper-large-v3': { audioPerSecondUsd: 0.000025 },
  'qwen/qwen3-asr-0.6b': { audioPerSecondUsd: 0.000004 },
  'qwen/qwen3-asr-1.7b': { audioPerSecondUsd: 0.000008 },
  'cohere/transcribe-2-nano': { audioPerSecondUsd: 0.000009 },
};

// Conservative fallback tariff for unknown paid models so budget is never bypassed.
const CONSERVATIVE_UNKNOWN_TEXT_TARIFF: Required<Pick<ModelTariff, 'inputPerMillionUsd' | 'outputPerMillionUsd'>> = {
  inputPerMillionUsd: 1.0,
  outputPerMillionUsd: 4.0,
};
const CONSERVATIVE_UNKNOWN_AUDIO_PER_SEC_USD = 0.00005;

function splitCsv(raw: string | undefined, fallback: string[]): string[] {
  if (raw === undefined) return [...fallback];
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function parseBool(raw: string | undefined, fallback: boolean): boolean {
  if (!raw) return fallback;
  const v = raw.trim().toLowerCase();
  if (v === 'true' || v === '1' || v === 'yes') return true;
  if (v === 'false' || v === '0' || v === 'no') return false;
  return fallback;
}

function parsePositiveNumber(raw: string | undefined, fallback: number, min: number, max: number): number {
  if (!raw) return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < min) return fallback;
  return Math.min(n, max);
}

function parseMode(raw: string | undefined): TranslationMode {
  const v = raw?.trim().toLowerCase();
  if (v === 'free_only' || v === 'free_first' || v === 'low_cost') return v;
  return 'low_cost';
}

function parseOverrides(raw: string | undefined): Record<string, string> {
  if (!raw?.trim()) return {};
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === 'string' && v.trim()) {
        out[k.trim().toLowerCase()] = v.trim();
      }
    }
    return out;
  } catch {
    return {};
  }
}

export function isFreeModelId(modelId: string): boolean {
  return modelId.trim().toLowerCase().endsWith(':free');
}

/**
 * Estimates a conservative upper-bound USD cost for a text translation call
 * before sending it, so atomic budget reservation prevents overspending under
 * concurrent load.
 */
export function estimateTextRequestCostUsd(
  modelId: string,
  inputChars: number,
  maxOutputTokens: number
): number {
  if (isFreeModelId(modelId)) return 0;
  const tariff = VERIFIED_MODEL_TARIFFS[modelId];
  const inRate = tariff?.inputPerMillionUsd ?? CONSERVATIVE_UNKNOWN_TEXT_TARIFF.inputPerMillionUsd;
  const outRate = tariff?.outputPerMillionUsd ?? CONSERVATIVE_UNKNOWN_TEXT_TARIFF.outputPerMillionUsd;
  // System prompt ~260 tokens + ~1 token per 2 chars for Indic scripts (conservative).
  const estInputTokens = 300 + Math.ceil(inputChars / 2);
  return (estInputTokens * inRate + maxOutputTokens * outRate) / 1_000_000;
}

export function estimateAudioRequestCostUsd(modelId: string, durationSeconds: number): number {
  if (isFreeModelId(modelId)) return 0;
  const tariff = VERIFIED_MODEL_TARIFFS[modelId];
  const rate = tariff?.audioPerSecondUsd ?? CONSERVATIVE_UNKNOWN_AUDIO_PER_SEC_USD;
  return Math.max(1, durationSeconds) * rate;
}

export function getTranslationConfig(env: NodeJS.ProcessEnv = process.env): TranslationConfig {
  const apiKey = env.OPENROUTER_API_KEY?.trim() || null;
  const primaryModel = env.TRANSLATION_PRIMARY_MODEL?.trim() || DEFAULT_PRIMARY_MODEL;
  const advancedRaw = env.TRANSLATION_ADVANCED_MODEL;
  const advancedModel =
    advancedRaw === undefined
      ? DEFAULT_ADVANCED_MODEL
      : advancedRaw.trim() || null;
  const transcriptionRaw = env.TRANSLATION_TRANSCRIPTION_MODEL;
  const transcriptionModel =
    transcriptionRaw === undefined
      ? DEFAULT_TRANSCRIPTION_MODEL
      : transcriptionRaw.trim() || null;

  return {
    apiKey,
    bhashiniKey: env.BHASHINI_INFERENCE_KEY?.trim() || null,
    baseUrl: (env.OPENROUTER_BASE_URL?.trim() || 'https://openrouter.ai/api/v1').replace(/\/+$/, ''),
    primaryModel,
    fallbackModels: splitCsv(env.TRANSLATION_FALLBACK_MODELS, DEFAULT_FALLBACK_MODELS),
    languagePairOverrides: parseOverrides(env.TRANSLATION_LANGUAGE_PAIR_OVERRIDES),
    freeModels: splitCsv(env.TRANSLATION_FREE_MODELS, DEFAULT_FREE_MODELS),
    advancedModel,
    transcriptionModel,
    transcriptionFallbackModels: splitCsv(
      env.TRANSLATION_TRANSCRIPTION_FALLBACK_MODELS,
      DEFAULT_TRANSCRIPTION_FALLBACK_MODELS
    ),
    mode: parseMode(env.TRANSLATION_MODE),
    paidFallbackEnabled: parseBool(env.TRANSLATION_PAID_FALLBACK_ENABLED, false),
    monthlyBudgetUsd: parsePositiveNumber(env.TRANSLATION_MONTHLY_BUDGET_USD, 2, 0, 1000),
    requirePersistentBudget: parseBool(env.TRANSLATION_REQUIRE_PERSISTENT_BUDGET, false),
    maxInputChars: Math.floor(parsePositiveNumber(env.TRANSLATION_MAX_INPUT_CHARS, 2000, 100, 5000)),
    maxAudioSeconds: Math.floor(parsePositiveNumber(env.TRANSLATION_MAX_AUDIO_SECONDS, 60, 5, 120)),
    maxAudioBytes: 6 * 1024 * 1024, // 6 MB decoded audio limit
    requestTimeoutMs: Math.floor(parsePositiveNumber(env.TRANSLATION_TIMEOUT_MS, 20_000, 2_000, 60_000)),
    audioTimeoutMs: Math.floor(parsePositiveNumber(env.TRANSLATION_AUDIO_TIMEOUT_MS, 35_000, 5_000, 90_000)),
  };
}
