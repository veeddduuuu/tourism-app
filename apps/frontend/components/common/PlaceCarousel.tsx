import { useRef, useState } from "react";
import { Image } from "expo-image";
import { router } from "expo-router";
import { ArrowLeft, ArrowRight, MapPin } from "lucide-react-native";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { CURATED_BY_ID } from "../../constants/curatedMedia";
import { EDITORIAL as E, GUIDE as G } from "../../constants/colors";
import { FONT_FAMILY as F, typeStyles } from "../../constants/typography";
import PressableScale from "./PressableScale";

export type PlacePreview = {
  id?: string;
  name: string;
  images?: string[];
  cityName?: string | null;
  category?: string | null;
  timings?: string | null;
  entryFee?: number | null;
  historyBrief?: string | null;
  onOpen?: () => void;
};

export function PlacePreviewCard({ place, light }: { place: PlacePreview; light?: boolean }) {
  const curated = place.id ? CURATED_BY_ID.get(place.id) : undefined;
  const source = curated?.image ?? (place.images?.[0] ? { uri: place.images[0] } : undefined);
  const sourceKey = typeof source === "number" ? String(source) : JSON.stringify(source);
  const [failedSource, setFailedSource] = useState<string>();
  const showPhoto = !!source && sourceKey !== failedSource;
  return (
    <View style={[styles.card, light && { backgroundColor: G.surface, borderColor: G.line }]}>
      <View style={[styles.media, light && { height: undefined, aspectRatio: 4 / 3, backgroundColor: G.subtle }]}>
        <MapPin size={42} color={light ? G.action : E.marigold} />
        {showPhoto && <Image accessibilityLabel={place.name} source={source} contentFit="cover"
          style={StyleSheet.absoluteFill} onError={() => setFailedSource(sourceKey)} />}
        {!!place.category && <Text style={styles.category}>{place.category}</Text>}
      </View>
      <View style={styles.copy}>
        {!!place.cityName && <Text style={styles.location}>{place.cityName}</Text>}
        <Text accessibilityRole="header" style={[styles.title, light && { ...typeStyles.section, color: G.text }]}>{place.name}</Text>
        {!!place.historyBrief && <Text numberOfLines={4} style={styles.detail}>{place.historyBrief}</Text>}
        {!!place.id && ("timings" in place || "entryFee" in place) && <View style={styles.facts}>
          <Text style={styles.hours}>{place.timings || "Hours unavailable"}</Text>
          <Text style={styles.hours}>{place.entryFee == null ? "Fee unavailable" : place.entryFee === 0 ? "Free entry listed" : `Listed entry ₹${place.entryFee.toLocaleString("en-IN")}`}</Text>
        </View>}
        {!place.id && <Text style={styles.detail}>Suggested stop · Check local details before visiting.</Text>}
        {(place.id || place.onOpen) && <PressableScale
          style={[styles.action, light && { backgroundColor: G.subtle, minHeight: 48 }]}
          accessibilityLabel={`${place.id ? "View details for" : "Explore"} ${place.name}`}
          onPress={place.onOpen ?? (() => {
            if (place.id) router.push({ pathname: "/destination/[id]", params: { id: place.id } });
          })}
        >
          <Text style={[styles.actionText, light && { ...typeStyles.action, color: G.action }]}>{place.id ? "View place details" : "Explore the area"}</Text>
          <ArrowRight size={18} color={E.ink} />
        </PressableScale>}
      </View>
    </View>
  );
}

