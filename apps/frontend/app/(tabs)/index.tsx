import { useRef as useScrollRef } from "react";
import { TourAnchor, GetStartedCard } from "../../components/tour/Guidance";
import { Image } from "expo-image";
import { useIsFocused } from "@react-navigation/native";
import { router, type Href } from "expo-router";
import { ArrowRight, BookOpen, ChevronRight, MessageCircle } from "lucide-react-native";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Button from "../../components/common/Button";
import PressableScale from "../../components/common/PressableScale";
import Text from "../../components/common/ReadableText";
import AppHeader from "../../components/home/AppHeader";
import GlassSearch from "../../components/home/GlassSearch";
import { GUIDE as G } from "../../constants/colors";
import { CURATED_MEDIA } from "../../constants/curatedMedia";
import { typeStyles } from "../../constants/typography";
import { useApiQuery } from "../../hooks/useApiQuery";
import { getTripHistory } from "../../services/endpoints/trip";
import { useTripVisits } from "../../hooks/useTripVisits";
import { homeAction } from "../../lib/homeAction";
import { indiaDate, nextTripStop } from "../../lib/tripCompanion";
import { useAppAuth } from "../../providers/authContext";
import { useTripTracking } from "../../providers/TripTrackingProvider";
import type { TripPlan } from "../../services/contracts";
import { useAppStore } from "../../stores/appStore";

const previews = [
  { title: "Taj Mahal", category: "Agra", image: CURATED_MEDIA[0].image, href: `/destination/${CURATED_MEDIA[0].id}` },
  { title: "Festivals", category: "Calendar", image: require("../../assets/images/festivals/ganesh.jpg"), href: "/festivals" },
  { title: "Local dishes", category: "Food & recipes", image: require("../../assets/images/misal.jpg"), href: "/food" },
  { title: "History", category: "Through time", image: require("../../assets/images/history/ajanta.jpg"), href: "/history" },
] as const;

function TripAction({ title, detail, label, href, beforeOpen }: {
  title: string; detail: string; label: string; href: Href; beforeOpen?: () => void;
}) {
  return (
    <View style={s.trip}>
      <View style={s.tripIntro}>
        <View style={[s.copy, { minWidth: 156 }]}>
          <Text accessibilityRole="header" style={s.heading}>{title}</Text>
          <Text style={s.detail}>{detail}</Text>
        </View>
        <Image source={require("../../assets/images/aaroh-travel-poster.jpg")} style={s.art} contentFit="cover" />
      </View>
      <Button title={label} icon={<ArrowRight color={G.inverse} size={20} />} onPress={() => { beforeOpen?.(); router.push(href); }} />
    </View>
  );
}

function CurrentTrip({ plan, today, savedId }: { plan: TripPlan; today: string; savedId?: string }) {
  const setActivePlan = useAppStore(state => state.setActivePlan);
  const progress = useTripVisits(plan.trip_id);
  const next = progress.ready && nextTripStop(plan.itinerary.days, progress.visits, today);
  return <TripAction title={next ? next.name : plan.destination}
    detail={next ? `Next stop · ${next.date === today ? "Today" : next.date}` : "Your route and daily stops"}
    label={next ? "View next stop" : "Open Trip Companion"}
    beforeOpen={savedId ? () => setActivePlan({ ...plan, saved_trip_id: savedId }) : undefined}
    href={{ pathname: "/trip-companion", params: { trip: plan.trip_id, day: next ? next.date : today } }} />;
}

function NextAction() {
  const { userId } = useAppAuth();
  return <NextActionForUser key={userId ?? "guest"} />;
}

