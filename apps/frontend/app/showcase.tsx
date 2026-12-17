import { useState } from "react";
import { Platform, StyleSheet, View } from "react-native";
import { router, type Href } from "expo-router";
import { ChevronRight } from "lucide-react-native";
import { TextInput } from "../components/common/EditorialControls";
import JourneyScreen, { Action, guideStyles as s } from "../components/common/JourneyScreen";
import PressableScale from "../components/common/PressableScale";
import Text from "../components/common/ReadableText";
import { GUIDE as G } from "../constants/colors";
import { SHOWCASE } from "../constants/showcase";

const names: Record<string, string> = {
  discovery: "States & regions", search: "Search India", history: "History · A Journey Through Time",
  food: "Food & recipes", festivals: "Festivals", planner: "Plan a trip", translation: "Translate",
  weather: "Weather", stays: "Nearby stays & food", offline: "Offline regions",
  local: "Local knowledge · Sthanik Gyaan", safarnama: "Travel journal · Safarnama",
  suvidha: "Accessibility · Suvidha", potli: "Packing · Potli AI", passport: "Cultural Passport",
};

const directory = [
  { title: "Travel tools", href: "/tools", keywords: "nearby translate phrases" },
  { title: "Ask Bharat", href: "/ask-bharat", keywords: "Teej Kalbelia cultural questions" },
  { title: "Festival reminders", href: "/reminders", keywords: "calendar" },
  { title: "Pocket phrasebook", href: "/translate?section=phrases", keywords: "Hindi offline" },
  { title: "Route order", href: "/route-order", keywords: "stops" },
  { title: "My trips", href: "/my-trips", keywords: "drafts itinerary saved" },
  { title: "Saved places", href: "/wishlist", keywords: "wishlist" },
  { title: "Trip spending", href: "/budget", keywords: "expenses budget" },
  { title: "Explore India", href: "/map", keywords: "map regions" },
  ...SHOWCASE.filter(feature => feature.id !== "ask-bharat" && (feature.route || feature.status === "Preview Available"))
    .filter(feature => feature.id !== "offline" || Platform.OS === "web")
    .map(feature => ({
      title: names[feature.id] ?? feature.title,
      href: feature.route ?? `/feature/${feature.id}`,
      keywords: [feature.title, feature.description, ...feature.benefits].join(" "),
    })),
];

export default function ShowcaseScreen() {
  const [query, setQuery] = useState("");
  const results = directory.filter(item =>
    `${item.title} ${item.keywords}`.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <JourneyScreen light title="Feature guide">
      <View style={s.group}>
        <Text style={s.body}>Find a feature</Text>
        <TextInput accessibilityLabel="Find a feature" placeholder="Try packing or Potli AI"
          value={query} onChangeText={setQuery} style={styles.field} />
        {!!query && <Action title="Clear search" onPress={() => setQuery("")} />}
        {!results.length && <Text accessibilityLiveRegion="polite" style={s.body}>No features found. Try another word.</Text>}
      </View>
      <View>
        {results.map(item => (
          <PressableScale style={styles.row} key={item.title} onPress={() => router.push(item.href as Href)}>
            <Text style={s.body}>{item.title}</Text>
            <ChevronRight size={20} color={G.action} />
          </PressableScale>
        ))}
      </View>
    </JourneyScreen>
  );
}

const styles = StyleSheet.create({
  field: { fontSize: 16, paddingVertical: 12 },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12,
    paddingVertical: 14, borderBottomWidth: 1, borderColor: G.line },
});