export default function PlaceCarousel({ places, title = "Places you’ll visit", allStops = false, light = false }: { light?: boolean; places: PlacePreview[]; title?: string; allStops?: boolean }) {
  const scroller = useRef<ScrollView>(null);
  const [width, setWidth] = useState(0);
  const [index, setIndex] = useState(0);
  const [list, setList] = useState(false);
  if (!places.length) return null;
  const cardWidth = Math.max(1, Math.min(width - (places.length > 1 ? 28 : 0), 420));
  const interval = cardWidth + 12;
  const last = Math.max(0, Math.ceil((places.length * interval - 12 - width) / interval));
  const current = Math.min(index, last);
  function move(next: number) {
    setIndex(next);
    scroller.current?.scrollTo({ x: next * interval, animated: false });
  }
  return (
    <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)} style={styles.carousel}>
      <View style={[styles.controls, light && { flexWrap: "wrap" }]}>
        <Text accessibilityRole="header" style={[styles.heading, light && { color: G.text }]}>{title}</Text>
        {!list && last > 0 && <View style={styles.arrows}>
          <PressableScale accessibilityLabel="Previous place" disabled={!current} style={[styles.arrow, !current && styles.disabled]} onPress={() => move(current - 1)}>
            <ArrowLeft size={19} color={E.ink} />
          </PressableScale>
          <PressableScale accessibilityLabel="Next place" disabled={current === last} style={[styles.arrow, current === last && styles.disabled]} onPress={() => move(current + 1)}>
            <ArrowRight size={19} color={E.ink} />
          </PressableScale>
        </View>}
      </View>
      <View style={[styles.controls, light && { flexWrap: "wrap" }]}>
        {!list && !!width && <Text accessibilityLiveRegion="polite" style={[styles.position, light && { color: G.secondary }]}>
          {current + 1}–{Math.min(places.length, current + Math.max(1, Math.floor((width + 12) / interval)))} of {places.length} places
        </Text>}
        {allStops && <PressableScale style={styles.listToggle} accessibilityState={{ expanded: list }} onPress={() => { setIndex(0); setList(!list); }}>
          <Text style={[styles.listLabel, light && { color: G.action }]}>{list ? "Show carousel" : light ? "View all places" : "View all stops"}</Text>
        </PressableScale>}
      </View>
      {list && <View style={styles.list}>
        {places.map((place, i) => <View key={`${place.id ?? place.name}-${i}`} style={styles.listCard}>
          <PlacePreviewCard place={place} light={light} />
        </View>)}
      </View>}
      {!list && !!width && <ScrollView
        ref={scroller}
        horizontal
        showsHorizontalScrollIndicator={places.length > 1}
        snapToInterval={interval}
        decelerationRate="fast"
        scrollEventThrottle={32}
        onScroll={(event) => {
          const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
          setIndex(contentOffset.x + layoutMeasurement.width >= contentSize.width - 2 ? last : Math.max(0, Math.round(contentOffset.x / interval)));
        }}
        contentContainerStyle={styles.track}
      >
        {places.map((place, i) => <View key={`${place.id ?? place.name}-${i}`} style={{ width: cardWidth }}>
          <PlacePreviewCard place={place} light={light} />
        </View>)}
      </ScrollView>}
    </View>
  );
}

const styles = StyleSheet.create({
  carousel: { gap: 10, minWidth: 0 },
  controls: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  heading: { flexShrink: 1, color: E.paper, fontFamily: F.displayBold, fontSize: 21 },
  arrows: { flexDirection: "row", gap: 6 },
  arrow: { width: 44, height: 44, alignItems: "center", justifyContent: "center", backgroundColor: E.marigold, borderRadius: 22 },
  disabled: { opacity: 0.5 },
  track: { gap: 12, paddingBottom: 10 },
  position: { color: E.muted, fontFamily: F.sansBold, fontSize: 13 },
  listToggle: { paddingHorizontal: 10, justifyContent: "center" },
  listLabel: { color: E.marigold, fontFamily: F.sansBold, textDecorationLine: "underline" },
  list: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  listCard: { flexBasis: 270, flexGrow: 1, minWidth: 0 },
  card: { backgroundColor: E.card, borderRadius: 18, overflow: "hidden", borderWidth: 1, borderColor: E.border },
  media: { height: 184, backgroundColor: E.raised, alignItems: "center", justifyContent: "center" },
  category: { position: "absolute", bottom: 9, left: 9, maxWidth: "88%", color: E.ink, backgroundColor: E.marigold, paddingVertical: 5, paddingHorizontal: 9, borderRadius: 7, fontFamily: F.sansBold, fontSize: 12 },
  copy: { padding: 14, gap: 7 },
  location: { color: "#5D4864", fontFamily: F.sansBold, fontSize: 12 },
  title: { color: E.ink, fontFamily: F.displayBold, fontSize: 22 },
  detail: { color: "#42465F", fontFamily: F.sans, fontSize: 14, lineHeight: 21 },
  hours: { color: E.ink, fontFamily: F.sansBold, fontSize: 13 },
  facts: { backgroundColor: "#F2E4CD", borderRadius: 9, padding: 8, gap: 4 },
  action: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, backgroundColor: E.teal, padding: 10, minHeight: 44, borderRadius: 9 },
  actionText: { flexShrink: 1, color: E.ink, fontFamily: F.sansBold, fontSize: 13 },
});
