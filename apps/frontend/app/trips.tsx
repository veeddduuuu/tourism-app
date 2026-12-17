import { TourAnchor } from "../components/tour/Guidance";
import { userMessage } from "../services/userMessage";
import { tourTargets } from "../constants/navigation";
import { EDITORIAL } from "../constants/colors";
import React from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router } from "expo-router";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { ArrowUpRight, MapPin } from "lucide-react-native";
import { FONT_FAMILY } from "../constants/typography";
import { CURATED_BY_ID } from "../constants/curatedMedia";
import type { TripPlan } from "../services/contracts";
import { useIsFocused } from "@react-navigation/native";
import { SafeAreaView } from "react-native-safe-area-context";

import PressableScale from "../components/common/PressableScale";
import PlannerBanner from "../components/home/PlannerBanner";
import { useApiQuery } from "../hooks/useApiQuery";
import { getTripHistory } from "../services/endpoints";
import { useAppAuth } from "../providers/authContext";
import { useTripTracking } from "../providers/TripTrackingProvider";
import { useAppStore } from "../stores/appStore";

export default function TripsScreen() {
  return <TripsScreenContent />;
}

export function TripsScreenContent({ inTabs = false }: { inTabs?: boolean }) {
  const { userId } = useAppAuth();
  return <TripsContent key={userId ?? 'guest'} inTabs={inTabs} />;
}
function TripsContent({ inTabs }: { inTabs: boolean }) {
  const tourScroll = React.useRef<ScrollView>(null);
  const { isSignedIn, isLoaded, enabled } = useAppAuth();
  const isFocused = useIsFocused();
  const activePlan = useAppStore((state) => state.activePlan);
  const tracking = useTripTracking();
  const draft = useAppStore(state => state.plannerDraft ?? (!state.activePlan ? state.tripPrefs : null));
  const setSavedPlan = useAppStore((state) => state.setSavedPlan);
  const localPlan = activePlan?.saved_trip_id ? null : activePlan;


  const { data, loading, error, refetch } = useApiQuery(
    (signal) => isLoaded && isSignedIn && isFocused ? getTripHistory(1, 30, signal) : Promise.resolve(null),
    [isLoaded, isSignedIn, isFocused]
  );

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView ref={tourScroll} contentContainerStyle={styles.page}>
      <View style={styles.header}>
        {!inTabs && <PressableScale onPress={() => router.canGoBack() ? router.back() : router.replace("/(tabs)/my-trips" as never)}>
          <Text style={styles.back}>‹ Back</Text>
        </PressableScale>}
        <PlannerBanner title="My Trips" detail="Pick up a plan in progress or reopen a saved itinerary." />
        {activePlan && tracking.tripId === activePlan.trip_id && <PressableScale style={[styles.cta, styles.mapAction]}
          onPress={() => router.push({ pathname: "/trip-companion", params: { trip: activePlan.trip_id } })}>
          <MapPin size={20} color={EDITORIAL.ink} />
          <Text style={styles.ctaText}>Return to trip map</Text>
        </PressableScale>}
        <TourAnchor id="plan" scroll={tourScroll}><PressableScale nativeID={inTabs ? tourTargets.plan : undefined} accessibilityRole="button" style={styles.cta} onPress={() => router.push("/state-selector")}>
          <Text style={styles.ctaText}>Plan a new trip</Text>
        </PressableScale></TourAnchor>
        {(localPlan || draft) && <Text accessibilityRole="header" style={styles.section}>In progress</Text>}
        {localPlan && (
          <TripCard destination={localPlan.destination} plan={localPlan} label="Open current itinerary" onPress={() => {
            setSavedPlan(localPlan);
            router.push("/itinerary");
          }} />
        )}
        {draft && (
          <TripCard destination={draft.destination} label="Continue planning" onPress={() => router.push({ pathname: "/trip-preferences", params: { resume: "1", draft: "1" } })} />
        )}
      </View>

      <Text accessibilityRole="header" style={[styles.section, styles.savedHeading]}>Saved trips</Text>

      {!isLoaded || loading ? (
        <ActivityIndicator color={EDITORIAL.marigold} style={{ marginTop: 40 }} />
      ) : !isSignedIn ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>{enabled ? "Sign in to see saved trips" : "Account trips are unavailable right now."}</Text>
          {enabled && <PressableScale
            style={styles.cta}
            onPress={() => router.push({ pathname: "/(auth)/login", params: { next: "/my-trips" } })}
          >
            <Text style={styles.ctaText}>Sign in</Text>
          </PressableScale>}
        </View>
      ) : error ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>{userMessage(error).text}</Text>
          <PressableScale style={styles.cta} onPress={refetch}>
            <Text style={styles.ctaText}>Retry</Text>
          </PressableScale>
        </View>
      ) : !data?.data.length ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>No saved trips yet</Text>
          <Text style={styles.emptySub}>
            Plan a trip while signed in and it will show up here.
          </Text>
        </View>
      ) : (
        <View style={styles.list}>
          {data.data.map((trip) => {
            const plan = trip.generatedItinerary;
            const destination =
              plan?.destination ??
              (trip.preferences &&
              typeof trip.preferences === "object" &&
              "destination" in trip.preferences
                ? String(
                    (trip.preferences as { destination?: string }).destination ??
                      "Trip"
                  )
                : "Trip");
            return (
              <TripCard
                key={trip.id}
                destination={destination} plan={plan ?? undefined}
                label={plan ? "Open saved itinerary" : "Itinerary unavailable"}
                onPress={plan ? () => router.push({ pathname: "/itinerary", params: { id: trip.id } }) : undefined}
              />
            );
          })}
        </View>
      )}
      </ScrollView>
    </SafeAreaView>
  );
}

