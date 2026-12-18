import { Image, View } from "react-native";
import { router } from "expo-router";
import PressableScale from "../common/PressableScale";
import Text from "../common/ReadableText";
import { type CuratedMedia } from "../../constants/curatedMedia";
import { GUIDE as G } from "../../constants/colors";
import { guideStyles as s } from "../common/JourneyScreen";

export default function ExploreEditorial({ cover }: { cover: CuratedMedia }) {
  return <View style={{ gap: 4 }}>
    <PressableScale accessibilityLabel={`Explore ${cover.place}`} onPress={() => router.push(`/destination/${cover.id}`)}>
      <View
        style={{ width: "100%", aspectRatio: 4 / 3, maxHeight: 360, justifyContent: "flex-end", padding: 16, overflow: "hidden", borderRadius: 20 }}>
        <Image accessibilityLabel={cover.place} source={cover.image} resizeMode="cover"
          style={{ position: "absolute", top: 0, left: 0, width: "100%", height: "100%" }} />
        <View style={{ backgroundColor: G.surface, padding: 12, borderRadius: 14, alignSelf: "flex-start", maxWidth: "100%" }}>
          <Text style={s.heading}>{cover.place} →</Text>
          <Text style={s.secondary}>{cover.state}</Text>
        </View>
      </View>
    </PressableScale>
    <PressableScale onPress={() => router.push("/credits")} style={{ justifyContent: "center" }}>
      <Text style={[s.secondary, { color: G.action }]}>Photo credits · {cover.author} · {cover.license}</Text>
    </PressableScale>
  </View>;
}
