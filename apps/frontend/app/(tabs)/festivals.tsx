import Text from "@/components/common/ReadableText";
import { editorialStyles } from "../../constants/editorialStyles";
import React, { useMemo, useState } from "react";
import { FlatList, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { ChevronLeft } from "lucide-react-native";

import { Action } from "../../components/common/JourneyScreen";
import FestivalCard from "../../components/cards/FestivalCard";
import PressableScale from "../../components/common/PressableScale";
import MonthSelector from "../../components/festivals/MonthSelector";
import StatusMessage, { apiErrorText } from "../../components/festivals/StatusMessage";
import {
  durationLabel,
  festivalImage,
  monthName,
  regionLabel,
} from "../../components/festivals/festivalFormat";
import COLORS from "../../constants/colors";
import SPACING, { TOUCH_TARGET } from "../../constants/spacing";
import { FONT_FAMILY, FONT_SIZE } from "../../constants/typography";
import { getFestivals, type Festival } from "../../services/endpoints";
import { useApiQuery } from "../../hooks/useApiQuery";

const LIMIT = 50;

function toCard(f: Festival) {
  return {
    id: f.id,
    name: f.name,
    state: regionLabel(f),
    month: monthName(f.month) ?? "",
    duration: durationLabel(f.durationDays) ?? undefined,
    description: f.description ?? "",
    image: { uri: festivalImage(f.name) },
  };
}

// Calendar order: by month (unknown months last), then by name.
function byMonthThenName(a: Festival, b: Festival) {
  return (a.month ?? 13) - (b.month ?? 13) || a.name.localeCompare(b.name);
}

function goBack() {
  if (router.canGoBack()) router.back();
  else router.navigate("/explore");
}

/**
 * Festival calendar (§5.8). The catalog stores the month a festival usually
 * falls in, not exact dates, so the calendar is month-based and every card
 * says "During {Month}" instead of a made-up day.
 */
export default function FestivalsScreen() {
  const params = useLocalSearchParams<{state?:string}>();
  const state = typeof params.state === 'string' ? params.state : undefined;
  // Default to the current month; null means every month.
  const [month, setMonth] = useState<number | null>(() => state ? null : new Date().getMonth() + 1);

  const { data, loading, error, refetch } = useApiQuery(
    (signal) => getFestivals({ month: month ?? undefined, state, limit: LIMIT }, signal),
    [month, state]
  );

  const items = useMemo(
    () => {
      // Legacy seed rows can repeat a curated national celebration. Group only
      // identical names and regions in this view, keeping all database rows.
      const unique = new Map<string, Festival>();
      for (const festival of data?.items ?? []) {
        const key = `${festival.name.trim().toLowerCase()}|${festival.stateId ?? 'national'}`;
        const prior = unique.get(key);
        if (!prior || (festival.description?.length ?? 0) > (prior.description?.length ?? 0)) unique.set(key, festival);
      }
      return [...unique.values()].sort(byMonthThenName).map(toCard);
    },
    [data]
  );

  const selectedName = monthName(month);
  const ready = !loading && !error;
  const total = data?.total ?? 0;

  const summary = !ready || !items.length
    ? null
    : total > (data?.items.length ?? 0)
      ? `${items.length} celebrations from ${data?.items.length} of ${total} catalog records`
      : total > items.length ? `${items.length} celebrations · ${total} catalog records (repeated entries grouped)`
      : `${items.length} ${items.length === 1 ? "festival" : "festivals"}`;

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <FlatList
        data={ready ? items : []}
        keyExtractor={(item) => String(item.id)}
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => <FestivalCard item={item} />}
        ListHeaderComponent={
          <>
            <PressableScale
              haptic={false}
              style={styles.back}
              onPress={goBack}
              accessibilityRole="button"
              accessibilityLabel="Go back"
              hitSlop={8}
            >
              <ChevronLeft color={COLORS.text} size={22} />
              <Text style={styles.backText}>Back</Text>
            </PressableScale>

            <View style={[editorialStyles.masthead, { marginBottom: 16 }]}>
              <Text style={editorialStyles.mastheadTitle} accessibilityRole="header">
                Cultural calendar
              </Text>
              <Text style={editorialStyles.mastheadCopy}>
                Exact dates shift from year to year, so each festival is listed under
                the month it usually falls in.
              </Text>
            </View>

            {state ? <View style={{marginVertical:12,gap:8}}><Text style={styles.subheading}>Regional festivals: {state}</Text><Action title="Show all regions" onPress={() => router.replace('/(tabs)/festivals')} /></View> : null}
            <Text style={styles.subheading}>
              Open a festival to save a reminder to your account. Check reminders here as push notifications are unavailable.
            </Text>
            <Action title="My festival reminders" onPress={() => router.push("/reminders")} />
            <MonthSelector value={month} onChange={setMonth} />

            <View style={styles.sectionRow}>
              <Text style={styles.section} accessibilityRole="header">
                {selectedName ? `During ${selectedName}` : "All months"}
              </Text>
              {summary ? <Text style={styles.count}>{summary}</Text> : null}
            </View>
          </>
        }
        ListEmptyComponent={
          loading ? (
            <StatusMessage loading title="Loading festivals…" />
          ) : error ? (
            <StatusMessage
              title="Couldn’t load festivals"
              body={apiErrorText(error, "Something went wrong on our side.")}
              actionLabel="Retry"
              onAction={refetch}
            />
          ) : (
            <StatusMessage
              title={
                selectedName
                  ? `No festivals listed for ${selectedName} yet`
                  : "No festivals listed yet"
              }
              body={selectedName ? "Try another month, or browse the whole year." : undefined}
              actionLabel={month !== null ? "See all months" : undefined}
              onAction={month !== null ? () => setMonth(null) : undefined}
            />
          )
        }
        contentContainerStyle={styles.list}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  list: {
    paddingHorizontal: 20,
    paddingBottom: 120,
  },
  back: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    minHeight: TOUCH_TARGET,
    paddingRight: SPACING.sm,
    marginLeft: -6,
  },
  backText: {
    color: COLORS.text,
    fontFamily: FONT_FAMILY.sansSemiBold,
    fontSize: FONT_SIZE.body,
  },
  subheading: {
    marginTop: 8,
    marginBottom: 18,
    color: COLORS.subtitle,
    fontSize: FONT_SIZE.body,
    ...editorialStyles.subtitle,
  },
  sectionRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: SPACING.sm,
    marginTop: 20,
    marginBottom: 14,
  },
  section: {
    color: COLORS.accent,
    fontFamily: FONT_FAMILY.sansExtraBold,
    fontSize: FONT_SIZE.subHeading,
  },
  count: {
    color: COLORS.subtitle,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.caption,
  },
});
