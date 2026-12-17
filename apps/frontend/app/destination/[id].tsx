import React, { useState } from "react";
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
  ExternalLink,
  MapPin,
  Star,
} from "lucide-react-native";

import PressableScale from "../../components/common/PressableScale";
import SavePlaceButton from "../../components/common/SavePlaceButton";
import CheckInButton from "../../components/passport/CheckInButton";
import { ManualCheckIn } from "../../components/passport/ManualPassport";
import COLORS, { EDITORIAL } from "../../constants/colors";
import { CURATED_BY_ID } from "../../constants/curatedMedia";
import PlaceCarousel from "../../components/common/PlaceCarousel";
import { FONT_FAMILY, FONT_SIZE } from "../../constants/typography";
import { getNearbyPlaces, getPlace } from "../../services/endpoints";
import { useApiQuery } from "../../hooks/useApiQuery";
import { useAppStore } from "../../stores/appStore";
import { Action } from "../../components/common/JourneyScreen";

export default function DestinationDetails() {
  const setDestinationState = useAppStore((state) => state.setDestinationState);
  const { id } = useLocalSearchParams<{ id: string }>();
  const placeId = Array.isArray(id) ? id[0] : id;
  const [photo, setPhoto] = useState<{ id: string; index: number } | null>(null);
  const [failedPhoto, setFailedPhoto] = useState<string>();
  const [showSources, setShowSources] = useState(false);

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
        <PressableScale accessibilityLabel="Back" onPress={() => router.canGoBack() ? router.back() : router.replace("/explore")}>
          <Text style={styles.backText}>← Back</Text>
        </PressableScale>
        <Text style={styles.error}>Couldn’t load this place.</Text>
        <PressableScale style={styles.cta} onPress={refetch}>
          <Text style={styles.ctaText}>Retry</Text>
        </PressableScale>
      </View>
    );
  }

  const curated = CURATED_BY_ID.get(place.id);
  const photos = [...(curated ? [curated.image] : []), ...place.images.map((uri) => ({ uri }))];
  const photoIndex = photo?.id === place.id ? photo.index : 0;
  const image = photos[photoIndex] ?? photos[0];
  const photoKey = `${place.id}:${photoIndex}`;

  return (
    <ScrollView style={styles.fill}>
      <View style={styles.heroWrap}>
      {image && failedPhoto !== photoKey
        ? <Image source={image} style={styles.hero} accessibilityLabel={`Photograph of ${place.name}`} onError={() => setFailedPhoto(photoKey)} />
        : <View style={[styles.hero, styles.noPhoto]}><MapPin size={56} color={EDITORIAL.marigold} /></View>}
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

      </View>
      <View style={styles.body}>
        <Text style={styles.kicker}>{place.category ?? "Destination"}</Text>
        <Text accessibilityRole="header" style={styles.title}>{place.name}</Text>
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
        <View style={styles.actionStrip}>
        <SavePlaceButton id={place.id} />
        {!!place.stateName && (
          <Action variant="primary" title={`Plan a trip to ${place.cityName || place.stateName}`} onPress={() => {
            setDestinationState(place.stateName);
            router.push({ pathname: "/trip-preferences", params: { city: place.cityName || "" } });
          }} />
        )}
        </View>
        {photos.length > 1 && <ScrollView horizontal contentContainerStyle={styles.photos} accessibilityLabel="Place photos">
          {photos.map((source, index) => <PressableScale key={index} accessibilityLabel={`Show photo ${index + 1} of ${photos.length}`}
            accessibilityState={{ selected: photoIndex === index }} onPress={() => setPhoto({ id: place.id, index })}>
            <Image source={source} style={[styles.thumbnail, photoIndex === index && styles.activePhoto]} />
          </PressableScale>)}
        </ScrollView>}
        <View style={styles.visit}>
          <Text accessibilityRole="header" style={styles.visitTitle}>Plan your visit</Text>
          <Text style={styles.visitText}>{place.timings ? `Opening hours · ${place.timings}` : "Opening hours are unavailable in the catalog."}</Text>
          <Text style={styles.visitText}>{place.entryFee == null ? "Entry fee unavailable in the catalog." : place.entryFee === 0 ? "Listed entry fee · Free" : `Listed entry fee · ₹${place.entryFee.toLocaleString("en-IN")}`}</Text>
          {place.lat != null && place.lng != null && <PressableScale onPress={() => router.push({ pathname: "/place-view", params: { id: place.id } })}>
            <Text style={styles.visitLink}>See distance and direction</Text>
          </PressableScale>}
        </View>
        {place.historyBrief ? (
          <View><Text accessibilityRole="header" style={styles.sectionTitle}>About this place</Text><Text style={styles.copy}>{place.historyBrief}</Text></View>
        ) : null}
        {!!(place.attribution || place.wikipediaUrl || curated) && <PressableScale
          accessibilityState={{ expanded: showSources }} onPress={() => setShowSources(!showSources)} style={styles.sourcesButton}>
          <Text style={styles.creditLinkText}>{showSources ? "Hide sources and credits" : "Sources and photo credits"}</Text>
        </PressableScale>}
        {showSources && (place.attribution || place.wikipediaUrl || curated) ? (
          <View style={styles.credit}>
            {curated && <Text style={styles.creditText}>Featured photograph: {curated.author} · {curated.license}</Text>}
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
          <Text style={styles.ctaText}>Explore around {place.cityName || place.name}</Text>
        </PressableScale>

        <PressableScale style={styles.cta} onPress={() => router.push({
          pathname: "/place-hub",
          params: { tab: "chat", city: place.cityName ?? "", place: place.name, destination: place.stateName ?? "" },
        })}>
          <Text style={styles.ctaText}>Sthanik Gyaan · Ask about {place.name}</Text>
        </PressableScale>
        {place.lat != null && place.lng != null && (
          <CheckInButton key={place.id} placeId={place.id} placeName={place.name} />
        )}
        <ManualCheckIn place={place} />

        <View style={styles.actions}>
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

        {!!nearby?.length && <View style={styles.nearby}><PlaceCarousel places={nearby} title="Nearby places" /></View>}
      </View>
    </ScrollView>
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
  hero: { width: "100%", height: 280 },
  noPhoto: { backgroundColor: EDITORIAL.panel, justifyContent: "center", alignItems: "center" },
  heroScrim: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 140,
    height: 140,
  },
  overlay: { position: "absolute", top: 0, left: 0, right: 0 },
  back: { margin: 16, alignSelf: "flex-start", minHeight: 44, justifyContent: "center" },
  backText: { color: COLORS.white, fontWeight: "700" },
  heroWrap: { overflow: "hidden" },
  body: { width: "100%", maxWidth: 980, alignSelf: "center", padding: 20, paddingBottom: 48 },
  actionStrip: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 16 },
  photos: { gap: 8, paddingVertical: 12 },
  thumbnail: { width: 76, height: 52, borderRadius: 8 },
  activePhoto: { borderWidth: 3, borderColor: EDITORIAL.marigold },
  visit: { marginTop: 16, backgroundColor: EDITORIAL.teal, borderRadius: 15, padding: 15, gap: 6 },
  visitTitle: { color: EDITORIAL.ink, fontFamily: FONT_FAMILY.displayBold, fontSize: 22 },
  visitText: { color: EDITORIAL.ink, lineHeight: 22 },
  visitLink: { color: EDITORIAL.ink, fontWeight: "800", paddingVertical: 8 },
  sectionTitle: { marginTop: 18, color: EDITORIAL.paper, fontFamily: FONT_FAMILY.displayBold, fontSize: 22 },
  sourcesButton: { alignSelf: "flex-start", justifyContent: "center", marginTop: 8 },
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
    backgroundColor: EDITORIAL.marigold,
    paddingVertical: 14,
    borderRadius: 28,
    alignItems: "center",
  },
  ctaText: { color: EDITORIAL.ink, fontWeight: "800", textAlign: "center" },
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

});
