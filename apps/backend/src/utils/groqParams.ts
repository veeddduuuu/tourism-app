/** Groq's id for the default chat model (the bare `gpt-oss-20b` is not a valid id). */
export const DEFAULT_GROQ_MODEL = 'openai/gpt-oss-20b';

/**
 * Extra request fields for reasoning models. gpt-oss reasons before it answers and
 * those tokens count against max_tokens, so at the default effort a JSON reply often
 * runs out of room (Groq returns json_validate_failed). groq-sdk 0.9 has no type for
 * `reasoning_effort`, so callers spread this into the request body.
 */
export function reasoningParams(model: string): object {
  return model.includes('gpt-oss') ? { reasoning_effort: 'low' } : {};
}
