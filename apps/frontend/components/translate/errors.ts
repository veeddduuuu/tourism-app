import { ApiError } from "../../services/endpoints";

/** User-facing description of a failed request. */
export interface FriendlyError {
  message: string;
  /** Offer a Retry button — only for failures a retry can plausibly fix. */
  retryable: boolean;
  /** The session is missing or expired; offer sign-in instead of retry. */
  needsSignIn: boolean;
  /** Server request id, shown so a user can quote it when reporting a problem. */
  requestId: string | null;
}

const GENERIC_MESSAGE = "Something went wrong. Please try again.";

function friendly(
  err: ApiError,
  message: string,
  opts: { retryable?: boolean; needsSignIn?: boolean } = {}
): FriendlyError {
  return {
    message,
    retryable: opts.retryable ?? false,
    needsSignIn: opts.needsSignIn ?? false,
    requestId: err.requestId,
  };
}

/**
 * Maps any failure from the API layer to sanitized user-facing copy.
 * Raw upstream provider payloads are never shown. Returns null for user
 * cancellations.
 */
export function describeApiError(err: unknown): FriendlyError | null {
  if (!(err instanceof ApiError)) {
    return {
      message: GENERIC_MESSAGE,
      retryable: true,
      needsSignIn: false,
      requestId: null,
    };
  }
  if (err.isAbort) return null;

  if (err.isTimeout) {
    return friendly(err, "The translation took too long. Please try again.", {
      retryable: true,
    });
  }
  if (err.isNetworkError) {
    return friendly(
      err,
      "Couldn't connect. Check your connection and try again, or use offline phrases.",
      { retryable: true }
    );
  }

  switch (err.code) {
    case "unsupported_language":
      return friendly(err, "This language pair isn't supported yet.");
    case "provider_not_configured":
      return friendly(err, "Online translation is unavailable right now. You can still use offline Hindi phrases.");
    case "budget_exhausted":
      return friendly(err, "Online translation has reached its monthly usage limit. Offline phrases remain available.");
    case "budget_unavailable":
      return friendly(err, "Online translation is temporarily unavailable. You can still use offline phrases.", {
        retryable: true,
      });
    case "model_unavailable":
      return friendly(err, "That translation option is temporarily unavailable. Please try again shortly.", {
        retryable: true,
      });
    case "transcription_unavailable":
      return friendly(err, "Voice transcription is unavailable right now. You can type your phrase instead.");
    case "audio_invalid":
      return friendly(err, "We couldn't read that recording. Please try speaking again or type your phrase.");
    case "audio_too_large":
    case "audio_too_long":
      return friendly(err, "That recording is too long. Try a shorter phrase.");
    case "input_too_long":
      return friendly(err, "That text is too long to translate at once. Try shortening it.");
    case "invalid_output":
      return friendly(err, "We received an unreadable translation. Please try again.", {
        retryable: true,
      });
    case "timeout":
      return friendly(err, "The translation timed out. Please try again.", {
        retryable: true,
      });
    case "rate_limited":
      return friendly(
        err,
        "Too many requests in a short time. Please wait a moment, then try again.",
        { retryable: true }
      );
    case "auth_required":
    case "invalid_token":
      return friendly(err, "Your session has ended. Please sign in again.", {
        needsSignIn: true,
      });
  }

  if (err.status === 401) {
    return friendly(err, "Your session has ended. Please sign in again.", {
      needsSignIn: true,
    });
  }
  if (err.status === 429) {
    return friendly(
      err,
      "Too many requests in a short time. Please wait a moment, then try again.",
      { retryable: true }
    );
  }
  if (err.status === 413) {
    return friendly(err, "That input or recording is too large. Try a shorter phrase.");
  }
  if (err.isClientError) {
    return friendly(err, "That request couldn't be completed. Please check it and try again.");
  }
  return friendly(err, "The translation service is having trouble right now. Please try again.", {
    retryable: true,
  });
}
