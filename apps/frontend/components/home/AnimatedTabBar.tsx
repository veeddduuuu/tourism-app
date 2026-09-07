import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import Animated, {
  useAnimatedStyle,
  withSpring,
  withTiming,
} from "react-native-reanimated";

import COLORS from "../../constants/colors";
import { FONT_FAMILY, FONT_SIZE } from "../../constants/typography";

const SPRING = { damping: 18, stiffness: 220 };
const BAR_HEIGHT = 58;

/**
 * Compact bottom tabs. Height is fixed so the bar cannot stretch, and
 * Pressable stays un-animated so RN Web does not receive responder props.
 */
export default function AnimatedTabBar({
  state,
  descriptors,
  navigation,
}: BottomTabBarProps) {
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.wrapper,
        { paddingBottom: Math.max(insets.bottom, 8) },
      ]}
    >
      <View style={styles.bar}>
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const focused = state.index === index;

          const label =
            options.tabBarLabel !== undefined
              ? (options.tabBarLabel as string)
              : (options.title ?? route.name);

          const onPress = () => {
            const event = navigation.emit({
              type: "tabPress",
              target: route.key,
              canPreventDefault: true,
            });

            if (!focused && !event.defaultPrevented) {
              navigation.navigate(route.name as never);
            }
          };

          return (
            <TabItem
              key={route.key}
              focused={focused}
              label={label}
              onPress={onPress}
            >
              {options.tabBarIcon?.({
                color: focused ? COLORS.primary : "#8E8E93",
                size: 20,
                focused,
              })}
            </TabItem>
          );
        })}
      </View>
    </View>
  );
}

function TabItem({
  focused,
  label,
  onPress,
  children,
}: {
  focused: boolean;
  label: string;
  onPress: () => void;
  children: React.ReactNode;
}) {
  const pillStyle = useAnimatedStyle(() => ({
    opacity: withTiming(focused ? 1 : 0, { duration: 180 }),
    transform: [{ scale: withSpring(focused ? 1 : 0.6, SPRING) }],
  }));

  const iconStyle = useAnimatedStyle(() => ({
    transform: [{ scale: withSpring(focused ? 1.08 : 1, SPRING) }],
  }));

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: focused }}
      onPress={onPress}
      style={styles.tab}
    >
      <Animated.View style={[styles.pill, pillStyle]} />
      <Animated.View style={iconStyle}>{children}</Animated.View>
      <Text style={[styles.label, focused && styles.labelActive]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    flexGrow: 0,
    flexShrink: 0,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(255,255,255,0.08)",
    backgroundColor: "rgba(18,18,21,0.96)",
  },

  bar: {
    flexDirection: "row",
    alignItems: "center",
    height: BAR_HEIGHT,
    paddingHorizontal: 4,
  },

  tab: {
    flex: 1,
    height: BAR_HEIGHT,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },

  pill: {
    position: "absolute",
    top: 6,
    width: 40,
    height: 26,
    borderRadius: 13,
    backgroundColor: "rgba(255,107,53,0.16)",
    borderWidth: 1,
    borderColor: "rgba(255,107,53,0.4)",
  },

  label: {
    color: "#8E8E93",
    fontFamily: FONT_FAMILY.sansSemiBold,
    fontSize: FONT_SIZE.tiny,
    letterSpacing: 0.2,
  },

  labelActive: {
    color: COLORS.primary,
  },
});
