import type {
  AskBharatAnswer,
  AskBharatRequest,
  AskBharatSuggestionsResponse,
} from '@aaroh/shared';
import { apiGet, apiPost } from '../http';

export function askBharat(
  input: AskBharatRequest,
  signal?: AbortSignal
): Promise<AskBharatAnswer> {
  return apiPost<AskBharatAnswer>('/ask-bharat', input, {
    signal,
    timeoutMs: 15_000,
  });
}

export function getAskBharatSuggestions(
  city?: string,
  signal?: AbortSignal
): Promise<AskBharatSuggestionsResponse> {
  return apiGet<AskBharatSuggestionsResponse>(
    '/ask-bharat/suggestions',
    city ? { city } : undefined,
    { signal, timeoutMs: 10_000 }
  );
}
