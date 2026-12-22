import { useAppLanguage } from "../../providers/AppLanguageProvider";
import { Bell, UserRound } from "lucide-react-native";
import { Image, StyleSheet, View } from "react-native";
import { router } from "expo-router";
import PressableScale from "../common/PressableScale";
import Text from "../common/ReadableText";
import { GUIDE as G } from "../../constants/colors";
import { typeStyles } from "../../constants/typography";
import { useAppAuth } from "../../providers/authContext";

export default function AppHeader() {
  const { t } = useAppLanguage();
  const { user, isSignedIn } = useAppAuth();
  return (
    <View style={styles.header}>
      <Image source={require("../../assets/images/aaroh-mark-small.png")} style={styles.mark} />
      <Text accessibilityRole="header" style={styles.brand}>Aaroh</Text>
      {isSignedIn && <PressableScale style={styles.icon} accessibilityLabel={t("screenOpenFestivalReminders")}
        onPress={() => router.push("/reminders")}>
        <Bell color={G.action} size={22} />
      </PressableScale>}
      <PressableScale style={styles.icon} accessibilityLabel={t("screenOpenProfile")}
        onPress={() => router.navigate("/(tabs)/profile")}>
        {user?.imageUrl ? <Image source={{ uri: user.imageUrl }} style={styles.avatar} /> :
          <UserRound color={G.action} size={22} />}
      </PressableScale>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { minHeight: 56, flexDirection: "row", alignItems: "center", gap: 12 },
  mark: { width: 40, height: 40, borderRadius: 10 },
  brand: { ...typeStyles.headline, flex: 1, color: G.text },
  icon: { borderRadius: 24, justifyContent: "center", alignItems: "center", backgroundColor: G.subtle },
  avatar: { width: 44, height: 44, borderRadius: 22 },
});
