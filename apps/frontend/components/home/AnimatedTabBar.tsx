import { TourTabPrompt } from "../tour/Guidance";
import { useTour } from "../tour/TourProvider";
import { StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { GUIDE as G } from "../../constants/colors";
import { owningTab, primaryTabs } from "../../constants/navigation";
import { FONT_FAMILY, typeStyles } from "../../constants/typography";
import { Pressable } from "../common/EditorialControls";

export default function AnimatedTabBar({
  state, descriptors, navigation, wide,
}: BottomTabBarProps & { wide: boolean }) {
  const { step } = useTour();
  const insets = useSafeAreaInsets();
  const routeName = state.routes[state.index].name;
  const current = owningTab(routeName);
  return (
    <View style={wide ? [styles.rail, { paddingTop: Math.max(insets.top, 24) }] :
      [styles.bottom, { paddingBottom: Math.max(insets.bottom, 6) }]}>
      <TourTabPrompt route={routeName} />
      {wide && <Text style={styles.wordmark}>Aaroh</Text>}
      <View style={[styles.tabs, wide && styles.railTabs]} accessibilityRole="tablist">
        {primaryTabs.map(name => {
          const route = state.routes.find(item => item.name === name);
          if (!route) return null;
          const options = descriptors[route.key].options;
          const selected = current === name;
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityLabel={options.title}
              accessibilityState={{ selected }}
              aria-selected={selected}
              style={[styles.tab, wide && styles.railTab, selected && styles.active, step?.tab === name && routeName !== name && styles.target]}
              onLongPress={() => navigation.emit({ type: "tabLongPress", target: route.key })}
              onPress={() => {
                const event = navigation.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
                if (routeName === name || event.defaultPrevented) return;
                if (state.history.at(-2)?.key === route.key) navigation.goBack();
                else navigation.navigate(name);
              }}
            >
              {selected && <View style={wide ? styles.sideMark : styles.mark} />}
              {options.tabBarIcon?.({ color: selected ? G.action : G.secondary, size: 22, focused: selected })}
              <Text style={[styles.label, wide && typeStyles.action, selected && styles.activeLabel]}>
                {options.title}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bottom: { paddingHorizontal: 4, paddingTop: 6, backgroundColor: G.surface, borderTopWidth: 1, borderColor: G.line },
  rail: { width: 184, padding: 14, gap: 24, backgroundColor: G.surface, borderRightWidth: 1, borderColor: G.line },
  wordmark: { ...typeStyles.headline, color: G.text, paddingHorizontal: 12 },
  tabs: { flexDirection: "row", flexWrap: "wrap" },
  railTabs: { flexDirection: "column", flexWrap: "nowrap", gap: 8 },
  tab: { flexGrow: 1, flexBasis: "auto", paddingHorizontal: 4, minHeight: 58, alignItems: "center", justifyContent: "center", gap: 4, paddingVertical: 8, borderRadius: 12 },
  railTab: { flexGrow: 0, flexDirection: "row", justifyContent: "flex-start", gap: 12, paddingHorizontal: 16 },
  target: { backgroundColor: G.accent, borderColor: G.action, borderWidth: 2 },
  active: { backgroundColor: G.subtle },
  mark: { position: "absolute", top: 0, width: 24, height: 3, borderRadius: 4, backgroundColor: G.action },
  sideMark: { position: "absolute", left: 0, height: 24, width: 3, borderRadius: 4, backgroundColor: G.action },
  label: { color: G.secondary, fontFamily: FONT_FAMILY.sansBold, fontSize: 13, textAlign: "center", flexShrink: 1 },
  activeLabel: { color: G.action },
});
