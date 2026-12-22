import { useAppLanguage } from "../../providers/AppLanguageProvider";
import { View } from "react-native";
import { router } from "expo-router";
import { Action } from "../common/JourneyScreen";
import { continueAfterAuth } from "../../lib/clerk";
import { useAppAuth } from "../../providers/authContext";
import AuthChrome from "./AuthChrome";

export default function AccountUnavailable({ next }: { next?: string }) {
  const { t } = useAppLanguage();
  const { retry, enabled, isLoaded } = useAppAuth();
  const loading = enabled && !isLoaded;
  return (
    <AuthChrome
      title={loading ? t("screenCheckingAccount") : t("screenSignInLater")}
      subtitle={
        loading
          ? t("screenGuestWhileWaiting")
          : t("screenNoAccountAccess")
      }
    >
      <View style={{ gap: 12 }}>
        {retry && <Action title={t("tryAgain")} onPress={retry} />}
        <Action title={t("continueGuest")} variant="primary" onPress={() => continueAfterAuth(next)} />
        <Action
          title={t("screenCancelSignIn")}
          onPress={() =>
            router.canGoBack()
              ? router.back()
              : router.replace(next === "/welcome?finish=1" ? "/welcome" : "/profile")
          }
        />
      </View>
    </AuthChrome>
  );
}
