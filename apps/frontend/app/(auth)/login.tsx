import { useAppLanguage } from "../../providers/AppLanguageProvider";
import AccountUnavailable from "../../components/auth/AccountUnavailable";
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
  const { t } = useAppLanguage();
  if (next !== "/welcome?finish=1") return null;
  return (
    <PressableScale accessibilityLabel={t("screenCancelSignIn")} style={{ justifyContent: "center" }}
      onPress={() => router.canGoBack() ? router.back() : router.replace("/welcome")}>
      <Text style={styles.link}>{t("screenBackToWelcome")}</Text>
    </PressableScale>
  );
}

export default function LoginScreen() {
  const auth = useAppAuth();
  const { next } = useLocalSearchParams<{ next?: string }>();

  if (!isClerkConfigured || !auth.enabled || !auth.isLoaded) return <AccountUnavailable next={next} />;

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
  const { t } = useAppLanguage();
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
      if (signIn.status !== 'complete') { setError(t("screenVerificationRequired")); return; }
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
        if (!signIn.supportedSecondFactors?.some(factor => factor.strategy === 'email_code')) { setError(t("screenVerificationUnavailable")); return; }
        const sent = await signIn.mfa.sendEmailCode();
        if (sent.error) setError(clerkErrorMessage(sent.error));
        else setNeedsCode(true);
        return;
      }
      setError(t("screenTryGoogleVerification"));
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
      title={t("screenWelcomeBack")}
      subtitle={t("screenSignInToSaveItinerariesAndPick")}
    >
      <CancelWelcome next={next} />
      <TextInput
        style={styles.input}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        accessibilityLabel={t("screenEmail")}
        placeholder={t("screenEmail")}
        placeholderTextColor="rgba(246,241,231,0.4)"
        value={email}
        onChangeText={setEmail}
      />
      <TextInput
        style={styles.input}
        autoCapitalize="none"
        autoComplete="password"
        secureTextEntry
        accessibilityLabel={t("screenPassword")}
        placeholder={t("screenPassword")}
        placeholderTextColor="rgba(246,241,231,0.4)"
        value={password}
        onChangeText={setPassword}
      />

      {needsCode ? <View><Text style={styles.hint}>{t("screenVerifyThisDeviceWithTheCodeSent")}</Text><TextInput accessibilityLabel={t("screenEmailVerificationCode")} autoComplete="one-time-code" keyboardType="number-pad" value={code} onChangeText={setCode} style={styles.input} /><PressableScale disabled={busy || !code.trim()} onPress={verifyCode}><Text style={styles.link}>{t("screenVerifyAndSignIn")}</Text></PressableScale></View> : null}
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
            <Text style={styles.primaryText}>{t("signIn")}</Text>
          )}
        </LinearGradient>
      </PressableScale>

      <PressableScale onPress={onGoogle} disabled={busy} style={styles.ghostWrap}>
        <View style={styles.ghost}>
          <Text style={styles.ghostText}>{t("screenContinueWithGoogle")}</Text>
        </View>
      </PressableScale>

      <PressableScale
        onPress={() => continueAfterAuth(next)}
        disabled={busy}
        style={styles.ghostWrap}
      >
        <View style={styles.ghost}>
          <Text style={styles.ghostText}>{t("screenContinueAsGuest")}</Text>
        </View>
      </PressableScale>

      <View style={styles.accountSwitch}>
        <Text style={styles.footer}>{t("screenNewHere")}</Text>
        <Link
          asChild
          href={
            (next
              ? `/(auth)/register?next=${encodeURIComponent(next)}`
              : "/(auth)/register") as any
          }
        >
          <PressableScale accessibilityRole="link" style={styles.accountLink}><Text style={styles.link}>{t("screenCreateAnAccount")}</Text></PressableScale>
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
