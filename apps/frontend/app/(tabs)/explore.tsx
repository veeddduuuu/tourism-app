import { useState } from "react";
import { ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, type Href } from "expo-router";
import { ChevronRight, Map, List } from "lucide-react-native";
import { Action, guideStyles as s } from "../../components/common/JourneyScreen";
import PressableScale from "../../components/common/PressableScale";
import Text from "../../components/common/ReadableText";
import ExploreEditorial from "../../components/home/ExploreEditorial";
import { RegionFilter, RegionCard, styles } from "../../components/discovery/Regions";
import { GUIDE as G } from "../../constants/colors";
import { useApiQuery } from "../../hooks/useApiQuery";
import { getCatalogStates } from "../../services/endpoints/catalog";

const categories: [string, Href][] = [
  ["Food & recipes", "/food"], ["Festivals & calendar", "/festivals"],
  ["A Journey Through Time", "/history"], ["Traditional attire", "/feature/try-on"],
  ["Threads of India", "/feature/wardrobe"], ["India in motion", "/cinema"],
  ["State stories", "/story"], ["Place videos", "/videos"], ["Ask Bharat", "/ask-bharat"],
  ["Nearby stays & food", "/listings"], ["Translate", "/(tabs)/translate"], ["Feature guide", "/showcase"],
];

export default function ExploreScreen() {
  const [query, setQuery] = useState("");
  const { data } = useApiQuery(getCatalogStates);
  const regions = data?.filter(item => ["Rajasthan", "Kerala"].includes(item.name));
  const search = () => router.push({ pathname: "/search", params: { q: query.trim() } });
  return <SafeAreaView edges={["top"]} style={s.screen}>
    <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
      <Text accessibilityRole="header" style={s.title}>Discover India</Text>
      <View style={s.group}>
        <RegionFilter value={query} change={setQuery} label="Search places, food and festivals" submit={search}
          hint="Search by name, or choose Map or List to pick a region." />
        <Action title="Search" variant="primary" onPress={search} />
      </View>
      <View style={s.row}>
        <Action title="Map" icon={<Map size={20} color={G.action} />} onPress={() => router.push("/map")} />
        <Action title="List" icon={<List size={20} color={G.action} />} onPress={() => router.push("/states")} />
      </View>
      <ExploreEditorial />
      <View style={s.group}>
        <Text style={s.heading} accessibilityRole="header">Culture & travel</Text>
        {categories.map(([name, href]) => <PressableScale key={name} onPress={() => router.push(href)}
          style={[styles.line, { borderBottomWidth: 1, borderColor: G.line }]}>
          <Text style={styles.link}>{name}</Text><ChevronRight size={20} color={G.action} />
        </PressableScale>)}
      </View>
      {!!regions?.length && <View style={s.group}>
        <Text style={s.heading} accessibilityRole="header">Explore by region</Text>
        <View style={s.row}>{regions.map(region => <RegionCard key={region.id} region={region} />)}</View>
      </View>}
    </ScrollView>
  </SafeAreaView>;
}
