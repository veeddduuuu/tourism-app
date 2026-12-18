import { GUIDE } from "../constants/colors";
import { StatusBar } from "expo-status-bar";
import React, { useEffect, useState } from "react";
import { ActivityIndicator, Text, View } from 'react-native';

import { isClerkConfigured } from "../lib/clerk";
import { AuthContext, disabledAuth } from "./authContext";

export type { AppAuth, AppUser } from "./authContext";
export { useAppAuth } from "./authContext";

type Tree = React.ComponentType<{ children: React.ReactNode }>;

/**
 * Root auth wrapper. Must not import `@clerk/expo` — that package can bind this
 * file to a second React copy on web, which makes useState/useContext throw
 * "Cannot read properties of null".
 */
export function AppAuthProvider({ children }: { children: React.ReactNode }) {
  const [ClerkTree, setClerkTree] = useState<Tree | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    if (!isClerkConfigured) return;

    let cancelled = false;
    const timeout = setTimeout(() => {
      cancelled = true;
      setLoadFailed(true);
    }, 12000);
    import("./ClerkTree")
      .then((mod) => {
        clearTimeout(timeout);
        if (!cancelled) setClerkTree(() => mod.ClerkTree);
      })
      .catch((err) => {
        clearTimeout(timeout);
        if (!cancelled) setLoadFailed(true);
        console.warn("[auth] failed to load Clerk", err);
      });

    return () => {
      cancelled = true;
      clearTimeout(timeout);
    };
  }, [attempt]);

  // Mount navigation once. Rendering it before the optional auth module loads
  // reparents and remounts every screen, clearing typed fields and queries.
  if (isClerkConfigured && !ClerkTree && !loadFailed) {
    return (
      <View style={{ flex: 1, backgroundColor: GUIDE.canvas, alignItems: "center", justifyContent: "center", gap: 16 }}>
        <StatusBar style="dark" />
        <ActivityIndicator color={GUIDE.action} />
        <Text style={{ color: GUIDE.text, fontSize: 18 }}>Opening Aaroh…</Text>
      </View>
    );
  }
  if (!ClerkTree) {
    return (
      <AuthContext.Provider value={loadFailed ? {
        ...disabledAuth,
        retry: () => { setLoadFailed(false); setAttempt(n => n + 1); }
      } : disabledAuth}>{children}</AuthContext.Provider>
    );
  }

  return <ClerkTree>{children}</ClerkTree>;
}
