import { GetStartedCard } from "../components/tour/Guidance";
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

const hints: Record<string, string> = {
  discovery: "Select a state.", search: "Search for a place, dish or festival.",
  history: "Choose an era.", food: "Apply a diet filter.", festivals: "Change the month.",
  planner: "Pick your travel dates.", translation: "Swap the languages.",
  weather: "Choose a city.", stays: "Switch to restaurants.", wardrobe: "Change a pattern.",
  "try-on": "Choose a garment.", cinema: "Pause the gallery.", "monument-ar": "Open a related place.",
  offline: "Inspect the contents of a saved region.", passport: "Open your stamp album.",
  local: "Open a place and choose a local question.", safarnama: "Open a new note.",
  suvidha: "Try larger text.", potli: "Open a saved trip and tick a packed item.",
};

const directory = [
  { tip: "Open Translate.", title: "Travel tools", href: "/tools", keywords: "nearby translate phrases" },
  { tip: "Open a source below an answer.", title: "Ask Bharat", href: "/ask-bharat", keywords: "Teej Kalbelia cultural questions" },
  { tip: "Open a reminder to see its details.", title: "Festival reminders", href: "/reminders", keywords: "calendar" },
  { tip: "Choose a quick phrase.", title: "Pocket phrasebook", href: "/translate?section=phrases", keywords: "Hindi offline" },
  { tip: "Move a stop to change the order.", title: "Route order", href: "/route-order", keywords: "stops" },
  { tip: "Open trip preferences.", title: "My trips", href: "/my-trips", keywords: "drafts itinerary saved" },
  { tip: "Reopen a saved place.", title: "Saved places", href: "/wishlist", keywords: "wishlist" },
  { tip: "Open Add expense to review the fields.", title: "Trip spending", href: "/budget", keywords: "expenses budget" },
  { tip: "Select a state on the map.", title: "Explore India", href: "/map", keywords: "map regions" },
  ...SHOWCASE.filter(feature => feature.id !== "ask-bharat" && (feature.route || feature.status === "Preview Available"))
    .filter(feature => feature.id !== "offline" || Platform.OS === "web")
    .map(feature => ({
      tip: hints[feature.id],
      title: names[feature.id] ?? feature.title,
      href: feature.route ?? `/feature/${feature.id}`,
      keywords: [feature.title, feature.description, ...feature.benefits].join(" "),
    })),
];

export default function ShowcaseScreen() {
  const [query, setQuery] = useState("");
  const [help, setHelp] = useState<string | null>(null);
  const results = directory.filter(item =>
    `${item.title} ${item.keywords}`.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <JourneyScreen light title="Feature guide">
      <GetStartedCard guide />
      <View style={s.group}>
        <Text style={s.body}>Find a feature</Text>
        <TextInput accessibilityLabel="Find a feature" placeholder="Try packing or Potli AI"
          value={query} onChangeText={value => { setHelp(null); setQuery(value); }} style={styles.field} />
        {!!query && <Action title="Clear search" onPress={() => { setHelp(null); setQuery(""); }} />}
        {!results.length && <Text accessibilityLiveRegion="polite" style={s.body}>No features found. Try another word.</Text>}
      </View>
      <View>
        {results.map(item => (
          <View key={item.title}>
            <View style={styles.row}>
              <PressableScale style={styles.open} onPress={() => { setHelp(null); router.push(item.href as Href); }}>
                <Text style={[s.body, { flexShrink: 1 }]}>{item.title}</Text>
                <ChevronRight size={20} color={G.action} />
              </PressableScale>
              {item.tip && <PressableScale accessibilityLabel={`Help with ${item.title}`}
                accessibilityState={{ expanded: help === item.title }}
                onPress={() => setHelp(help === item.title ? null : item.title)}>
                <Text style={{ color: G.action }}>{help === item.title ? "Close" : "Help"}</Text>
              </PressableScale>}
            </View>
            {help === item.title && <Text accessibilityLiveRegion="polite" style={s.body}>{item.tip}</Text>}
          </View>
        ))}
      </View>
    </JourneyScreen>
  );
}

const styles = StyleSheet.create({
  field: { fontSize: 16, paddingVertical: 12 },
  open: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12,
    paddingVertical: 14, borderBottomWidth: 1, borderColor: G.line },
});
