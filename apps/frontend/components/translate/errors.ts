import copy from "../language/errors.json";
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

type Message = keyof typeof copy.en;
const english = (key: Message) => copy.en[key];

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
export function describeApiError(
  err: unknown,
  translate: (key: Message) => string = english,
): FriendlyError | null {
  if (!(err instanceof ApiError)) {
    return {
      message: translate("translationErrorUnexpected"),
      retryable: true,
      needsSignIn: false,
      requestId: null,
    };
  }
  if (err.isAbort) return null;

  if (err.isTimeout) {
    return friendly(err, translate("translationErrorClientTimeout"), {
      retryable: true,
    });
  }
  if (err.isNetworkError) {
    return friendly(
      err,
      translate("translationErrorOffline"),
      { retryable: true }
    );
  }

  switch (err.code) {
    case "unsupported_language":
      return friendly(err, translate("translationErrorUnsupportedPair"));
    case "provider_not_configured":
      return friendly(err, translate("translationErrorProviderUnavailable"));
    case "budget_exhausted":
      return friendly(err, translate("translationErrorBudgetExhausted"));
    case "budget_unavailable":
      return friendly(err, translate("translationErrorBudgetUnavailable"), {
        retryable: true,
      });
    case "model_unavailable":
      return friendly(err, translate("translationErrorModelUnavailable"), {
        retryable: true,
      });
    case "transcription_unavailable":
      return friendly(err, translate("translationErrorSpeechUnavailable"));
    case "audio_invalid":
      return friendly(err, translate("translationErrorInvalidRecording"));
    case "audio_too_large":
    case "audio_too_long":
      return friendly(err, translate("translationErrorRecordingTooLong"));
    case "input_too_long":
      return friendly(err, translate("translationErrorInputTooLong"));
    case "invalid_output":
      return friendly(err, translate("translationErrorInvalidOutput"), {
        retryable: true,
      });
    case "timeout":
      return friendly(err, translate("translationErrorProviderTimeout"), {
        retryable: true,
      });
    case "rate_limited":
      return friendly(
        err,
        translate("translationErrorRateLimited"),
        { retryable: true }
      );
    case "auth_required":
    case "invalid_token":
      return friendly(err, translate("translationErrorSessionExpired"), {
        needsSignIn: true,
      });
  }

  if (err.status === 401) {
    return friendly(err, translate("translationErrorSessionExpired"), {
      needsSignIn: true,
    });
  }
  if (err.status === 429) {
    return friendly(
      err,
      translate("translationErrorRateLimited"),
      { retryable: true }
    );
  }
  if (err.status === 413) {
    return friendly(err, translate("translationErrorPayloadTooLarge"));
  }
  if (err.isClientError) {
    return friendly(err, translate("translationErrorInvalidRequest"));
  }
  return friendly(err, translate("translationErrorUpstream"), {
    retryable: true,
  });
}
