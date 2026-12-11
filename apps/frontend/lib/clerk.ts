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
  if (err && typeof err === "object") {
    const withErrors = err as {
      errors?: { longMessage?: string; message?: string; code?: string }[];
      longMessage?: string;
      message?: string;
      code?: string;
    };
    if (typeof withErrors.longMessage === "string" && withErrors.longMessage) {
      return withErrors.longMessage;
    }
    const first = withErrors.errors?.[0];
    if (first?.longMessage) return first.longMessage;
    if (first?.message) return first.message;
    if (typeof withErrors.message === "string" && withErrors.message) {
      return withErrors.message;
    }
  }
  if (err instanceof Error && err.message) return err.message;
  return "Something went wrong. Please try again.";
}
