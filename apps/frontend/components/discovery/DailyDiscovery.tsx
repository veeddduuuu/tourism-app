import { Link, router, type Href } from "expo-router";
import { StyleSheet, View } from "react-native";
import { Action, guideStyles as s } from "../common/JourneyScreen";
import Text from "../common/ReadableText";
import { GUIDE as G } from "../../constants/colors";
import { useApiQuery } from "../../hooks/useApiQuery";
import { getDailyEditorial } from "../../services/endpoints/editorial";

export default function DailyDiscovery({
  city, state, day,
}: { city?: string; state?: string; day: string }) {
  const discovery = useApiQuery(signal => getDailyEditorial({ city, state }, signal), [city, state, day]);
  const item = discovery.data?.items[0];
  if (discovery.loading || discovery.error || !item) return null;

  const scope = [item.geographicScope.city, item.geographicScope.state].filter(Boolean).join(", ") || "All India";
  const destination = /^\/(?![/\\])[^\\\s]+$/.test(item.destinationLink) ? item.destinationLink as Href : null;
  return <View style={styles.card}>
    <Text accessibilityRole="header" style={s.heading}>Daily discovery</Text>
    <Text style={s.secondary}>{scope}</Text>
    <Text accessibilityRole="header" style={s.heading}>{item.title}</Text>
    <Text style={s.body}>{item.body}</Text>
    {destination && <Action title="Explore this discovery" onPress={() => router.push(destination)} />}
    {item.source.citations.map(citation => (
      <Link key={citation.url} href={citation.url as Href} style={styles.source}>
        Source · {citation.title}
      </Link>
    ))}
  </View>;
}

const styles = StyleSheet.create({
  card: { backgroundColor: G.surface, borderColor: G.line, borderWidth: 1, borderRadius: 16, gap: 10, padding: 16 },
  source: { ...s.secondary, color: G.action, textDecorationLine: "underline", paddingVertical: 10 },
});
