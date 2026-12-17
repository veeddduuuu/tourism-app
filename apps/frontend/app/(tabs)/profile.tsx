import Text from "@/components/common/ReadableText";
import { editorialStyles } from "../../constants/editorialStyles";
import { EDITORIAL } from "../../constants/colors";
import React, { useRef, useState } from "react";
import {
  Image,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";

import { UserRound } from "lucide-react-native";

import PressableScale from "../../components/common/PressableScale";
import { SHOWCASE } from "../../constants/showcase";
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
        <View style={styles.identity}>
        {user?.imageUrl ? (
          <Image
            source={{ uri: user.imageUrl }}
            style={styles.avatar}
            accessibilityLabel="Profile photo"
          />
        ) : (
          <View style={[styles.avatar, styles.avatarEmpty]}>
            <UserRound color={EDITORIAL.marigold} size={56} />
          </View>
        )}

        <Text style={styles.name} accessibilityRole="header">{isSignedIn ? name : "Guest explorer"}</Text>
        <Text style={styles.email}>
          {isSignedIn
            ? user?.email ?? "Signed in"
            : isClerkConfigured
              ? "Sign in to save trip plans"
              : "Clerk keys are not configured"}
        </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle} accessibilityRole="header">Saved and travel tools</Text>
          <PressableScale onPress={() => router.push("/wishlist" as never)} style={styles.itemPress} accessibilityRole="button"><Text style={styles.item}>♡ Saved on this device</Text></PressableScale>
          <PressableScale onPress={() => router.push("/(tabs)/translate")} style={styles.itemPress} accessibilityRole="button"><Text style={styles.item}>Translate</Text></PressableScale>
        </View>
        <View style={styles.card}>
          <Text style={styles.sectionTitle} accessibilityRole="header">Account</Text>
          {!isLoaded || signingOut ? <Text accessibilityLiveRegion="polite" style={styles.item}>{signingOut ? 'Finishing sign out…' : 'Restoring your account…'}</Text> : isSignedIn ? (
            <>
              <PressableScale
                onPress={() => router.navigate("/(tabs)/my-trips" as never)}
                style={styles.itemPress}
                accessibilityRole="button"
                accessibilityLabel="My trips"
              >
                <Text style={styles.item}>🧳 My trips</Text>
              </PressableScale>
              <PressableScale
                style={styles.itemPress} accessibilityRole="button"
                onPress={() => router.push("/feature/suvidha")}>
                <Text style={styles.item}>Suvidha · Larger text and motion</Text>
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

        <View style={[styles.card, styles.features]}>
          <Text style={styles.sectionTitle} accessibilityRole="header">Help & about</Text>
          <PressableScale onPress={() => router.push("/diagnostics")} style={styles.itemPress}><Text style={styles.item}>Diagnostics & privacy</Text></PressableScale>
          <PressableScale onPress={() => router.push("/credits")} style={styles.itemPress}><Text style={styles.item}>Photo credits</Text></PressableScale>
          {SHOWCASE.map((feature, index) => (
            <PressableScale
              key={feature.id}
              style={[styles.item, index === SHOWCASE.length - 1 && styles.last]}
              accessibilityRole="button"
              accessibilityLabel={`${feature.title}, ${feature.status}`}
              onPress={() => router.push({ pathname: "/feature/[id]", params: { id: feature.id } })}
            >
              <Text style={styles.featureTitle}>{feature.title}</Text>
              <Text style={styles.featureStatus}>{feature.status}</Text>
            </PressableScale>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: EDITORIAL.deep,
  },
  scroll: {
    alignItems: "center",
    paddingTop: 18,
    paddingBottom: 120,
    gap: 14,
  },
  identity: {
    width: "90%", maxWidth: 760, padding: 24, borderRadius: 22, alignItems: "center",
    backgroundColor: EDITORIAL.ink, borderBottomWidth: 4, borderBottomColor: EDITORIAL.coral,
  },
  avatar: {
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 3,
    borderColor: EDITORIAL.marigold,
  },
  avatarEmpty: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: EDITORIAL.panel,
  },
  name: {
    fontSize: 30,
    marginTop: 20,
    color: "#F8FAFC",
    ...editorialStyles.title,
  },
  email: {
    color: EDITORIAL.muted,
    textAlign: "center",
    marginTop: 6,
  },
  card: {
    width: "90%",
    maxWidth: 760,
    paddingHorizontal: 8,
    ...editorialStyles.raisedCard,
  },
  itemPress: {
    width: "100%",
  },
  features: {
    marginTop: 20,
  },
  sectionTitle: {
    paddingHorizontal: 12,
    paddingTop: 18,
    color: EDITORIAL.marigold,
    fontSize: 18,
    ...editorialStyles.title,
  },
  featureTitle: {
    color: "#F8FAFC",
    fontSize: 16,
    fontWeight: "600",
  },
  featureStatus: {
    color: EDITORIAL.muted,
    fontSize: 13,
    marginTop: 4,
  },
  item: {
    fontSize: 18,
    paddingVertical: 18,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderColor: EDITORIAL.border,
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
