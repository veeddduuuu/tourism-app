import React from "react";
import { ActivityIndicator, ImageBackground, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { router, type Href } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import { CloudRain, Luggage, MessageSquareText, Sparkles } from "lucide-react-native";

import PressableScale from "../../components/common/PressableScale";
import COLORS from "../../constants/colors";
import { CURATED_MEDIA } from "../../constants/curatedMedia";
import { FONT_FAMILY, FONT_SIZE } from "../../constants/typography";
import SPACING, { TOUCH_TARGET } from "../../constants/spacing";
import { useApiQuery } from "../../hooks/useApiQuery";
import { useAppAuth } from "../../providers/authContext";
import { getTripHistory, type SavedTrip } from "../../services/endpoints";
import { useAppStore } from "../../stores/appStore";

function tripTitle(trip: SavedTrip): string {
  const prefs = trip.preferences as { destination?: string } | null;
  return trip.generatedItinerary?.destination ?? prefs?.destination ?? "Trip";
}

/**
 * AI Plan tab: entry to the grounded trip planner plus the tools that work on
 * a plan (weather alternatives, chat editing) and the user's saved trips.
 */
export default function AiPlanScreen() {
  const { width } = useWindowDimensions();
  const { isLoaded, isSignedIn } = useAppAuth();
  const activePlan = useAppStore((s) => s.activePlan);
  const setSavedPlan = useAppStore((s) => s.setSavedPlan);

  const trips = useApiQuery(
    (signal) =>
      isSignedIn ? getTripHistory(1, 10, signal) : Promise.resolve(null),
    [isSignedIn]
  );

  const openTrip = (trip: SavedTrip) => {
    if (!trip.generatedItinerary) return;
    setSavedPlan(trip.generatedItinerary);
    router.push("/itinerary");
  };

  const tools: { title: string; blurb: string; href: Href; Icon: typeof CloudRain }[] = [
    {
      title: "Weather alternatives",
      blurb: "Indoor swaps for a rainy or very hot day. Nothing changes unless you choose.",
      href: "/rain-plan",
      Icon: CloudRain,
    },
    {
      title: "Edit by chat",
      blurb: "Change pace, budget or a day's theme in plain words.",
      href: "/trip-chat",
      Icon: MessageSquareText,
    },
  ];

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.heading} accessibilityRole="header">
          AI Plan
        </Text>

        <View style={[styles.hero, { minHeight: width >= 800 ? 470 : 480 }]}>
          <ImageBackground source={CURATED_MEDIA[1].image} resizeMode="cover" imageStyle={{width:'100%',height:'100%'}} style={StyleSheet.absoluteFill} />
          <LinearGradient colors={['#071523EE','#071523B0','#07152330']} start={{x:0,y:0.5}} end={{x:1,y:0.5}} style={StyleSheet.absoluteFill}/>
          <Text style={styles.eyebrow}>YOUR NEXT CHAPTER / AI TRIP PLANNER</Text>
          <Sparkles color={COLORS.gold} size={26} />
          <Text style={[styles.heroTitle, { fontSize: width >= 800 ? 46 : 32, lineHeight: width >= 800 ? 57 : 42 }]}>A little wonder.{'\n'}A journey of your own.</Text>
          <Text style={styles.heroBody}>
            Tell Aaroh where you want to go. Get a day-by-day journey with catalog-linked places, an estimated budget and weather context.
          </Text>
          <PressableScale
            style={styles.primaryBtn}
            onPress={() => {
              setSavedPlan(null);
              router.push("/state-selector");
            }}
            accessibilityRole="button"
            accessibilityLabel="Plan a new trip"
          >
            <Text style={styles.primaryText}>Plan a new trip</Text>
          </PressableScale>
          <PressableScale style={styles.secondaryBtn} onPress={() => router.push('/example-trip')} accessibilityRole="button" accessibilityLabel="View previously generated Jaipur example">
            <Text style={styles.secondaryText}>Explore a finished Jaipur example →</Text>
          </PressableScale>
          {activePlan ? (
            <PressableScale
              style={styles.secondaryBtn}
              onPress={() => {
                setSavedPlan(activePlan);
                router.push("/itinerary");
              }}
              accessibilityRole="button"
              accessibilityLabel={`Continue your ${activePlan.destination} plan`}
            >
              <Text style={styles.secondaryText}>
                Continue {activePlan.destination} plan
              </Text>
            </PressableScale>
          ) : null}
          <Text style={styles.photoCredit}>Photo: Donvikro · CC BY-SA 4.0 · Sources in Explore / Photo credits</Text>
        </View>
        <Text style={styles.note}>Live AI generation can take time. The example is a clearly dated earlier response. Costs and stays are estimates; verify them before travelling.</Text>

        <Text style={styles.section} accessibilityRole="header">
          Plan tools
        </Text>
        {tools.map(({ title, blurb, href, Icon }) => (
          <PressableScale
            key={title}
            style={[styles.row, !activePlan && styles.rowDisabled]}
            disabled={!activePlan}
            onPress={() => router.push(href)}
            accessibilityRole="button"
            accessibilityLabel={title}
            accessibilityHint={activePlan ? blurb : "Open or create a plan first"}
            accessibilityState={{ disabled: !activePlan }}
          >
            <Icon color={COLORS.primary} size={22} />
            <View style={styles.rowText}>
              <Text style={styles.rowTitle}>{title}</Text>
              <Text style={styles.rowBlurb}>{blurb}</Text>
            </View>
          </PressableScale>
        ))}
        {!activePlan ? (
          <Text style={styles.note}>Open or create a plan to use these tools.</Text>
        ) : null}

        <Text style={styles.section} accessibilityRole="header">
          Saved trips
        </Text>
        {!isLoaded || (isSignedIn && trips.loading) ? (
          <ActivityIndicator color={COLORS.primary} style={styles.spinner} />
        ) : !isSignedIn ? (
          <View style={styles.card}>
            <Text style={styles.cardText}>
              Sign in to save trips. Saved trips are private to your account.
            </Text>
            <PressableScale
              style={styles.inlineBtn}
              onPress={() => router.push("/(auth)/login")}
              accessibilityRole="button"
              accessibilityLabel="Sign in"
            >
              <Text style={styles.inlineBtnText}>Sign in</Text>
            </PressableScale>
          </View>
        ) : trips.error ? (
          <View style={styles.card}>
            <Text style={styles.cardText}>Couldn&apos;t load your trips.</Text>
            <PressableScale
              style={styles.inlineBtn}
              onPress={trips.refetch}
              accessibilityRole="button"
              accessibilityLabel="Retry loading trips"
            >
              <Text style={styles.inlineBtnText}>Retry</Text>
            </PressableScale>
          </View>
        ) : !trips.data?.data.length ? (
          <Text style={styles.note}>No saved trips yet. Plans you create while signed in appear here.</Text>
        ) : (
          <>
            {trips.data.data.map((trip) => (
              <PressableScale
                key={trip.id}
                style={styles.row}
                onPress={() => openTrip(trip)}
                accessibilityRole="button"
                accessibilityLabel={`Open trip to ${tripTitle(trip)}`}
              >
                <Luggage color={COLORS.gold} size={22} />
                <View style={styles.rowText}>
                  <Text style={styles.rowTitle}>{tripTitle(trip)}</Text>
                  <Text style={styles.rowBlurb}>
                    {[
                      trip.createdAt ? new Date(trip.createdAt).toLocaleDateString() : null,
                      trip.duration ? `${trip.duration} days` : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </Text>
                </View>
              </PressableScale>
            ))}
            {trips.data.total > trips.data.data.length ? (
              <PressableScale
                style={styles.inlineBtn}
                onPress={() => router.push("/trips")}
                accessibilityRole="button"
                accessibilityLabel="See all saved trips"
              >
                <Text style={styles.inlineBtnText}>See all trips</Text>
              </PressableScale>
            ) : null}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scroll: {
    paddingHorizontal: SPACING.lg - 4,
    paddingBottom: 120,
    width: '100%',
    maxWidth: 1200,
    alignSelf: 'center',
  },
  heading: {
    color: COLORS.text,
    fontFamily: FONT_FAMILY.display,
    fontSize: 34,
    marginTop: SPACING.sm,
    marginBottom: SPACING.md,
  },
  hero: {
    borderRadius: 22,
    padding: SPACING.lg - 4,
    gap: SPACING.sm + 2,
    overflow: 'hidden',
    justifyContent: 'center',
    marginBottom: 14,
  },
  eyebrow: {color:'#EBC687',fontFamily:FONT_FAMILY.sansBold,fontSize:11,letterSpacing:1.5},
  photoCredit: {color:'#CCCFD2',fontSize:10,marginTop:10},
  heroTitle: {
    color: COLORS.text,
    fontFamily: FONT_FAMILY.display,
    fontSize: FONT_SIZE.heading,
  },
  heroBody: {
    color: "rgba(250,247,242,0.85)",
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.body,
    lineHeight: 22,
    maxWidth: 540,
  },
  primaryBtn: {
    marginTop: SPACING.sm,
    minHeight: TOUCH_TARGET + 4,
    borderRadius: 14,
    backgroundColor: COLORS.primaryStrong,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: SPACING.md,
    alignSelf: 'flex-start',
  },
  primaryText: {
    color: COLORS.white,
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: FONT_SIZE.subHeading,
  },
  secondaryBtn: {
    minHeight: TOUCH_TARGET,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(250,247,242,0.35)",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: SPACING.md,
    alignSelf: 'flex-start',
    backgroundColor: '#06152380',
  },
  secondaryText: {
    color: COLORS.text,
    fontFamily: FONT_FAMILY.sansSemiBold,
    fontSize: FONT_SIZE.body,
  },
  section: {
    marginTop: SPACING.lg + 4,
    marginBottom: SPACING.sm + 4,
    color: COLORS.text,
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: FONT_SIZE.subHeading,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.md - 2,
    minHeight: TOUCH_TARGET + 12,
    padding: SPACING.md - 2,
    marginBottom: SPACING.sm + 2,
    borderRadius: 16,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.borderSoft,
  },
  rowDisabled: {
    opacity: 0.5,
  },
  rowText: {
    flex: 1,
  },
  rowTitle: {
    color: COLORS.text,
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: FONT_SIZE.body,
  },
  rowBlurb: {
    marginTop: 2,
    color: COLORS.subtitle,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.caption,
    lineHeight: 18,
  },
  note: {
    color: COLORS.subtitle,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.caption,
    lineHeight: 19,
  },
  card: {
    padding: SPACING.md,
    borderRadius: 16,
    backgroundColor: COLORS.card,
    gap: SPACING.sm + 4,
  },
  cardText: {
    color: COLORS.text,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.body,
    lineHeight: 21,
  },
  inlineBtn: {
    alignSelf: "flex-start",
    minHeight: TOUCH_TARGET,
    paddingHorizontal: SPACING.md + 2,
    borderRadius: 12,
    backgroundColor: "rgba(232,88,26,0.16)",
    borderWidth: 1,
    borderColor: "rgba(232,88,26,0.45)",
    justifyContent: "center",
  },
  inlineBtnText: {
    color: COLORS.primary,
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: FONT_SIZE.body,
  },
  spinner: {
    marginTop: SPACING.lg,
  },
});
