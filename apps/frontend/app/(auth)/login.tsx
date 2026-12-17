import { EDITORIAL } from "../../constants/colors";
import React, { useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { TextInput } from "../../components/common/EditorialControls";
import { Link, Redirect, router, useLocalSearchParams } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import * as WebBrowser from "expo-web-browser";
import { useSignIn } from "@clerk/expo";
import { useSSO } from "@clerk/expo/experimental";
import { useHostedAuth } from "@clerk/expo/hosted-auth";

import AuthChrome from "../../components/auth/AuthChrome";
import PressableScale from "../../components/common/PressableScale";
import { useAppAuth } from "../../providers/authContext";
import {
  isClerkConfigured,
  clerkErrorMessage,
  continueAfterAuth,
  postAuthDestination,
} from "../../lib/clerk";
import { runGoogleSso } from "../../lib/googleAuth";

WebBrowser.maybeCompleteAuthSession();

const GOLD = EDITORIAL.marigold;

function CancelWelcome({ next }: { next?: string }) {
  if (next !== "/welcome?finish=1") return null;
  return (
    <PressableScale accessibilityLabel="Cancel sign in" style={{ justifyContent: "center" }}
      onPress={() => router.canGoBack() ? router.back() : router.replace("/welcome")}>
      <Text style={styles.link}>Back to Welcome</Text>
    </PressableScale>
  );
}

export default function LoginScreen() {
  const auth = useAppAuth();
  const { next } = useLocalSearchParams<{ next?: string }>();

  if (!isClerkConfigured) {
    return (
      <AuthChrome
        title="Sign in"
        subtitle="Clerk Authentication is not configured."
      >
        <Text style={styles.hint}>
          To enable Clerk sign-in, add your <Text style={{ color: GOLD }}>EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY</Text> to <Text style={{ color: "#F6F1E7" }}>apps/frontend/.env</Text> and restart Expo.
        </Text>

        <PressableScale
          onPress={() => continueAfterAuth(next)}
          style={{ marginTop: 24 }}
        >
          <LinearGradient
            colors={["#F2C879", GOLD, "#C98F3C"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.primary}
          >
            <Text style={styles.primaryText}>Continue as Guest</Text>
          </LinearGradient>
        </PressableScale>

        <PressableScale
          onPress={() => router.replace("/(tabs)" as any)}
          style={styles.ghostWrap}
        >
          <View style={styles.ghost}>
            <Text style={styles.ghostText}>Explore without signing in</Text>
          </View>
        </PressableScale>
      </AuthChrome>
    );
  }

  if (!auth.enabled) {
    return <AuthChrome title="Sign in" subtitle="Account services could not load."><Text style={{color:'#D7D1C5',lineHeight:22}}>Check your connection and reopen the app to try again. You can still browse the public catalog.</Text><PressableScale onPress={()=>router.replace('/(tabs)' as never)} style={{marginTop:24,padding:16,borderRadius:14,backgroundColor:'#352115'}}><Text style={{color:'#F2C879',fontWeight:'700',textAlign:'center'}}>Explore without signing in</Text></PressableScale></AuthChrome>;
  }
  if (!auth.isLoaded) {
    return (
      <AuthChrome title="Sign in" subtitle="Loading your session…">
        <ActivityIndicator color={GOLD} />
        <CancelWelcome next={next} />
      </AuthChrome>
    );
  }

  if (auth.isSignedIn) {
    return (
      <Redirect
        href={postAuthDestination(next)}
      />
    );
  }

  return <LoginForm next={next} />;
}

function LoginForm({ next }: { next?: string }) {
  const { signIn } = useSignIn();
  const { startSSOFlow } = useSSO();
  const { startHostedAuth } = useHostedAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [needsCode, setNeedsCode] = useState(false);
  const [code, setCode] = useState('');
  const goIn = () => continueAfterAuth(next);
  const verifyCode = async () => {
    if (!signIn || busy) return;
    setBusy(true); setError(null);
    try {
      const result = await signIn.mfa.verifyEmailCode({ code });
      if (result.error) { setError(clerkErrorMessage(result.error)); return; }
      if (signIn.status !== 'complete') { setError('Further verification is required. Please use the available account sign-in options.'); return; }
      const final = await signIn.finalize({ navigate: async () => goIn() });
      if (final.error) setError(clerkErrorMessage(final.error));
    } catch (err) { setError(clerkErrorMessage(err)); }
    finally { setBusy(false); }
  };

  const onPasswordSignIn = async () => {
    if (!signIn) return;
    setError(null);
    setBusy(true);
    try {
      const { error: signInError } = await signIn.password({
        emailAddress: email.trim(),
        password,
      });
      if (signInError) {
        setError(clerkErrorMessage(signInError));
        return;
      }

      if (signIn.status === "complete") {
        const { error: finalizeError } = await signIn.finalize({
          navigate: async () => {
            goIn();
          },
        });
        if (finalizeError) {
          setError(clerkErrorMessage(finalizeError));
          return;
        }
        goIn();
        return;
      }

      if (signIn.status === 'needs_client_trust' || signIn.status === 'needs_second_factor') {
        if (!signIn.supportedSecondFactors?.some(factor => factor.strategy === 'email_code')) { setError('This account requires a verification method unavailable here. Use Google or your account portal.'); return; }
        const sent = await signIn.mfa.sendEmailCode();
        if (sent.error) setError(clerkErrorMessage(sent.error));
        else setNeedsCode(true);
        return;
      }
      setError("Additional verification is required. Try Google instead.");
    } catch (err) {
      setError(clerkErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const onGoogle = async () => {
    setError(null);
    setBusy(true);
    try {
      const result = await runGoogleSso(startSSOFlow, startHostedAuth);
      if (result.ok) {
        goIn();
        return;
      }
      setError(result.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthChrome
      title="Welcome back"
      subtitle="Sign in to save itineraries and pick up trips on this device."
    >
      <CancelWelcome next={next} />
      <TextInput
        style={styles.input}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        accessibilityLabel="Email"
        placeholder="Email"
        placeholderTextColor="rgba(246,241,231,0.4)"
        value={email}
        onChangeText={setEmail}
      />
      <TextInput
        style={styles.input}
        autoCapitalize="none"
        autoComplete="password"
        secureTextEntry
        accessibilityLabel="Password"
        placeholder="Password"
        placeholderTextColor="rgba(246,241,231,0.4)"
        value={password}
        onChangeText={setPassword}
      />

      {needsCode ? <View><Text style={styles.hint}>Verify this device with the email code from Clerk.</Text><TextInput accessibilityLabel="Email verification code" autoComplete="one-time-code" keyboardType="number-pad" value={code} onChangeText={setCode} style={styles.input} /><PressableScale disabled={busy || !code.trim()} onPress={verifyCode}><Text style={styles.primaryText}>Verify and sign in</Text></PressableScale></View> : null}
      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}

      <PressableScale onPress={onPasswordSignIn} disabled={busy}>
        <LinearGradient
          colors={["#F2C879", GOLD, "#C98F3C"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.primary}
        >
          {busy ? (
            <ActivityIndicator color="#3A2708" />
          ) : (
            <Text style={styles.primaryText}>Sign in</Text>
          )}
        </LinearGradient>
      </PressableScale>

      <PressableScale onPress={onGoogle} disabled={busy} style={styles.ghostWrap}>
        <View style={styles.ghost}>
          <Text style={styles.ghostText}>Continue with Google</Text>
        </View>
      </PressableScale>

      <PressableScale
        onPress={() => continueAfterAuth(next)}
        disabled={busy}
        style={styles.ghostWrap}
      >
        <View style={styles.ghost}>
          <Text style={styles.ghostText}>Continue as Guest</Text>
        </View>
      </PressableScale>

      <View style={styles.accountSwitch}>
        <Text style={styles.footer}>New here?</Text>
        <Link
          asChild
          href={
            (next
              ? `/(auth)/register?next=${encodeURIComponent(next)}`
              : "/(auth)/register") as any
          }
        >
          <PressableScale accessibilityRole="link" style={styles.accountLink}><Text style={styles.link}>Create an account</Text></PressableScale>
        </Link>
      </View>
    </AuthChrome>
  );
}

const styles = StyleSheet.create({
  accountSwitch: { flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", justifyContent: "center", gap: 8 },
  accountLink: { justifyContent: "center", paddingHorizontal: 6 },
  input: {
    backgroundColor: "rgba(255,255,255,0.06)",
    borderWidth: 1,
    borderColor: "rgba(246,241,231,0.16)",
    borderRadius: 16,
    color: "#F6F1E7",
    fontSize: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginBottom: 12,
  },
  error: {
    color: "#FCA5A5",
    marginBottom: 12,
    fontSize: 14,
  },
  primary: {
    borderRadius: 30,
    paddingVertical: 16,
    alignItems: "center",
    marginTop: 8,
  },
  primaryText: {
    color: "#3A2708",
    fontSize: 17,
    fontWeight: "800",
  },
  ghostWrap: { marginTop: 12 },
  ghost: {
    borderRadius: 30,
    paddingVertical: 14,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(246,241,231,0.2)",
  },
  ghostText: {
    color: "#F6F1E7",
    fontSize: 16,
    fontWeight: "600",
  },
  footer: {
    marginTop: 28,
    color: "rgba(246,241,231,0.7)",
    textAlign: "center",
    fontSize: 15,
  },
  link: { color: GOLD, fontWeight: "700" },
  hint: { color: "rgba(246,241,231,0.7)", fontSize: 15, lineHeight: 22 },
});
