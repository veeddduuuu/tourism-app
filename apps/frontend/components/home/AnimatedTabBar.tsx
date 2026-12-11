import { router } from "expo-router";
import { UserRound } from "lucide-react-native";
import { StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { EDITORIAL as E } from "../../constants/colors";
import { FONT_FAMILY as F } from "../../constants/typography";
import { Pressable } from "../common/EditorialControls";

const PRIMARY = ["index", "explore", "my-trips"];

export default function AnimatedTabBar({
  state, descriptors, navigation, wide,
}: BottomTabBarProps & { wide: boolean }) {
  const insets = useSafeAreaInsets();
  const routeName = state.routes[state.index]?.name;
  const current = ["food", "festivals", "history"].includes(routeName) ? "explore" : routeName;

  return (
    <View style={wide ? [styles.rail, { paddingTop: Math.max(insets.top, 24) }] : [styles.bottom, { paddingBottom: Math.max(insets.bottom, 6) }]}>
      {wide && <Text style={styles.wordmark}>Aaroh</Text>}
      <View style={[styles.tabs, wide && styles.railTabs]} accessibilityRole="tablist">
        {PRIMARY.map((name) => {
          const route = state.routes.find((item) => item.name === name);
          if (!route) return null;
          const options = descriptors[route.key].options;
          const selected = current === name;
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              aria-selected={selected}
              style={[styles.tab, wide && styles.railTab, selected && styles.active]}
              onPress={() => {
                const event = navigation.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
                if (routeName !== name && !event.defaultPrevented) navigation.navigate(name as never);
              }}
            >
              {options.tabBarIcon?.({ color: selected ? E.ink : E.paper, size: 21, focused: selected })}
              <Text style={[styles.label, selected && styles.activeLabel]}>{options.title}</Text>
            </Pressable>
          );
        })}
      </View>
      <Pressable
        accessibilityLabel="Profile"
        accessibilityState={{ selected: routeName === "profile" }}
        onPress={() => router.navigate("/(tabs)/profile")}
        style={[styles.profile, wide && styles.railProfile, routeName === "profile" && styles.active]}
      >
        <UserRound size={20} color={routeName === "profile" ? E.ink : E.paper} />
        <Text style={[styles.label, routeName === "profile" && styles.activeLabel]}>{wide ? "Profile" : "You"}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bottom: { flexDirection: "row", alignItems: "center", paddingHorizontal: 8, paddingTop: 7, gap: 6, backgroundColor: E.ink, borderTopWidth: 2, borderColor: E.marigold },
  rail: { width: 192, padding: 14, gap: 20, backgroundColor: E.ink, borderRightWidth: 2, borderColor: E.marigold },
  wordmark: { color: E.paper, fontFamily: F.displayBold, fontSize: 32, paddingHorizontal: 10 },
  tabs: { flex: 1, flexDirection: "row", gap: 4 },
  railTabs: { flexDirection: "column", gap: 8 },
  tab: { flex: 1, minHeight: 54, alignItems: "center", justifyContent: "center", gap: 4, paddingHorizontal: 3, paddingVertical: 6, borderRadius: 12 },
  railTab: { flex: 0, flexDirection: "row", justifyContent: "flex-start", gap: 10, paddingHorizontal: 12 },
  active: { backgroundColor: E.marigold },
  label: { color: E.paper, fontFamily: F.sansBold, fontSize: 12, textAlign: "center" },
  activeLabel: { color: E.ink },
  profile: { minHeight: 54, alignItems: "center", justifyContent: "center", gap: 4, paddingHorizontal: 8, paddingVertical: 6, borderRadius: 12 },
  railProfile: { flexDirection: "row", justifyContent: "flex-start", gap: 10, paddingHorizontal: 12, marginBottom: 10 },
});