function NextActionForUser() {
  const focused = useIsFocused();
  const { isSignedIn } = useAppAuth();
  const active = useAppStore(state => state.activePlan);
  const draft = useAppStore(state => state.plannerDraft ?? (!state.activePlan ? state.tripPrefs : null));
  const { journey } = useTripTracking();
  const today = indiaDate();
  // Only surface private plans confirmed by the current account.
  const history = useApiQuery(signal => isSignedIn && focused && (!active || active.saved_trip_id || active.end_date < today)
    ? getTripHistory(1, 30, signal) : Promise.resolve(null), [isSignedIn, focused, active, today]);
  const saved = history.data?.data.find(row => row.id === active?.saved_trip_id);
  const plan = active?.saved_trip_id && !saved ? null : active;
  const current = history.data?.data.find(row => row.generatedItinerary &&
    row.generatedItinerary.start_date <= today && today <= row.generatedItinerary.end_date);
  const action = homeAction(plan && journey?.id===plan.trip_id && journey.ended ? null : plan, draft, today, !!plan && journey?.id === plan.trip_id && !journey.ended);
  if (current?.generatedItinerary && !(journey?.ended && journey.id===current.generatedItinerary.trip_id) && action.kind !== "active") {
    return <CurrentTrip key={String(focused)} plan={current.generatedItinerary} today={today} savedId={current.id} />;
  }
  switch (action.kind) {
    case "active":
      return <CurrentTrip key={String(focused)} plan={action.plan} today={today} />;
    case "draft":
      return <TripAction title={action.draft.destination} detail="Your trip draft" label="Continue planning"
        href={{ pathname: "/trip-preferences", params: { resume: "1", draft: "1" } }} />;
    case "upcoming":
      return <TripAction title={action.plan.destination} detail={`Starts ${action.plan.start_date}`}
        label="Open Trip Companion" href={{ pathname: "/trip-companion", params: { trip: action.plan.trip_id, day: action.plan.start_date } }} />;
    case "new":
      return <TripAction title="Where to next?" detail="Choose a destination, dates and budget."
        label="Plan a trip" href="/state-selector" />;
  }
}

export default function HomeScreen() {
  const tourScroll = useScrollRef<ScrollView>(null);
  return (
    <SafeAreaView style={s.screen} edges={["top", "left", "right"]}>
      <ScrollView ref={tourScroll} contentContainerStyle={s.page}>
        <View style={s.top}>
          <AppHeader />
          <TourAnchor id="search" scroll={tourScroll}><GlassSearch /></TourAnchor>
        </View>
        {/* Refresh recorded visits when returning from the map. Keep the scroll view mounted. */}
        <NextAction />
        <PressableScale accessibilityLabel="Ask Bharat about Rajasthan traditions in English"
          style={s.link} onPress={() => router.push("/ask-bharat")}>
          <MessageCircle color={G.emphasis} size={24} />
          <View style={s.copy}>
            <Text style={s.label}>Ask Bharat</Text>
            <Text style={s.detail}>Ask about Teej or Kalbelia in English.</Text>
          </View>
          <ChevronRight color={G.action} size={20} />
        </PressableScale>
        <GetStartedCard />
        <View style={s.top}>
          <View style={s.section}>
            <Text accessibilityRole="header" style={s.heading}>Explore destinations</Text>
            <PressableScale style={s.all} accessibilityLabel="Explore India" onPress={() => router.navigate("/explore")}>
              <Text style={s.action}>See all</Text>
            </PressableScale>
          </View>
          <View style={s.grid}>
            {previews.map(item => (
              <PressableScale key={item.title} accessibilityLabel={item.title}
                style={s.preview} onPress={() => router.push(item.href as Href)}>
                <Image source={item.image} style={s.image} contentFit="cover" />
                <Text style={s.caption}>{item.category}</Text>
                <Text style={s.label}>{item.title}</Text>
              </PressableScale>
            ))}
          </View>
        </View>
        <PressableScale style={s.link} onPress={() => router.push("/showcase")}>
          <BookOpen color={G.action} size={22} />
          <Text style={[s.label, s.copy]}>Feature guide</Text>
          <ChevronRight color={G.action} size={20} />
        </PressableScale>
        <PressableScale style={s.all} onPress={() => router.push("/credits")}>
          <Text style={s.action}>Photo credits</Text>
        </PressableScale>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: G.canvas },
  page: { flexGrow: 1, maxWidth: 960, width: "100%", alignSelf: "center", padding: 16, paddingTop: 8, gap: 20 },
  top: { gap: 12 },
  trip: { gap: 16, padding: 16, borderRadius: 20, backgroundColor: G.subtle },
  tripIntro: { flexDirection: "row", alignItems: "center", gap: 12, flexWrap: "wrap" },
  copy: { flex: 1, gap: 4 },
  art: { width: "32%", maxWidth: 180, aspectRatio: 1.3, borderRadius: 16 },
  heading: { ...typeStyles.section, color: G.text, flexShrink: 1 },
  detail: { ...typeStyles.secondary, color: G.secondary },
  label: { ...typeStyles.action, color: G.text },
  action: { ...typeStyles.action, color: G.action },
  link: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: G.surface, padding: 16, borderRadius: 16 },
  section: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" },
  all: { alignSelf: "flex-start", justifyContent: "center" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  preview: { flexBasis: 136, flexGrow: 1, gap: 4 },
  image: { width: "100%", aspectRatio: 1.6, backgroundColor: G.subtle, borderRadius: 16 },
  caption: { ...typeStyles.secondary, color: G.emphasis, marginTop: 4 },
});
