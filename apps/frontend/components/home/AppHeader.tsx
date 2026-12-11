import { Bell, UserRound } from "lucide-react-native";
import React from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import PressableScale from "../common/PressableScale";
import { router } from "expo-router";
import THEME from "../../constants/theme";
import { useAppAuth } from "../../providers/authContext";

export default function AppHeader() {
  const { isSignedIn, user } = useAppAuth();
  const hour = new Date().getHours();

  let greeting = "Good Evening";

  if (hour < 12) greeting = "Good Morning";
  else if (hour < 18) greeting = "Good Afternoon";

  const name = isSignedIn
    ? user?.firstName || user?.email?.split("@")[0] || "Explorer"
    : "Explore Incredible India";

  return (
    <View style={styles.container}>
      <View style={{flex:1,paddingRight:12}}>
        <Text style={styles.greeting}>{greeting} 👋</Text>

        <Text style={styles.name} numberOfLines={2}>{name}</Text>
      </View>

      <View style={styles.right}>
        <PressableScale
          style={styles.iconButton}
          accessibilityLabel="Open festival reminders"
          onPress={() => router.push("/reminders")}
        >
          <Bell color="white" size={22} />

        </PressableScale>

        <PressableScale
          onPress={() => router.navigate("/(tabs)/profile")}
          accessibilityRole="button"
          accessibilityLabel="Open profile menu"
        >
          <View style={styles.avatarRing}>
            {user?.imageUrl ? <Image source={{uri:user.imageUrl}} style={styles.avatar} /> : <UserRound color="#E8B45C" size={28} />}
          </View>
        </PressableScale>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginTop: 20,
    marginHorizontal: 20,

    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  greeting: {
    color: THEME.colors.subtitle,
    fontSize: 14,
  },

  name: {
    color: THEME.colors.white,
    fontWeight: "700",
    fontSize: 26,
    marginTop: 5,
  },

  right: {
    flexDirection: "row",
    alignItems: "center",
  },

  iconButton: {
    marginRight: 14,
    width: 44,
    height: 44,
    borderRadius: 21,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.08)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
  },

  badge: {
    position: "absolute",
    top: 10,
    right: 11,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: THEME.colors.primary,
    borderWidth: 1.5,
    borderColor: "#09090B",
  },

  avatarRing: {
    padding: 2,
    width:48,
    height:48,
    alignItems:"center",
    justifyContent:"center",
    borderRadius: 24,
    borderWidth: 2,
    borderColor: THEME.colors.primary,
  },

  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
  },
});
