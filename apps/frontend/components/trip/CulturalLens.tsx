import { useState } from "react";
import { View } from "react-native";
import Text from "../common/ReadableText";
import { DeskButton, desk } from "./PlanningDesk";
import type { Place } from "../../services/contracts";

export default function CulturalLens({ place, open }: { place?: Place; open: (url: string) => void }) {
  const [expanded, setExpanded] = useState(false);
  const source = place?.attribution?.url || place?.wikipediaUrl;
  const story = place?.historyBrief?.trim();
  if (!source || !/^https?:\/\//i.test(source) || !story)
    return <Text style={desk.note}>No sourced story available for this stop.</Text>;
  const sentences = story.split(/(?<=[.!?])\s+/);
  const detail =
    sentences.find((line) =>
      /stone|window|carv|arch|wall|tower|pattern|garden|gate|facade|dome|paint|court|brick|pillar/i.test(
        line,
      ),
    ) || sentences[0];
  return (
    <View style={{ gap: 8 }}>
      <Text style={desk.label}>Cultural Lens · Look for this</Text>
      <Text style={desk.text}>{expanded ? story : detail}</Text>
      <DeskButton
        quiet
        title={expanded ? "Close story" : "Read the story"}
        onPress={() => setExpanded(!expanded)}
      />
      <Text
        accessibilityRole="link"
        style={[desk.note, { textDecorationLine: "underline", paddingVertical: 12 }]}
        onPress={() => open(source)}
      >
        Source · {place.attribution?.text || new URL(source).hostname} {place.attribution?.license}
      </Text>
    </View>
  );
}
