import React from "react";
import {
  ActivityIndicator,
  Image,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import {
  BedDouble,
  Clapperboard,
  Compass,
  ExternalLink,
  MapPin,
  Navigation,
  Star,
} from "lucide-react-native";

import PressableScale from "../../components/common/PressableScale";
import SavePlaceButton from "../../components/common/SavePlaceButton";
import { ManualCheckIn } from "../../components/passport/ManualPassport";
import COLORS from "../../constants/colors";
import { FONT_FAMILY, FONT_SIZE } from "../../constants/typography";
import { getNearbyPlaces, getPlace } from "../../services/endpoints";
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
  // Real coordinates from the catalog: nearest other places within 10 km.
  const { data: nearby } = useApiQuery(
    (signal) => getNearbyPlaces(placeId, { radiusKm: 10, limit: 6 }, signal),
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
        <PressableScale
          style={styles.back}
          onPress={() => router.canGoBack() ? router.back() : router.replace("/states" as never)}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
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
        <SavePlaceButton id={place.id} />
        {place.historyBrief ? (
          <Text style={styles.copy}>{place.historyBrief}</Text>
        ) : null}
        {place.timings ? (
          <Text style={styles.copy}>Hours · {place.timings}</Text>
        ) : null}
        {place.attribution || place.wikipediaUrl ? (
          <View style={styles.credit}>
            {place.attribution?.url || place.wikipediaUrl ? (
              <PressableScale
                style={styles.creditLink}
                haptic={false}
                onPress={() =>
                  Linking.openURL((place.attribution?.url || place.wikipediaUrl) as string)
                }
              >
                <ExternalLink color={COLORS.accent} size={13} />
                <Text style={styles.creditLinkText}>
                  {place.attribution?.text ?? "Read more on Wikipedia"}
                </Text>
              </PressableScale>
            ) : (
              <Text style={styles.creditText}>{place.attribution?.text}</Text>
            )}
            {place.attribution?.license ? (
              <Text style={styles.creditText}>Text licensed {place.attribution.license}</Text>
            ) : null}
            {place.attribution?.imageCredit ? (
              <Text style={styles.creditText}>{place.attribution.imageCredit}</Text>
            ) : null}
          </View>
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

        <ManualCheckIn place={place} />

        <View style={styles.actions}>
          {place.lat != null && place.lng != null ? (
            <View style={styles.actionCell}>
              <PressableScale
                style={styles.action}
                onPress={() => router.push({ pathname: "/place-view", params: { id: place.id } })}
                accessibilityRole="button"
                accessibilityLabel="Place view: distance and direction from your location"
              >
                <Compass color={COLORS.gold} size={20} />
                <Text style={styles.actionText}>Place view</Text>
              </PressableScale>
            </View>
          ) : null}
          <View style={styles.actionCell}>
            <PressableScale
              style={styles.action}
              onPress={() =>
                router.push({ pathname: "/videos", params: { placeId: place.id, placeName: place.name } })
              }
              accessibilityRole="button"
              accessibilityLabel={`Videos of ${place.name}`}
            >
              <Clapperboard color={COLORS.gold} size={20} />
              <Text style={styles.actionText}>Videos</Text>
            </PressableScale>
          </View>
          {place.cityName ? (
            <View style={styles.actionCell}>
              <PressableScale
                style={styles.action}
                onPress={() => router.push({ pathname: "/listings", params: { city: place.cityName ?? "" } })}
                accessibilityRole="button"
                accessibilityLabel={`Hotels and restaurants in ${place.cityName}`}
              >
                <BedDouble color={COLORS.gold} size={20} />
                <Text style={styles.actionText}>Stay & eat</Text>
              </PressableScale>
            </View>
          ) : null}
        </View>

        {nearby && nearby.length ? (
          <View style={styles.nearby}>
            <Text style={styles.nearbyTitle}>Nearby in Aaroh</Text>
            {nearby.map((n) => (
              <PressableScale
                key={n.id}
                style={styles.nearbyRow}
                haptic={false}
                onPress={() => router.push(`/destination/${n.id}`)}
              >
                <Navigation color={COLORS.primary} size={14} />
                <View style={styles.nearbyInfo}>
                  <Text style={styles.nearbyName} numberOfLines={1}>
                    {n.name}
                  </Text>
                  <Text style={styles.nearbyMeta}>
                    {[n.category, `${n.distanceKm} km`].filter(Boolean).join(" · ")}
                  </Text>
                </View>
              </PressableScale>
            ))}
          </View>
        ) : null}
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
  back: { margin: 16, alignSelf: "flex-start", minHeight: 44, justifyContent: "center" },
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
    minHeight: 48,
    justifyContent: "center",
    backgroundColor: COLORS.primary,
    paddingVertical: 14,
    borderRadius: 28,
    alignItems: "center",
  },
  ctaText: { color: COLORS.white, fontWeight: "800" },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 14 },
  // PressableScale's outer Animated.View is the flex child, so the cell grows.
  actionCell: { flexGrow: 1, flexBasis: "30%" },
  action: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 14,
    borderRadius: 16,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.borderSoft,
  },
  actionText: { color: COLORS.text, fontFamily: FONT_FAMILY.sansSemiBold, fontSize: FONT_SIZE.caption },
  credit: { marginTop: 14, gap: 4 },
  creditLink: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start" },
  creditLinkText: { color: COLORS.accent, fontSize: FONT_SIZE.caption, fontWeight: "700" },
  creditText: { color: COLORS.subtitle, fontSize: 11 },
  nearby: { marginTop: 28 },
  nearbyTitle: {
    color: COLORS.white,
    fontFamily: FONT_FAMILY.sansExtraBold,
    fontSize: FONT_SIZE.body,
    marginBottom: 8,
  },
  nearbyRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "rgba(255,255,255,0.12)",
  },
  nearbyInfo: { flex: 1 },
  nearbyName: { color: COLORS.text, fontSize: FONT_SIZE.body, fontWeight: "700" },
  nearbyMeta: { color: COLORS.subtitle, fontSize: FONT_SIZE.caption, marginTop: 2, textTransform: "capitalize" },
});
