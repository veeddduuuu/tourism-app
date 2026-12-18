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
 * Maps any failure from the API layer to copy we wrote ourselves. Provider
 * text (`err.message`, `err.detail`) is never shown — Bhashini errors can
 * carry raw upstream payloads. Returns null for cancellations, which are not
 * errors from the user's point of view.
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
    return friendly(err, "The server took too long to answer. Please try again.", {
      retryable: true,
    });
  }
  if (err.isNetworkError) {
    return friendly(
      err,
      "Couldn't connect. Check your connection and try again.",
      { retryable: true }
    );
  }

  switch (err.code) {
    case "unsupported_language":
      return friendly(err, "This language pair isn't supported yet.");
    case "provider_not_configured":
      return friendly(err, "Online translation is unavailable. Try the offline Hindi phrases.");
    case "rate_limited":
      return friendly(
        err,
        "Too many requests in a short time. Please wait a few minutes, then try again."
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
      "Too many requests in a short time. Please wait a few minutes, then try again."
    );
  }
  if (err.status === 413) {
    return friendly(err, "That recording is too long. Try a shorter phrase.");
  }
  if (err.isClientError) {
    return friendly(err, "That request couldn't be completed. Please check it and try again.");
  }
  // 5xx, including `upstream_error` when Bhashini itself fails.
  return friendly(err, "The server is having trouble right now. Please try again.", {
    retryable: true,
  });
}
