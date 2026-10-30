import React, { useState } from "react";
import { ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { router, type Href } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  BedDouble,
  CalendarDays,
  Clapperboard,
  Landmark,
  Map as MapIcon,
  ScrollText,
  Search,
  Stamp,
  UtensilsCrossed,
  type LucideIcon,
} from "lucide-react-native";

import PressableScale from "../../components/common/PressableScale";
import COLORS from "../../constants/colors";
import { FONT_FAMILY, FONT_SIZE } from "../../constants/typography";
import SPACING, { TOUCH_TARGET } from "../../constants/spacing";

interface Module {
  title: string;
  blurb: string;
  href: Href;
  Icon: LucideIcon;
  tint: string;
}

// Discovery modules from the spec's screen list, all reachable from one tab.
const MODULES: Module[] = [
  {
    title: "History timeline",
    blurb: "Ancient, medieval and modern India",
    href: "/history",
    Icon: ScrollText,
    tint: COLORS.gold,
  },
  {
    title: "Food & recipes",
    blurb: "Regional dishes, veg and non-veg",
    href: "/food",
    Icon: UtensilsCrossed,
    tint: COLORS.green,
  },
  {
    title: "Festivals",
    blurb: "Month by month, with reminders",
    href: "/festivals",
    Icon: CalendarDays,
    tint: COLORS.primary,
  },
  {
    title: "Places map",
    blurb: "Monuments, temples and nature",
    href: "/map",
    Icon: MapIcon,
    tint: COLORS.teal,
  },
  {
    title: "Place videos",
    blurb: "Curated films of India's places",
    href: "/videos",
    Icon: Clapperboard,
    tint: COLORS.purple,
  },
  {
    title: "Hotels & restaurants",
    blurb: "Stays and food near you",
    href: "/listings",
    Icon: BedDouble,
    tint: COLORS.blue,
  },
  {
    title: "Cultural Passport",
    blurb: "Check in at places, earn badges",
    href: "/passport",
    Icon: Stamp,
    tint: COLORS.gold,
  },
  {
    title: "State stories",
    blurb: "Narrated from our catalog",
    href: "/story",
    Icon: Landmark,
    tint: COLORS.primary,
  },
];

export default function ExploreScreen() {
  const [query, setQuery] = useState("");

  const submit = () => {
    const q = query.trim();
    if (!q) return;
    router.push({ pathname: "/map", params: { q } });
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Text style={styles.heading} accessibilityRole="header">
          Explore
        </Text>
        <Text style={styles.subheading}>
          Discover India&apos;s places, food, festivals and history.
        </Text>

        <View style={styles.search}>
          <Search color={COLORS.subtitle} size={18} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={submit}
            placeholder="Search places on the map"
            placeholderTextColor={COLORS.subtitle}
            returnKeyType="search"
            style={styles.input}
            accessibilityLabel="Search places on the map"
          />
        </View>

        <View style={styles.grid}>
          {/* PressableScale wraps its Pressable in an Animated.View, so the
              percentage width lives on a plain cell around it. */}
          {MODULES.map((m) => (
            <View key={m.title} style={styles.cell}>
              <PressableScale
                style={styles.tile}
                onPress={() => router.push(m.href)}
                accessibilityRole="button"
                accessibilityLabel={m.title}
                accessibilityHint={m.blurb}
              >
                <View style={[styles.iconWrap, { backgroundColor: `${m.tint}22` }]}>
                  <m.Icon color={m.tint} size={22} />
                </View>
                <Text style={styles.tileTitle}>{m.title}</Text>
                <Text style={styles.tileBlurb}>{m.blurb}</Text>
              </PressableScale>
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scroll: {
    paddingHorizontal: SPACING.lg - 4,
    paddingBottom: 120,
  },
  heading: {
    color: COLORS.text,
    fontFamily: FONT_FAMILY.display,
    fontSize: 34,
    marginTop: SPACING.sm,
  },
  subheading: {
    marginTop: SPACING.sm,
    color: COLORS.subtitle,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.body,
  },
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.sm,
    marginTop: SPACING.lg,
    paddingHorizontal: SPACING.md,
    minHeight: TOUCH_TARGET + 4,
    borderRadius: 16,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderSoft,
  },
  input: {
    flex: 1,
    paddingVertical: SPACING.sm,
    color: COLORS.text,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.body,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: SPACING.md - 4,
    marginTop: SPACING.lg,
  },
  cell: {
    width: "48.5%",
  },
  tile: {
    minHeight: 132,
    padding: SPACING.md,
    borderRadius: 18,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.borderSoft,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: SPACING.md - 4,
  },
  tileTitle: {
    color: COLORS.text,
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: FONT_SIZE.body,
  },
  tileBlurb: {
    marginTop: SPACING.xs,
    color: COLORS.subtitle,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.small,
    lineHeight: 17,
  },
});
