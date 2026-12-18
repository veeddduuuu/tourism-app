import { View } from "react-native";
import { router } from "expo-router";
import { Action } from "../common/JourneyScreen";
import { continueAfterAuth } from "../../lib/clerk";
import { useAppAuth } from "../../providers/authContext";
import AuthChrome from "./AuthChrome";

export default function AccountUnavailable({ next }: { next?: string }) {
  const { retry, enabled, isLoaded } = useAppAuth();
  const loading = enabled && !isLoaded;
  return (
    <AuthChrome
      title={loading ? "Checking your account" : "Sign in later"}
      subtitle={
        loading
          ? "You can continue as a guest while you wait."
          : "Sign-in is unavailable right now. You can explore and plan a trip as a guest."
      }
    >
      <View style={{ gap: 12 }}>
        {retry && <Action title="Try again" onPress={retry} />}
        <Action title="Continue as Guest" variant="primary" onPress={() => continueAfterAuth(next)} />
        <Action
          title="Cancel sign in"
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