function TripCard({ destination, plan, label, onPress }: {
  destination: string;
  plan?: TripPlan;
  label: string;
  onPress?: () => void;
}) {
  const stops = plan?.itinerary.days.flatMap((day) => day.stops ?? []) ?? [];
  const photo = stops.map((stop) => stop.place_id ? CURATED_BY_ID.get(stop.place_id) : undefined).find(Boolean);
  const preview = [...new Set(stops.map((stop) => stop.name))].slice(0, 3).join(" · ");
  return (
    <PressableScale disabled={!onPress} onPress={onPress} accessibilityLabel={`${destination} ${label}`} style={styles.card}>
      <Image source={photo?.image ?? require("../assets/images/aaroh-travel-poster.jpg")} contentFit="cover" style={StyleSheet.absoluteFill} />
      <LinearGradient colors={["#10193636", "#101936D9", "#101936"]} style={StyleSheet.absoluteFill} />
      {!!plan && <Text style={styles.duration}>{plan.itinerary.days.length} days</Text>}
      <Text style={styles.cardTitle}>{destination}</Text>
      {!!plan && <Text style={styles.cardMeta}>{plan.start_date} to {plan.end_date}</Text>}
      {!!preview && <Text style={styles.cardMeta}>{preview}</Text>}
      <View style={styles.cardAction}><Text style={styles.ctaText}>{label}</Text><ArrowUpRight color={EDITORIAL.ink} size={18} /></View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  mapAction: { flexDirection: "row", alignItems: "center", gap: 8 },
  container: { flex: 1, backgroundColor: EDITORIAL.deep },
  header: { paddingHorizontal: 18, paddingTop: 12, paddingBottom: 8, gap: 14 },
  section: { color: EDITORIAL.paper, fontFamily: FONT_FAMILY.displayBold, fontSize: 25 },
  savedHeading: { marginHorizontal: 18, marginTop: 22 },
  back: { color: EDITORIAL.marigold, fontSize: 16, fontWeight: "700", marginBottom: 12 },
  page: { width: "100%", maxWidth: 980, alignSelf: "center", paddingBottom: 36 },
  list: { padding: 22, paddingBottom: 80, gap: 12 },
  card: {
    backgroundColor: EDITORIAL.panel,
    borderRadius: 22,
    padding: 20,
    minHeight: 225,
    overflow: "hidden",
    justifyContent: "flex-end",
    alignItems: "flex-start",
    gap: 5,
    borderWidth: 2,
    borderColor: EDITORIAL.marigold,
  },
  cardTitle: { color: EDITORIAL.paper, fontSize: 32, fontFamily: FONT_FAMILY.displayBold },
  cardMeta: { color: EDITORIAL.paper, fontSize: 13 },
  duration: { color: EDITORIAL.ink, backgroundColor: EDITORIAL.teal, paddingHorizontal: 9, paddingVertical: 5, borderRadius: 7, fontFamily: FONT_FAMILY.sansBold },
  cardAction: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 5, padding: 10, backgroundColor: EDITORIAL.marigold, borderRadius: 9 },
  empty: { padding: 32, alignItems: "center" },
  emptyTitle: {
    color: "#F8FAFC",
    fontSize: 18,
    fontWeight: "700",
    textAlign: "center",
  },
  emptySub: {
    color: EDITORIAL.muted,
    marginTop: 8,
    textAlign: "center",
    lineHeight: 20,
  },
  cta: {
    marginTop: 18,
    backgroundColor: EDITORIAL.marigold,
    borderRadius: 24,
    paddingHorizontal: 22,
    paddingVertical: 12,
  },
  ctaText: { color: "#3A2708", fontWeight: "800" },
});
