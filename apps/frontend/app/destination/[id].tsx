import React from "react";
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { MapPin, Star } from "lucide-react-native";

import PressableScale from "../../components/common/PressableScale";
import COLORS from "../../constants/colors";
import { FONT_FAMILY, FONT_SIZE } from "../../constants/typography";
import { getPlace } from "../../services/endpoints";
import { useApiQuery } from "../../hooks/useApiQuery";

const FALLBACK =
  "https://images.unsplash.com/photo-1524492412937-b28074a5d7da?w=1200";

export default function DestinationDetails() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const placeId = Array.isArray(id) ? id[0] : id;

  const { data: place, loading, error, refetch } = useApiQuery(
    (signal) => getPlace(placeId, signal),
    [placeId]
  );

  if (loading || !placeId) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={COLORS.primary} />
      </View>
    );
  }

  if (error || !place) {
    return (
      <View style={styles.center}>
        <Text style={styles.error}>Couldn’t load this place.</Text>
        <PressableScale style={styles.cta} onPress={refetch}>
          <Text style={styles.ctaText}>Retry</Text>
        </PressableScale>
      </View>
    );
  }

  const image = place.images[0] || FALLBACK;

  return (
    <View style={styles.fill}>
      <Image source={{ uri: image }} style={styles.hero} />
      <LinearGradient
        colors={["transparent", COLORS.background]}
        style={styles.heroScrim}
      />

      <SafeAreaView style={styles.overlay} edges={["top"]}>
        <PressableScale style={styles.back} onPress={() => router.back()}>
          <Text style={styles.backText}>← Back</Text>
        </PressableScale>
      </SafeAreaView>

      <ScrollView contentContainerStyle={styles.body} style={styles.sheet}>
        <Text style={styles.kicker}>{place.category ?? "Destination"}</Text>
        <Text style={styles.title}>{place.name}</Text>
        <View style={styles.meta}>
          <MapPin color={COLORS.primary} size={14} />
          <Text style={styles.metaText}>
            {[place.cityName, place.stateName].filter(Boolean).join(" · ")}
          </Text>
          {place.rating ? (
            <>
              <Star color="#FFD43B" fill="#FFD43B" size={13} />
              <Text style={styles.metaText}>{place.rating}</Text>
            </>
          ) : null}
        </View>
        {place.historyBrief ? (
          <Text style={styles.copy}>{place.historyBrief}</Text>
        ) : null}
        {place.timings ? (
          <Text style={styles.copy}>Hours · {place.timings}</Text>
        ) : null}
        <PressableScale
          style={styles.cta}
          onPress={() =>
            router.push({
              pathname: "/place-hub",
              params: {
                city: place.cityName ?? "",
                place: place.name,
                destination: place.stateName ?? "",
              },
            })
          }
        >
          <Text style={styles.ctaText}>Open Place Hub →</Text>
        </PressableScale>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: COLORS.background },
  center: {
    flex: 1,
    backgroundColor: COLORS.background,
    alignItems: "center",
    justifyContent: "center",
  },
  error: { color: COLORS.white, fontFamily: FONT_FAMILY.sansBold },
  hero: { width: "100%", height: 320 },
  heroScrim: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 180,
    height: 140,
  },
  overlay: { position: "absolute", top: 0, left: 0, right: 0 },
  back: { margin: 16, alignSelf: "flex-start" },
  backText: { color: COLORS.white, fontWeight: "700" },
  sheet: { flex: 1, marginTop: -24 },
  body: { padding: 20, paddingBottom: 48 },
  kicker: {
    color: COLORS.accent,
    fontFamily: FONT_FAMILY.sansExtraBold,
    letterSpacing: 1.2,
    fontSize: 11,
    textTransform: "uppercase",
  },
  title: {
    color: COLORS.white,
    fontFamily: FONT_FAMILY.displayBold,
    fontSize: FONT_SIZE.hero,
    marginTop: 6,
  },
  meta: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 10 },
  metaText: { color: COLORS.subtitle, fontSize: FONT_SIZE.caption },
  copy: {
    color: COLORS.text,
    marginTop: 16,
    fontSize: FONT_SIZE.body,
    lineHeight: 24,
  },
  cta: {
    marginTop: 24,
    backgroundColor: COLORS.primary,
    paddingVertical: 14,
    borderRadius: 28,
    alignItems: "center",
  },
  ctaText: { color: COLORS.white, fontWeight: "800" },
});
