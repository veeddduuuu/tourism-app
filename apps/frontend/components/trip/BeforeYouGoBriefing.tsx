import { useMemo } from "react";
import { Linking, StyleSheet, View } from "react-native";
import { router } from "expo-router";
import { Image } from "expo-image";

import Text from "../common/ReadableText";
import { DeskButton, desk } from "./PlanningDesk";
import { GUIDE as G } from "../../constants/colors";
import { CURATED_BY_ID } from "../../constants/curatedMedia";
import { useApiQuery } from "../../hooks/useApiQuery";
import { getPlaceHub } from "../../services/endpoints/placeHub";
import type { Place, TripPlan } from "../../services/contracts";
import { cityForDay } from "../../lib/itineraryStops";
import { buildBeforeYouGoBriefing } from "../../lib/tripBriefing";

export default function BeforeYouGoBriefing({
  plan,
  dayIndex = 0,
  catalog,
}: {
  plan: TripPlan;
  dayIndex?: number;
  catalog: Map<string, Place>;
}) {
  const day = plan.itinerary.days[dayIndex] ?? plan.itinerary.days[0];
  const city = day ? cityForDay(day, plan.destination) : plan.destination;

  const hub = useApiQuery(
    (signal) =>
      getPlaceHub(
        {
          city,
          destination: plan.destination,
          date: day?.date,
        },
        signal,
      ),
    [city, plan.destination, day?.date],
  );

  const briefing = useMemo(
    () =>
      buildBeforeYouGoBriefing({
        plan,
        dayIndex,
        catalogPlaces: catalog,
        placeHub: hub.data,
        curatedById: CURATED_BY_ID,
      }),
    [plan, dayIndex, catalog, hub.data],
  );

  const openExternal = (url?: string) => {
    if (!url || !/^https?:\/\//i.test(url)) return;
    void Linking.openURL(url).catch(() => {});
  };

  return (
    <View style={styles.stack}>
      <View style={desk.surface}>
        <Text style={styles.kicker}>Before you go · {briefing.city}</Text>
        <Text accessibilityRole="header" style={styles.title}>
          Trip briefing
        </Text>
        <Text style={desk.note}>
          Quick phrases, customs, a local story, dish, photo idea and practical advice for{" "}
          {briefing.date}. Unverified details are marked clearly.
        </Text>
      </View>

      <View style={desk.surface}>
        <Text accessibilityRole="header" style={desk.label}>
          Useful phrases ({briefing.phrases.length})
        </Text>
        <Text style={desk.note}>{briefing.phraseSource}</Text>
        {briefing.phrases.map((phrase) => (
          <View key={phrase.id} style={styles.phraseRow}>
            <Text style={desk.label}>{phrase.en}</Text>
            <Text style={desk.text}>
              {phrase.hi} · {phrase.translit}
            </Text>
          </View>
        ))}
        <DeskButton
          quiet
          title="Open Translate & phrasebook"
          onPress={() => router.push("/(tabs)/translate" as never)}
        />
      </View>

      <View style={desk.surface}>
        <Text accessibilityRole="header" style={desk.label}>
          Local customs ({briefing.customs.length})
        </Text>
        {briefing.customs.length > 0 ? (
          briefing.customs.map((custom, idx) => (
            <View key={idx} style={styles.block}>
              <Text style={desk.label}>{custom.title}</Text>
              <Text style={desk.text}>{custom.detail}</Text>
              <Text style={desk.note}>
                {custom.provenance}
                {custom.verified ? " · Verified" : " · Confirm locally"}
              </Text>
            </View>
          ))
        ) : (
          <Text style={desk.note}>
            No destination-specific customs are recorded in the catalog for {briefing.city}. Ask
            Bharat for reviewed local questions.
          </Text>
        )}
        <DeskButton
          quiet
          title="Ask Bharat about local customs"
          onPress={() =>
            router.push({ pathname: "/ask-bharat", params: { city: briefing.city } } as never)
          }
        />
      </View>

      <View style={desk.surface}>
        <Text accessibilityRole="header" style={desk.label}>
          A local story
        </Text>
        {briefing.story ? (
          <>
            <Text style={desk.label}>{briefing.story.title}</Text>
            <Text style={desk.text}>{briefing.story.excerpt}</Text>
            <Text style={desk.note}>{briefing.story.sourceLabel}</Text>
            {briefing.story.sourceUrl ? (
              <Text
                accessibilityRole="link"
                style={styles.link}
                onPress={() => openExternal(briefing.story?.sourceUrl)}
              >
                Open source
              </Text>
            ) : null}
          </>
        ) : (
          <Text style={desk.note}>
            {hub.loading
              ? "Loading local story…"
              : `No sourced story loaded yet for ${briefing.city}.`}
          </Text>
        )}
        <DeskButton
          quiet
          title={`Explore ${briefing.city} stories`}
          onPress={() =>
            router.push({
              pathname: "/place-hub",
              params: { city: briefing.city, destination: plan.destination, date: briefing.date },
            } as never)
          }
        />
      </View>

      <View style={desk.surface}>
        <Text accessibilityRole="header" style={desk.label}>
          Dish to try
        </Text>
        {briefing.dish ? (
          <>
            <Text style={desk.label}>
              {briefing.dish.name}
              {briefing.dish.category ? ` · ${briefing.dish.category}` : ""}
            </Text>
            <Text style={desk.text}>{briefing.dish.description}</Text>
            <Text style={desk.note}>{briefing.dish.provenance}</Text>
            {briefing.dish.id ? (
              <DeskButton
                quiet
                title="Open dish details"
                onPress={() =>
                  router.push({ pathname: "/food/[id]", params: { id: briefing.dish!.id! } } as never)
                }
              />
            ) : null}
          </>
        ) : (
          <Text style={desk.note}>
            No regional dish linked yet. Browse local food in Nearby food or Food guide.
          </Text>
        )}
      </View>

      <View style={desk.surface}>
        <Text accessibilityRole="header" style={desk.label}>
          Photo suggestion
        </Text>
        {briefing.photoSuggestion ? (
          <>
            {briefing.photoSuggestion.image ? (
              <Image
                source={briefing.photoSuggestion.image as never}
                accessibilityLabel={briefing.photoSuggestion.placeName}
                style={styles.photo}
                contentFit="cover"
              />
            ) : null}
            <Text style={desk.label}>{briefing.photoSuggestion.placeName}</Text>
            <Text style={desk.text}>{briefing.photoSuggestion.note}</Text>
            {briefing.photoSuggestion.credit ? (
              <Text
                accessibilityRole={briefing.photoSuggestion.sourceUrl ? "link" : "text"}
                style={desk.note}
                onPress={() => openExternal(briefing.photoSuggestion?.sourceUrl)}
              >
                Photo: {briefing.photoSuggestion.credit}
              </Text>
            ) : null}
          </>
        ) : (
          <Text style={desk.note}>Add a catalog stop to see photo timing notes.</Text>
        )}
      </View>

      <View style={desk.surface}>
        <Text accessibilityRole="header" style={desk.label}>
          Practical tip
        </Text>
        {briefing.practicalTip ? (
          <>
            <Text style={desk.text}>{briefing.practicalTip.text}</Text>
            <Text style={desk.note}>Source: {briefing.practicalTip.source}</Text>
          </>
        ) : (
          <Text style={desk.note}>
            Confirm local opening hours, transport timetables and weather before leaving.
          </Text>
        )}
        {plan.saved_trip_id ? (
          <DeskButton
            quiet
            title="Open Potli packing list"
            onPress={() => router.push(`/packing-list/${plan.saved_trip_id}` as never)}
          />
        ) : (
          <Text style={desk.note}>
            Save your trip to generate a Potli packing list tailored to these stops and cultural notes.
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 10 },
  kicker: { ...desk.note, color: G.action },
  title: { ...desk.label, fontSize: 20, lineHeight: 26 },
  phraseRow: { paddingVertical: 6, borderTopWidth: 1, borderColor: G.line, gap: 2 },
  block: { paddingVertical: 4, gap: 3 },
  photo: { width: "100%", height: 140, borderRadius: 10 },
  link: { ...desk.note, color: G.action, textDecorationLine: "underline", paddingVertical: 4 },
});
