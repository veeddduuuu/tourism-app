/**
 * Shared server-side OpenRouter client for chat completions and audio
 * transcriptions. Keeps API keys strictly server-side, bounds timeouts,
 * supports disabling reasoning where appropriate, and maps upstream failures
 * to sanitized error codes without leaking raw provider payloads.
 */

import { getTranslationConfig, isFreeModelId } from './translationConfig';

export type OpenRouterErrorCode =
  | 'not_configured'
  | 'auth_failed'
  | 'credits_exhausted'
  | 'rate_limited'
  | 'model_unavailable'
  | 'timeout'
  | 'upstream_error';

export class OpenRouterError extends Error {
  constructor(
    message: string,
    readonly code: OpenRouterErrorCode = 'upstream_error',
    readonly status?: number,
    readonly retryAfterSeconds?: number
  ) {
    super(message);
    this.name = 'OpenRouterError';
  }
}

export interface OpenRouterUsage {
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
  costUsd?: number;
}

type ChatContentPart =
  | { type: 'text'; text: string }
  | { type: 'image_url'; image_url: { url: string } };

export interface ChatCompletionParams {
  model: string;
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string | ChatContentPart[] }>;
  temperature?: number;
  maxTokens?: number;
  responseFormat?: Record<string, unknown>;
  requireParameters?: boolean;
  disableReasoning?: boolean;
  strictFreeOnly?: boolean;
  timeoutMs?: number;
  signal?: AbortSignal;
}

export interface ChatCompletionResult {
  content: string;
  model: string;
  usage: OpenRouterUsage;
}

export interface AudioTranscriptionParams {
  model: string;
  audioBase64: string;
  format: string;
  language?: string;
  strictFreeOnly?: boolean;
  timeoutMs?: number;
  signal?: AbortSignal;
}

export interface AudioTranscriptionResult {
  text: string;
  language?: string;
  model: string;
  usage: OpenRouterUsage;
}

export function isOpenRouterConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(env.OPENROUTER_API_KEY?.trim());
}

function buildHeaders(apiKey: string): Record<string, string> {
  return {
    Authorization: `Bearer ${apiKey}`,
    'Content-Type': 'application/json',
    'HTTP-Referer': process.env.OPENROUTER_REFERER || 'https://tourism-app-1xve.onrender.com',
    'X-Title': process.env.OPENROUTER_APP_TITLE || 'Aaroh Tourism App',
  };
}

function mapHttpError(status: number, model: string, retryAfter: string | null): OpenRouterError {
  if (status === 401 || status === 403) {
    return new OpenRouterError(`OpenRouter authentication failed (${status})`, 'auth_failed', status);
  }
  if (status === 402) {
    return new OpenRouterError('OpenRouter credits exhausted', 'credits_exhausted', status);
  }
  if (status === 404) {
    return new OpenRouterError(`OpenRouter model unavailable: ${model}`, 'model_unavailable', status);
  }
  if (status === 408 || status === 504) {
    return new OpenRouterError(`OpenRouter request timed out (${status})`, 'timeout', status);
  }
  if (status === 429) {
    const seconds = retryAfter?.trim() ? Number(retryAfter) : NaN;
    const retryDate = retryAfter && !Number.isFinite(seconds) ? Date.parse(retryAfter) : NaN;
    const delay = Number.isFinite(retryDate) ? Math.max(0, (retryDate - Date.now()) / 1000)
      : Number.isFinite(seconds) && seconds >= 0 ? seconds : undefined;
    return new OpenRouterError('OpenRouter rate limit exceeded', 'rate_limited', status, delay);
  }
  if (status === 502 || status === 503) {
    return new OpenRouterError(`OpenRouter model temporarily unavailable (${status})`, 'model_unavailable', status);
  }
  return new OpenRouterError(`OpenRouter returned HTTP ${status}`, 'upstream_error', status);
}

function combineSignal(timeoutMs: number, callerSignal?: AbortSignal): AbortSignal {
  const timeoutSignal = AbortSignal.timeout(timeoutMs);
  if (!callerSignal) return timeoutSignal;
  if (typeof AbortSignal.any === 'function') {
    return AbortSignal.any([timeoutSignal, callerSignal]);
  }
  return timeoutSignal;
}

async function readProviderJson(res: Response, signal: AbortSignal, label: string) {
  try {
    return await res.json();
  } catch {
    if (signal.aborted) {
      throw new OpenRouterError(`OpenRouter ${label} request timed out`, 'timeout');
    }
    throw new OpenRouterError(`OpenRouter ${label} returned invalid JSON`, 'upstream_error');
  }
}

function parseUsage(raw: unknown): OpenRouterUsage {
  if (!raw || typeof raw !== 'object') return {};
  const u = raw as Record<string, unknown>;
  const cost =
    typeof u.cost === 'number' && Number.isFinite(u.cost)
      ? u.cost
      : typeof u.total_cost === 'number' && Number.isFinite(u.total_cost)
        ? u.total_cost
        : undefined;
  return {
    promptTokens: typeof u.prompt_tokens === 'number' ? u.prompt_tokens : undefined,
    completionTokens: typeof u.completion_tokens === 'number' ? u.completion_tokens : undefined,
    totalTokens: typeof u.total_tokens === 'number' ? u.total_tokens : undefined,
    costUsd: cost,
  };
}

