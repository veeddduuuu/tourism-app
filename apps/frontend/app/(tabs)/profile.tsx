import React, { useRef, useState } from "react";
import {
  Image,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";

import { UserRound } from "lucide-react-native";

import PressableScale from "../../components/common/PressableScale";
import { useAppAuth } from "../../providers/authContext";
import { isClerkConfigured } from "../../lib/clerk";

function displayName(first: string | null, last: string | null, email: string | null) {
  const name = [first, last].filter(Boolean).join(" ").trim();
  if (name) return name;
  if (email) return email.split("@")[0];
  return "Explorer";
}

export default function ProfileScreen() {
  const { isLoaded, isSignedIn, user, signOut } = useAppAuth();
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState('');
  const signOutBusy = useRef(false);
  const finishSignOut = async () => {
    if (signOutBusy.current) return;
    signOutBusy.current = true; setSigningOut(true); setSignOutError('');
    try { await signOut(); }
    catch { setSignOutError('Could not finish signing out. Check your connection and try again.'); }
    finally { signOutBusy.current = false; setSigningOut(false); }
  };

  const name = displayName(
    user?.firstName ?? null,
    user?.lastName ?? null,
    user?.email ?? null
  );

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        {user?.imageUrl ? (
          <Image
            source={{ uri: user.imageUrl }}
            style={styles.avatar}
            accessibilityLabel="Profile photo"
          />
        ) : (
          <View style={[styles.avatar, styles.avatarEmpty]}>
            <UserRound color="#E8B45C" size={56} />
          </View>
        )}

        <Text style={styles.name}>{isSignedIn ? name : "Guest explorer"}</Text>
        <Text style={styles.email}>
          {isSignedIn
            ? user?.email ?? "Signed in"
            : isClerkConfigured
              ? "Sign in to save trip plans"
              : "Clerk keys are not configured"}
        </Text>

        <View style={styles.card}>
          <PressableScale onPress={() => router.push("/wishlist" as never)} style={styles.itemPress} accessibilityRole="button"><Text style={styles.item}>♡ Saved on this device</Text></PressableScale>
          <PressableScale onPress={() => router.push("/diagnostics" as never)} style={styles.itemPress} accessibilityRole="button"><Text style={styles.item}>🩺 Diagnostics & privacy</Text></PressableScale>
          <PressableScale onPress={() => router.push("/showcase" as never)} style={styles.itemPress} accessibilityRole="button"><Text style={styles.item}>✦ Feature Showcase & roadmap</Text></PressableScale>
          {!isLoaded || signingOut ? <Text accessibilityLiveRegion="polite" style={styles.item}>{signingOut ? 'Finishing sign out…' : 'Restoring your account…'}</Text> : isSignedIn ? (
            <>
              <PressableScale
                onPress={() => router.push("/trips" as any)}
                style={styles.itemPress}
                accessibilityRole="button"
                accessibilityLabel="My trips"
              >
                <Text style={styles.item}>🧳 My trips</Text>
              </PressableScale>
              <PressableScale
                onPress={() => router.push("/passport" as any)}
                style={styles.itemPress}
                accessibilityRole="button"
                accessibilityLabel="Cultural Passport"
              >
                <Text style={styles.item}>🪪 Cultural Passport</Text>
              </PressableScale>
              <PressableScale
                onPress={() => router.push("/reminders" as any)}
                style={styles.itemPress}
                accessibilityRole="button"
                accessibilityLabel="Festival reminders"
              >
                <Text style={styles.item}>🔔 Festival reminders</Text>
              </PressableScale>
              <PressableScale
                onPress={() => router.push("/guide-selector" as any)}
                style={styles.itemPress}
              >
                <Text style={styles.item}>🪷 Meet Aarohi (Guide)</Text>
              </PressableScale>
              <PressableScale
                onPress={() => void finishSignOut()}
                style={styles.itemPress}
              >
                <Text style={[styles.item, styles.last, styles.signOut]}>
                  Sign out
                </Text>
              </PressableScale>
            </>
          ) : (
            <>
              <PressableScale
                onPress={() => router.push("/guide-selector" as any)}
                style={styles.itemPress}
              >
                <Text style={styles.item}>🪷 Meet Aarohi (Guide)</Text>
              </PressableScale>
              <PressableScale
                onPress={() => router.push("/(auth)/login" as any)}
                style={styles.itemPress}
              >
                <Text style={styles.item}>Sign in</Text>
              </PressableScale>
              <PressableScale
                onPress={() => router.push("/(auth)/register" as any)}
                style={styles.itemPress}
              >
                <Text style={[styles.item, styles.last]}>Create account</Text>
              </PressableScale>
            </>
          )}
        </View>

        {signOutError ? <Text accessibilityRole="alert" style={[styles.meta,{color:'#FCA5A5'}]}>{signOutError}</Text> : null}
        {!isLoaded ? (
          <Text style={styles.meta}>Restoring session…</Text>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#09090B",
  },
  scroll: {
    alignItems: "center",
    paddingTop: 40,
    paddingBottom: 120,
  },
  avatar: {
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 3,
    borderColor: "#E8B45C",
  },
  avatarEmpty: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#18181B",
  },
  name: {
    fontSize: 30,
    fontWeight: "800",
    marginTop: 20,
    color: "#F8FAFC",
  },
  email: {
    color: "#A1A1AA",
    marginBottom: 30,
    marginTop: 6,
  },
  card: {
    width: "90%",
    backgroundColor: "#18181B",
    borderRadius: 22,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: "#27272A",
  },
  itemPress: {
    width: "100%",
  },
  item: {
    fontSize: 18,
    paddingVertical: 18,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderColor: "#27272A",
    color: "#F8FAFC",
  },
  last: {
    borderBottomWidth: 0,
  },
  signOut: {
    color: "#FCA5A5",
  },
  meta: {
    marginTop: 16,
    color: "#71717A",
  },
});
