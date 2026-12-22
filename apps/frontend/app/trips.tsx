import { useAppLanguage } from "../providers/AppLanguageProvider";
import { useTripVisits } from '../hooks/useTripVisits';
import { nextTripStop, indiaDate } from '../lib/tripCompanion';
import { TourAnchor } from "../components/tour/Guidance";
import { userMessage } from "../services/userMessage";
import { tourTargets } from "../constants/navigation";
import { GUIDE as G } from "../constants/colors";
import React from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { router } from "expo-router";
import { Image } from "expo-image";
import { ArrowLeft, ArrowUpRight, MapPin } from "lucide-react-native";
import { FONT_FAMILY } from "../constants/typography";
import { CURATED_BY_ID } from "../constants/curatedMedia";
import type { TripPlan } from "../services/contracts";
import { useIsFocused } from "@react-navigation/native";
import { SafeAreaView } from "react-native-safe-area-context";

import PressableScale from "../components/common/PressableScale";
import Text from "../components/common/ReadableText";
import GuideCompanion from "../components/guide/GuideCompanion";
import { desk } from "../components/trip/PlanningDesk";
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
  const { t, direction } = useAppLanguage();
  const tourScroll = React.useRef<ScrollView>(null);
  const { isSignedIn, isLoaded, enabled } = useAppAuth();
  const isFocused = useIsFocused();
  const activePlan = useAppStore((state) => state.activePlan);
  const { journey } = useTripTracking();
  const visits = useTripVisits(activePlan?.trip_id ?? "");
  const next = activePlan && visits.ready && nextTripStop(activePlan.itinerary.days, visits.visits, indiaDate());
  const draft = useAppStore(state => state.plannerDraft ?? (!state.activePlan ? state.tripPrefs : null));
  const setSavedPlan = useAppStore((state) => state.setSavedPlan);
  const localPlan = activePlan?.saved_trip_id ? null : activePlan;


  const { data, loading, error, refetch } = useApiQuery(
    (signal) => isLoaded && isSignedIn && isFocused ? getTripHistory(1, 30, signal) : Promise.resolve(null),
    [isLoaded, isSignedIn, isFocused]
  );

  return (
    <SafeAreaView style={[styles.container, { direction }]} edges={["top"]}>
      <ScrollView ref={tourScroll} contentContainerStyle={styles.page}>
      <View style={styles.header}>
        {!inTabs && <PressableScale accessibilityLabel={t("back")} style={{ alignSelf: "flex-start", justifyContent: "center", alignItems: "center" }} onPress={() => router.canGoBack() ? router.back() : router.replace("/(tabs)/my-trips" as never)}>
          <ArrowLeft size={20} color={G.action} />
        </PressableScale>}
        <Text accessibilityRole="header" style={desk.title}>{t("screenMyTrips2")}</Text>
        {activePlan && journey?.id === activePlan.trip_id && !journey.ended && <PressableScale style={[styles.cta, styles.mapAction]}
          onPress={() => router.push({ pathname: "/trip-companion", params: { trip: activePlan.trip_id, day: journey.date } })}>
          <MapPin size={20} color={G.inverse} />
          <Text style={styles.ctaText}>{t("screenOpenTripCompanion")}{next ? `\n${t("screenNextStop")} · ${next.name}` : ""}</Text>
        </PressableScale>}
        <TourAnchor id="plan" scroll={tourScroll}><PressableScale nativeID={inTabs ? tourTargets.plan : undefined} accessibilityRole="button" style={styles.cta} onPress={() => router.push("/state-selector")}>
          <Text style={styles.ctaText}>{t("screenPlanANewTrip")}</Text>
        </PressableScale></TourAnchor>
        <PressableScale accessibilityRole="button" style={styles.quietBtn} onPress={() => router.push("/guide-selector")}>
          <Text style={styles.quietBtnText}>{t("screenGuideTipPreferences")}</Text>
        </PressableScale>
        {(localPlan || draft) && <Text accessibilityRole="header" style={styles.section}>{t("screenInProgress")}</Text>}
        {localPlan && (
          <TripCard destination={localPlan.destination} plan={localPlan} label={t("screenOpenCurrentItinerary")} onPress={() => {
            setSavedPlan(localPlan);
            router.push("/itinerary");
          }} />
        )}
        {draft && (
          <TripCard destination={draft.destination || t("screenTripDraft")} label={t("screenContinuePlanning")} onPress={() => router.push({ pathname: "/trip-preferences", params: { resume: "1", draft: "1" } })} />
        )}
      </View>

      <Text accessibilityRole="header" style={[styles.section, styles.savedHeading]}>{t("screenSavedTrips")}</Text>

      {!isLoaded || loading ? (
        <ActivityIndicator color={G.action} style={{ marginTop: 40 }} />
      ) : !isSignedIn ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>{enabled ? t("screenSignInToSeeSavedTrips") : t("screenAccountTripsAreUnavailableRightNow")}</Text>
          {enabled && <PressableScale
            style={styles.cta}
            onPress={() => router.push({ pathname: "/(auth)/login", params: { next: "/my-trips" } })}
          >
            <Text style={styles.ctaText}>{t("signIn")}</Text>
          </PressableScale>}
        </View>
      ) : error ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>{t(`error_${userMessage(error).kind}`)}</Text>
          <PressableScale style={styles.cta} onPress={refetch}>
            <Text style={styles.ctaText}>{t("retry")}</Text>
          </PressableScale>
        </View>
      ) : !data?.data.length ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>{t("screenNoSavedTripsYet")}</Text>
          <Text style={styles.emptySub}>
            {t("screenPlanATripWhileSignedInAnd")}</Text>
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
                      t("screenTrip")
                  )
                : t("screenTrip"));
            return (
              <TripCard
                key={trip.id}
                destination={destination} plan={plan ?? undefined}
                label={plan ? t("screenOpenSavedItinerary") : t("screenItineraryUnavailable")}
                onPress={plan ? () => router.push({ pathname: "/itinerary", params: { id: trip.id } }) : undefined}
              />
            );
          })}
        </View>
      )}
      </ScrollView>
      <GuideCompanion
        tripStage={
          activePlan
            ? journey?.id === activePlan.trip_id
              ? journey.ended
                ? "completed"
                : "active"
              : "upcoming"
            : "no_trip"
        }
        destination={activePlan?.destination ?? null}
        savedTripId={activePlan?.saved_trip_id ?? null}
      />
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
      {!!photo && <Image source={photo.image} contentFit="cover" style={styles.thumbnail} />}
      <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
        <Text style={styles.cardTitle}>{destination}</Text>
        {!!plan && <Text style={desk.note}>{plan.start_date} – {plan.end_date} · {plan.itinerary.days.length} days</Text>}
        {!!preview && <Text style={desk.note}>{preview}</Text>}
        <Text style={[desk.label, { color: G.action }]}>{label}</Text>
      </View>
      {!!onPress && <ArrowUpRight color={G.action} size={20} />}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  mapAction: { flexDirection: "row", alignItems: "center", gap: 8 },
  container: { flex: 1, backgroundColor: G.canvas },
  header: { gap: 12 },
  section: { color: G.text, fontFamily: FONT_FAMILY.sansBold, fontSize: 19 },
  savedHeading: { marginTop: 6 },
  page: { width: "100%", maxWidth: 720, alignSelf: "center", padding: 16, paddingBottom: 40, gap: 12 },
  list: { gap: 12 },
  card: { backgroundColor: G.surface, borderColor: G.line, borderWidth: 1, borderRadius: 14, padding: 12,
    flexDirection: "row", alignItems: "center", gap: 12 },
  thumbnail: { width: 55, height: 66, borderRadius: 8 },
  cardTitle: { color: G.text, fontSize: 20, fontFamily: FONT_FAMILY.sansBold },
  empty: { ...desk.surface, alignItems: "flex-start" },
  emptyTitle: { ...desk.label },
  emptySub: { ...desk.note },
  cta: { backgroundColor: G.action, borderRadius: 14, minHeight: 52, justifyContent: "center", alignItems: "center",
    paddingHorizontal: 14, paddingVertical: 8 },
  ctaText: { ...desk.label, color: G.inverse, flexShrink: 1 },
  quietBtn: { backgroundColor: G.surface, borderColor: G.edge, borderWidth: 1, borderRadius: 12, minHeight: 46,
    justifyContent: "center", alignItems: "center", paddingHorizontal: 14, paddingVertical: 8 },
  quietBtnText: { ...desk.label, color: G.action, flexShrink: 1 },
});
