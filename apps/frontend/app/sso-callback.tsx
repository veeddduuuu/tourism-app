import { useAppLanguage } from "../providers/AppLanguageProvider";
import { EDITORIAL } from "../constants/colors";
import { useEffect, useState } from "react";
import { ActivityIndicator, Image, Text, ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { FONT_FAMILY } from "../constants/typography";
import { router } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { Action } from "../components/common/JourneyScreen";

WebBrowser.maybeCompleteAuthSession();

/** Clerk / Expo AuthSession returns here after Google OAuth. */
export default function SsoCallbackScreen() {
  const { t } = useAppLanguage();
  const [offerRecovery, setOfferRecovery] = useState(false);
  useEffect(() => {
    WebBrowser.maybeCompleteAuthSession();
    const timeout = setTimeout(() => setOfferRecovery(true), 3000);
    return () => clearTimeout(timeout);
  }, []);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: EDITORIAL.deep }}>
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          alignItems: "center",
          justifyContent: "center",
          gap: 16,
          padding: 20,
        }}
      >
        <Image
          source={require("../assets/images/aaroh-mark-small.png")}
          style={{ width: 92, height: 92, borderRadius: 18 }}
        />
        <Text
          accessibilityRole="header"
          style={{ color: EDITORIAL.paper, fontFamily: FONT_FAMILY.displayBold, fontSize: 25 }}
        >
          {offerRecovery ? t("screenReturnToSignIn") : t("screenFinishingSignIn")}
        </Text>
        <Text
          accessibilityLiveRegion="polite"
          style={{ color: EDITORIAL.paper, fontFamily: FONT_FAMILY.sans, textAlign: "center" }}
        >
          {offerRecovery
            ? t("screenIfYourGoogleSignInWindowClosed")
            : t("screenConnectingYourGoogleAccountToAaroh")}
        </Text>
        {offerRecovery ? (
          <>
            <Action
              title={t("screenBackToSignIn")}
              variant="primary"
              onPress={() => router.replace("/(auth)/login")}
            />
            <Action title={t("screenContinueAsGuest")} onPress={() => router.replace("/(tabs)")} />
          </>
        ) : (
          <ActivityIndicator color={EDITORIAL.marigold} accessibilityLabel={t("screenFinishingSignIn")} />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
