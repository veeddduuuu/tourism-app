import { ApiError } from "./http";

const messages = {
  offline: "Can’t connect. Check your internet connection.",
  timeout: "This took too long. Please try again.",
  denied: "You don’t have access to this information.",
  signIn: "Sign in to continue.",
  invalid: "Check what you entered and try again.",
  unavailable: "This is temporarily unavailable. Try again later.",
  unexpected: "We couldn’t load this. Please try again.",
} as const;

export type Failure = keyof typeof messages;

function classify(error: unknown): Failure {
  if (!(error instanceof ApiError)) return "unexpected";
  const { status, code } = error;
  if (error.isTimeout || status === 408 || status === 504) return "timeout";
  if (code === "unexpected_response" || error.isAbort) return "unexpected";
  if (error.isNetworkError) return "offline";
  if (status === 401 || code === "auth_required") return "signIn";
  if (status === 403) return "denied";
  if (status === 400 || status === 422) return "invalid";
  if (status === 429 || status >= 500) return "unavailable";
  return "unexpected";
}

export function userMessage(error: unknown) {
  const kind = classify(error);
  return { kind, text: messages[kind] };
}