export async function openRouterChatCompletion(
  params: ChatCompletionParams,
  fetchImpl: typeof fetch = fetch
): Promise<ChatCompletionResult> {
  const cfg = getTranslationConfig();
  if (!cfg.apiKey) {
    throw new OpenRouterError('OpenRouter API key is not configured', 'not_configured');
  }
  if (params.strictFreeOnly && !isFreeModelId(params.model)) {
    throw new OpenRouterError('Free-only mode rejected a paid model route', 'model_unavailable');
  }

  const body: Record<string, unknown> = {
    model: params.model,
    messages: params.messages,
    temperature: params.temperature ?? 0.1,
    max_tokens: params.maxTokens ?? 1024,
  };

  if (params.responseFormat) {
    body.response_format = params.responseFormat;
  }
  if (params.disableReasoning !== false) {
    body.reasoning = { effort: 'none', exclude: true };
  }
  if (params.strictFreeOnly || params.requireParameters) {
    body.provider = {
      ...(params.strictFreeOnly && { allow_fallbacks: false }),
      ...(params.requireParameters && { require_parameters: true }),
    };
  }

  const signal = combineSignal(params.timeoutMs ?? cfg.requestTimeoutMs, params.signal);
  let res: Response;
  try {
    res = await fetchImpl(`${cfg.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: buildHeaders(cfg.apiKey),
      body: JSON.stringify(body),
      signal,
    });
  } catch (err) {
    if (signal.aborted || (err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError'))) {
      throw new OpenRouterError('OpenRouter chat request timed out', 'timeout');
    }
    throw new OpenRouterError('OpenRouter chat network request failed', 'upstream_error');
  }

  if (!res.ok) {
    throw mapHttpError(res.status, params.model, res.headers.get('retry-after'));
  }

  const json = await readProviderJson(res, signal, 'chat');

  const choice = json?.choices?.[0];
  if (choice?.finish_reason === 'length' || choice?.finish_reason === 'error') {
    throw new OpenRouterError(
      'OpenRouter returned an incomplete completion',
      'upstream_error'
    );
  }
  const content = choice?.message?.content;
  if (typeof content !== 'string' || !content.trim()) {
    throw new OpenRouterError('OpenRouter returned empty completion content', 'upstream_error');
  }

  return {
    content: content.trim(),
    model: typeof json?.model === 'string' && json.model.trim() ? json.model.trim() : params.model,
    usage: parseUsage(json?.usage),
  };
}

/**
 * Calls OpenRouter's dedicated audio transcription endpoint
 * (`POST /api/v1/audio/transcriptions`) using base64-encoded audio.
 */
export async function openRouterTranscribeAudio(
  params: AudioTranscriptionParams,
  fetchImpl: typeof fetch = fetch
): Promise<AudioTranscriptionResult> {
  const cfg = getTranslationConfig();
  if (!cfg.apiKey) {
    throw new OpenRouterError('OpenRouter API key is not configured', 'not_configured');
  }
  if (params.strictFreeOnly && !isFreeModelId(params.model)) {
    throw new OpenRouterError('Free-only mode rejected a paid transcription model', 'model_unavailable');
  }

  const body: Record<string, unknown> = {
    model: params.model,
    input_audio: {
      data: params.audioBase64,
      format: params.format,
    },
  };
  if (params.language && params.language !== 'auto') {
    body.language = params.language;
  }
  if (params.strictFreeOnly) {
    body.provider = { allow_fallbacks: false };
  }

  const signal = combineSignal(params.timeoutMs ?? cfg.audioTimeoutMs, params.signal);
  let res: Response;
  try {
    res = await fetchImpl(`${cfg.baseUrl}/audio/transcriptions`, {
      method: 'POST',
      headers: buildHeaders(cfg.apiKey),
      body: JSON.stringify(body),
      signal,
    });
  } catch (err) {
    if (signal.aborted || (err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError'))) {
      throw new OpenRouterError('OpenRouter transcription request timed out', 'timeout');
    }
    throw new OpenRouterError('OpenRouter transcription network request failed', 'upstream_error');
  }

  if (!res.ok) {
    throw mapHttpError(res.status, params.model, res.headers.get('retry-after'));
  }

  const json = await readProviderJson(res, signal, 'transcription');

  const text = typeof json?.text === 'string' ? json.text.trim() : '';
  if (!text) {
    throw new OpenRouterError('OpenRouter transcription returned empty text', 'upstream_error');
  }

  return {
    text,
    language: typeof json?.language === 'string' && json.language.trim() ? json.language.trim() : undefined,
    model: typeof json?.model === 'string' && json.model.trim() ? json.model.trim() : params.model,
    usage: parseUsage(json?.usage),
  };
}
