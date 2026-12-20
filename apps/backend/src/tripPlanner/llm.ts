import { setTimeout as sleep } from 'node:timers/promises';
import { isOpenRouterConfigured, openRouterChatCompletion, OpenRouterError } from '../services/openrouter';
import type { ZodType, ZodTypeDef } from 'zod';
import { ZodError } from 'zod';

import { getAiModel } from '../services/aiModels';

const JSON_BLOCK = /```(?:json)?\s*([\s\S]*?)\s*```/i;

export class OpenRouterRateLimited extends Error {
  readonly retryAfterS: number | null;

  constructor(message: string, retryAfterS: number | null = null) {
    super(message);
    this.name = 'OpenRouterRateLimited';
    this.retryAfterS = retryAfterS;
  }
}

export class TripPlannerConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TripPlannerConfigError';
  }
}

function extractJson(text: string): unknown {
  let raw = text.trim();
  const match = JSON_BLOCK.exec(raw);
  if (match) raw = match[1].trim();
  return JSON.parse(raw);
}

export class TripPlannerLlm {
  readonly model: string;
  constructor(
    private readonly purpose: 'planner' | 'routine' = 'planner',
    private readonly signal?: AbortSignal,
  ) {
    if (!isOpenRouterConfigured()) {
      throw new TripPlannerConfigError(
        'OPENROUTER_API_KEY is missing. Add it to .env to enable trip planning.'
      );
    }
    this.model = getAiModel(purpose);
  }

  async completeJson<T>(opts: {
    system: string;
    user: string;
    schema: ZodType<T, ZodTypeDef, unknown>;
    temperature?: number;
    retries?: number;
  }): Promise<T> {
    const { system, user, schema, temperature = 0.3, retries = 1 } = opts;
    const messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [
      {
        role: 'system',
        content:
          `${system}\n\n` +
          'Respond with ONLY valid JSON matching the required shape. ' +
          'Use double quotes for all keys/strings. Arrays must be JSON arrays. ' +
          'No markdown, no commentary. Keep strings concise.',
      },
      { role: 'user', content: user },
    ];

    // The caller waits for the entire routine request, including schema retries.
    const signal = this.purpose === 'routine' ? AbortSignal.timeout(30_000) : this.signal;
    let lastErr: unknown;
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        return await this.createValidated(
          messages,
          schema,
          attempt === 0 ? temperature : 0.1,
          signal,
        );
      } catch (err) {
        if (err instanceof OpenRouterRateLimited) throw err;
        if (
          attempt < retries && !signal?.aborted && err instanceof OpenRouterError &&
          ((err.code === 'upstream_error' && (err.status === undefined || err.status >= 500)) ||
            (err.code === 'model_unavailable' && (err.status === 502 || err.status === 503)))
        ) {
          lastErr = err;
          continue;
        }
        if (
          err instanceof ZodError ||
          err instanceof SyntaxError ||
          (err instanceof Error && /json|parse|validation/i.test(err.message))
        ) {
          lastErr = err;
          messages.push({
            role: 'user',
            content:
              'Your previous reply was invalid JSON or failed schema validation. ' +
              `Error: ${err instanceof Error ? err.message : String(err)}. ` +
              'Reply again with ONLY valid JSON.',
          });
          continue;
        }
        throw err;
      }
    }
    throw lastErr instanceof Error ? lastErr : new Error(String(lastErr));
  }

  private async createValidated<T>(
    messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>,
    schema: ZodType<T, ZodTypeDef, unknown>,
    temperature: number,
    signal?: AbortSignal,
  ): Promise<T> {
    for (let rateTry = 0; rateTry < 3; rateTry++) {
      try {
        const completion = await openRouterChatCompletion({
          model: this.model,
          signal,
          messages,
          temperature,
          responseFormat: { type: 'json_object' },
          requireParameters: true,
          disableReasoning: this.purpose === 'routine',
          maxTokens: this.purpose === 'planner' ? 8192 : 2048,
          timeoutMs: this.purpose === 'planner' ? 60_000 : 30_000,
        });
        const data = extractJson(completion.content);
        return schema.parse(data);
      } catch (err) {
        if (err instanceof OpenRouterError && err.code === 'rate_limited') {
          const wait = err.retryAfterSeconds ?? 5;
          if (wait > 10 || rateTry === 2) {
            throw new OpenRouterRateLimited(
              `OpenRouter rate limit on \`${this.model}\`. ${err instanceof Error ? err.message : err}`,
              wait
            );
          }
          try {
            await sleep((wait + 0.5) * 1000, undefined, { signal });
          } catch (err) {
            if (signal?.aborted) {
              throw new OpenRouterError('OpenRouter request timed out during retry', 'timeout');
            }
            throw err;
          }
          continue;
        }
        throw err;
      }
    }
    throw new OpenRouterRateLimited(`OpenRouter rate limit on \`${this.model}\`.`);
  }
}

export function getTripPlannerLlm(purpose: 'planner' | 'routine' = 'planner', signal?: AbortSignal): TripPlannerLlm {
  return new TripPlannerLlm(purpose, signal);
}
