import React, { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { ClerkProvider, useAuth, useClerk, useUser } from "@clerk/expo";
import { tokenCache } from "@clerk/expo/token-cache";

import { appStore } from "../stores/appStore";

import { CLERK_PUBLISHABLE_KEY } from "../lib/clerk";
import { setAuthTokenGetter } from "../services/http";
import {
  AuthContext,
  type AppAuth,
  type AppUser,
} from "./authContext";

function ClerkBridge({ children }: { children: React.ReactNode }) {
  const { isLoaded, isSignedIn, userId, getToken } = useAuth();
  const { user } = useUser();
  const { signOut } = useClerk();

  const previousUser = useRef(userId);
  useEffect(() => {
    if (previousUser.current && previousUser.current !== userId) {
      appStore.setSavedPlan(null);
      appStore.setActivePlan(null);
      appStore.setPlannerDraft(null);
      appStore.setTripPrefs(null);
    }
    previousUser.current = userId;
  }, [userId]);
  // Bind before children's passive query effects run on a cold start.
  useLayoutEffect(() => {
    setAuthTokenGetter(async () => {
      if (!isSignedIn) return null;
      const token = await getToken();
      if (!token) throw new Error('Session token unavailable. Sign in again.');
      return token;
    });
    return () => setAuthTokenGetter(null);
  }, [getToken, isSignedIn]);

  const value = useMemo<AppAuth>(() => {
    const appUser: AppUser | null = user
      ? {
          id: user.id,
          firstName: user.firstName,
          lastName: user.lastName,
          email: user.primaryEmailAddress?.emailAddress ?? null,
          imageUrl: user.imageUrl ?? null,
        }
      : null;

    return {
      enabled: true,
      isLoaded,
      isSignedIn: Boolean(isSignedIn),
      userId: userId ?? null,
      user: appUser,
      signOut: async () => {
        appStore.setSavedPlan(null);
        appStore.setActivePlan(null);
        await signOut();
      },
    };
  }, [isLoaded, isSignedIn, userId, user, signOut]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/** Isolated so `@clerk/expo` never shares a module with root-layout hooks. */
export function ClerkTree({ children }: { children: React.ReactNode }) {
  return (
    <ClerkProvider
      publishableKey={CLERK_PUBLISHABLE_KEY}
      tokenCache={tokenCache}
      // Aaroh uses its own auth forms; avoid fetching unused hosted UI chunks
      // that can reject while a loaded phrasebook is used offline.
      prefetchUI={false}
    >
      <ClerkBridge>{children}</ClerkBridge>
    </ClerkProvider>
  );
}
