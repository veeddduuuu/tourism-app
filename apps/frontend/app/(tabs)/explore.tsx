import Text from "@/components/common/ReadableText";
import { editorialStyles } from "../../constants/editorialStyles";
import { useSuvidha } from "../../stores/suvidhaStore";
import React, { useState } from "react";
import { ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import { TextInput } from "../../components/common/EditorialControls";
import { router, type Href } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  BedDouble,
  CalendarDays,
  Clapperboard,
  Landmark,
  MessageCircle,
  Map as MapIcon,
  ScrollText,
  Search,
  UtensilsCrossed,
  type LucideIcon,
} from "lucide-react-native";

import PressableScale from "../../components/common/PressableScale";
import ExploreEditorial from "../../components/home/ExploreEditorial";
import COLORS, { EDITORIAL } from "../../constants/colors";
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
  { title: "Translate", blurb: "Type or speak a travel phrase", href: "/(tabs)/translate", Icon: MessageCircle, tint: COLORS.teal },
  { title: "States & regions", blurb: "Discover India, one region at a time", href: "/states" as Href, Icon: Landmark, tint: COLORS.green },
  { title: "Ask Bharat", blurb: "Rajasthan traditions · English pilot", href: "/ask-bharat", Icon: MessageCircle, tint: COLORS.blue },
  {
    title: "A Journey Through Time",
    blurb: "History timeline and Taj Mahal photos",
    href: "/history",
    Icon: ScrollText,
    tint: COLORS.gold,
  },
  { title: "Traditional attire", blurb: "Explore garments, colours and patterns", href: "/feature/try-on", Icon: Landmark, tint: COLORS.purple },
  {
    title: "Food & recipes",
    blurb: "Regional dishes, veg and non-veg",
    href: "/food",
    Icon: UtensilsCrossed,
    tint: COLORS.green,
  },
  {
    title: "Festivals & calendar",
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
    blurb: "Watch curated videos about places in India",
    href: "/videos",
    Icon: Clapperboard,
    tint: COLORS.purple,
  },
  {
    title: "Nearby stays & food",
    blurb: "Stays and food near you",
    href: "/listings",
    Icon: BedDouble,
    tint: COLORS.blue,
  },
  {
    title: "State stories",
    blurb: "Narrated from our catalog",
    href: "/story",
    Icon: Landmark,
    tint: COLORS.primary,
  },
];

const DESTINATION_LINKS: Href[] = ["/(tabs)/translate", "/states", "/ask-bharat", "/map", "/listings"];
const GROUPS = [
  { title: "Find your destination", links: MODULES.filter((module) => DESTINATION_LINKS.includes(module.href)), color: EDITORIAL.teal },
  { title: "Food, festivals and culture", links: MODULES.filter((module) => !DESTINATION_LINKS.includes(module.href)), color: EDITORIAL.coral },
];

export default function ExploreScreen() {
  const { width, fontScale } = useWindowDimensions();
  const { largeText } = useSuvidha();
  const available = width / Math.max(1, fontScale) / (largeText ? 1.22 : 1);
  const compact = available < 420;
  const cellWidth = compact ? "100%" : available >= 1000 ? "24%" : available >= 720 ? "32%" : "48.5%";
  const [query, setQuery] = useState("");

  const submit = () => {
    const q = query.trim();
    if (q.length < 2) return;
    router.push({ pathname: "/search", params: { q } } as never);
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Text style={styles.heading} accessibilityRole="header">
          Discover India
        </Text>
        <Text style={styles.subheading}>
          Search the catalogue or browse by interest.
        </Text>

        <View style={styles.search}>
          <Search color={EDITORIAL.border} size={18} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            onSubmitEditing={submit}
            placeholder={compact ? "Search India" : "Search places, food and festivals"}
            placeholderTextColor={EDITORIAL.border}
            returnKeyType="search"
            style={styles.input}
            accessibilityHint="Enter at least two characters" accessibilityLabel="Search places, food and festivals"
          />
          <PressableScale onPress={submit} disabled={query.trim().length < 2} accessibilityLabel="Search" style={styles.searchButton}>
            <Text style={styles.searchLabel}>Search</Text>
          </PressableScale>
        </View>


        {GROUPS.map((group) => <View key={group.title}>
          <Text accessibilityRole="header" style={styles.groupTitle}>{group.title}</Text>
          <View style={styles.grid}>
          {group.links.map((m) => (
            <View key={m.title} style={{ width: cellWidth }}>
              <PressableScale
                style={[styles.tile, { backgroundColor: group.color }]}
                onPress={() => router.push(m.href)}
                accessibilityRole="button"
                accessibilityLabel={m.title}
                accessibilityHint={m.blurb}
              >
                <View style={[styles.iconWrap, { backgroundColor: `${m.tint}22` }]}>
                  <m.Icon color={EDITORIAL.ink} size={22} />
                </View>
                <Text style={styles.tileTitle}>{m.title}</Text>
                <Text style={styles.tileBlurb}>{m.blurb}</Text>
              </PressableScale>
            </View>
          ))}
          </View>
        </View>)}
        <ExploreEditorial />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: EDITORIAL.paper,
  },
  scroll: {
    paddingHorizontal: SPACING.lg - 4,
    paddingBottom: 120,
    width: "100%",
    maxWidth: 1200,
    alignSelf: "center",
  },
  heading: {
    color: EDITORIAL.ink,
    fontSize: 34,
    marginTop: SPACING.sm,
    ...editorialStyles.title,
  },
  subheading: {
    marginTop: SPACING.sm,
    color: EDITORIAL.border,
    fontSize: FONT_SIZE.body,
    ...editorialStyles.subtitle,
  },
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.sm,
    marginTop: SPACING.lg,
    paddingHorizontal: SPACING.md,
    minHeight: TOUCH_TARGET + 4,
    borderRadius: 16,
    backgroundColor: EDITORIAL.card,
    borderWidth: 1,
    borderColor: "#D7C8AD",
  },
  input: {
    flex: 1,
    minWidth: 0,
    borderWidth: 0,
    paddingHorizontal: 2,
    paddingVertical: SPACING.sm,
    color: EDITORIAL.ink,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.body,
  },
  searchButton: { minHeight: 44, justifyContent: "center", backgroundColor: EDITORIAL.marigold, paddingHorizontal: 10, paddingVertical: 10, borderRadius: 8 },
  searchLabel: { color: EDITORIAL.ink, fontFamily: FONT_FAMILY.sansBold },
  groupTitle: { marginTop: 26, color: EDITORIAL.ink, fontSize: 25, ...editorialStyles.title },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: "1%",
    rowGap: SPACING.md - 4,
    marginTop: SPACING.lg,
  },

  tile: {
    flexGrow: 1,
    minHeight: 132,
    padding: SPACING.md,
    borderRadius: 18,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: "#D7C8AD",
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
    color: EDITORIAL.ink,
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: FONT_SIZE.body,
  },
  tileBlurb: {
    marginTop: SPACING.xs,
    color: EDITORIAL.ink,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.small,
    lineHeight: 17,
  },
});
