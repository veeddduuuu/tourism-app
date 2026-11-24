import * as AuthSession from "expo-auth-session";
import * as WebBrowser from "expo-web-browser";
import { Platform } from "react-native";

import { clerkErrorMessage } from "./clerk";

export function clerkRedirectUrl() {
  return AuthSession.makeRedirectUri({
    scheme: "frontend",
    path: "sso-callback",
  });
}

export function ssoFailureMessage(
  authSessionResult: WebBrowser.WebBrowserAuthSessionResult | null | undefined,
  createdSessionId: string | null | undefined
): string | null {
  if (createdSessionId) return null;

  const type =
    authSessionResult && "type" in authSessionResult
      ? authSessionResult.type
      : null;

  if (type === "cancel" || type === "dismiss") {
    return "Google sign-in was cancelled or the popup was closed. Please try again.";
  }

  if (type === "success") {
    return "Google returned, but Clerk did not create a session. Please verify Google OAuth is enabled in your Clerk Dashboard.";
  }

  return "Google sign-in did not complete. Please check that Google OAuth is enabled in Clerk Dashboard under SSO connections.";
}

export async function runGoogleSso(
  startSSOFlow: (params: {
    strategy: "oauth_google";
    redirectUrl?: string;
  }) => Promise<{
    createdSessionId: string | null;
    authSessionResult?: WebBrowser.WebBrowserAuthSessionResult | null;
  }>,
  startHostedAuth?: (params: {
    mode: "sign-in" | "sign-up";
  }) => Promise<{ createdSessionId: string | null }>
): Promise<{ ok: true } | { ok: false; message: string }> {
  try {
    if (Platform.OS !== "web") {
      await WebBrowser.warmUpAsync().catch(() => {});
    }

    const redirectUrl = clerkRedirectUrl();
    const result = await startSSOFlow({
      strategy: "oauth_google",
      redirectUrl,
    });

    if (result.createdSessionId) {
      return { ok: true };
    }

    // On native mobile (iOS / Android), fall back to Clerk's hosted Account Portal if needed.
    // Note: startHostedAuth is not supported on web (it requires a custom non-HTTP scheme).
    if (
      Platform.OS !== "web" &&
      startHostedAuth &&
      (!result.authSessionResult ||
        result.authSessionResult.type === "cancel" ||
        result.authSessionResult.type === "dismiss")
    ) {
      try {
        const hosted = await startHostedAuth({ mode: "sign-in" });
        if (hosted.createdSessionId) return { ok: true };
      } catch {
        // Fall through to failure message
      }
    }

    return {
      ok: false,
      message:
        ssoFailureMessage(
          result.authSessionResult ?? null,
          result.createdSessionId
        ) ?? "Google sign-in did not complete.",
    };
  } catch (err) {
    return { ok: false, message: clerkErrorMessage(err) };
  } finally {
    if (Platform.OS !== "web") {
      await WebBrowser.coolDownAsync().catch(() => {});
    }
  }
}
