import { router, type Href } from "expo-router";

export const CLERK_PUBLISHABLE_KEY =
  process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY ?? "";

export const isClerkConfigured = CLERK_PUBLISHABLE_KEY.startsWith("pk_");

export function postAuthDestination(next?: string | string[]): Href {
  const dest = Array.isArray(next) ? next[0] : next;
  if (dest === "onboarding") return "/guide-selector";
  if (dest === "state-selector") return "/state-selector";
  if (dest?.startsWith("/") && !dest.startsWith("//") && !dest.includes("\\")) return dest as Href;
  return "/(tabs)";
}

export function continueAfterAuth(next?: string | string[]) {
  router.replace(postAuthDestination(next));
}

export function clerkErrorMessage(err: unknown): string {
  const failure = err as { code?: string; errors?: { code?: string }[] } | null;
  switch (failure?.errors?.[0]?.code ?? failure?.code) {
    case "form_code_incorrect": return "Check the code in your email and try again.";
    case "form_password_incorrect":
    case "form_identifier_not_found": return "Check your email and password and try again.";
    case "form_identifier_exists": return "Try signing in with this email instead.";
    case "form_password_pwned":
    case "form_password_length_too_short": return "Choose a longer, unique password.";
    case "too_many_requests": return "Please wait a few minutes before trying again.";
    default: return "We couldn’t finish that request. Check your connection and try again.";
  }
}
