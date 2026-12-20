import { useState } from "react";
import { Linking, StyleSheet } from "react-native";
import { GUIDE as G } from "../../constants/colors";
import { Action, guideStyles as s } from "../common/JourneyScreen";
import Text from "../common/ReadableText";

export const communityStyles = StyleSheet.create({
  panel: { backgroundColor: G.surface, borderColor: G.line, borderWidth: 1, borderRadius: 16, padding: 16, gap: 12 },
});

export function SourceAction({ title, url }: { title: string; url: string }) {
  const [failed, setFailed] = useState(false);
  if (!/^https:\/\//i.test(url)) return null;
  return <>
    <Action title={title} onPress={() => {
      setFailed(false);
      void Linking.openURL(url).catch(() => setFailed(true));
    }} />
    {failed && <Text accessibilityRole="alert" style={s.body}>Couldn’t open this link. Try again.</Text>}
  </>;
}
