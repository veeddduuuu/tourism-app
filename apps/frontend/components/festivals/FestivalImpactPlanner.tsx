import { useMemo, useState } from "react";
import { StyleSheet, TextInput, View } from "react-native";
import { router } from "expo-router";
import { GUIDE as G } from "../../constants/colors";
import { typeStyles } from "../../constants/typography";
import {
  computeTripRevision,
  writePendingCalendarProposal,
} from "../../lib/calendarProposal";
import type { CalendarProposal as PlannerCalendarProposal, Festival } from "../../services/contracts";
import { useAppStore } from "../../stores/appStore";
import { Action, guideStyles as s } from "../common/JourneyScreen";
import Text from "../common/ReadableText";
import { Choice, styles as cultureStyles } from "../discovery/CultureControls";
import {
  buildCalendarProposal,
  parseIsoDate,
  visitWindowFromTrip,
  type TravellerChoice,
  type VisitWindowInput,
} from "./festivalImpact";

interface Props {
  festival: Festival;
  initialStart?: string;
  initialEnd?: string;
  initialCity?: string;
  initialState?: string;
}

const CHOICE_OPTIONS: { key: TravellerChoice; label: string }[] = [
  { key: "include_celebration", label: "Include celebration" },
  { key: "avoid_affected_areas", label: "Avoid affected areas" },
  { key: "keep_current_plan", label: "Keep current plan" },
];

function defaultWindowForFestival(festival: Festival): { start: string; end: string } {
  const now = new Date();
  const month = festival.month ?? now.getMonth() + 1;
  const year = month < now.getMonth() + 1 ? now.getFullYear() + 1 : now.getFullYear();
  const mm = String(month).padStart(2, "0");
  const start = `${year}-${mm}-10`;
  const endDay = Math.min(28, 10 + Math.max(1, (festival.durationDays ?? 2) - 1));
  const end = `${year}-${mm}-${String(endDay).padStart(2, "0")}`;
  return { start, end };
}

export default function FestivalImpactPlanner({
  festival,
  initialStart,
  initialEnd,
  initialCity,
  initialState,
}: Props) {
  const activePlan = useAppStore((st) => st.activePlan ?? st.savedPlan);
  const hasTrip = Boolean(activePlan?.start_date && activePlan?.end_date);

  const [sourceMode, setSourceMode] = useState<"trip" | "manual">(
    hasTrip && !initialStart ? "trip" : "manual"
  );
  const defaults = useMemo(() => defaultWindowForFestival(festival), [festival]);
  const [startDate, setStartDate] = useState(initialStart || defaults.start);
  const [endDate, setEndDate] = useState(initialEnd || defaults.end);
  const [city, setCity] = useState(initialCity ?? "");
  const [stateName, setStateName] = useState(initialState ?? festival.stateName ?? "");
  const [choice, setChoice] = useState<TravellerChoice>("include_celebration");

  const visitWindow: VisitWindowInput = useMemo(() => {
    if (sourceMode === "trip" && activePlan) {
      return visitWindowFromTrip(activePlan);
    }
    return {
      startDate: startDate.trim(),
      endDate: endDate.trim(),
      city: city.trim() || null,
      state: stateName.trim() || null,
    };
  }, [sourceMode, activePlan, startDate, endDate, city, stateName]);

  const dateValidationError = useMemo(() => {
    if (sourceMode === "trip" && activePlan) return null;
    const sDate = parseIsoDate(startDate);
    const eDate = parseIsoDate(endDate);
    if (!sDate || !eDate) return "Use YYYY-MM-DD dates (for example, 2027-01-14).";
    if (sDate > eDate) return "End date must be on or after the start date.";
    return null;
  }, [sourceMode, activePlan, startDate, endDate]);

  const proposal = useMemo(
    () => buildCalendarProposal(festival, visitWindow, choice),
    [festival, visitWindow, choice]
  );

  const { overlap, beforeAfterPreview, occurrence, accessEvidence } = proposal;

  return (
    <View style={cultureStyles.card}>
      <Text style={s.heading} accessibilityRole="header">
        Plan around this date
      </Text>
      <Text style={s.secondary}>
        Check how {festival.name} overlaps your trip or visit dates and preview your options before
        changing any itinerary.
      </Text>

      <View style={s.row}>
        {hasTrip && (
          <Choice
            label="Use active trip"
            selected={sourceMode === "trip"}
            onPress={() => setSourceMode("trip")}
          >
            Active trip ({activePlan?.destination})
          </Choice>
        )}
        <Choice
          label="Enter visit dates manually"
          selected={sourceMode === "manual"}
          onPress={() => setSourceMode("manual")}
        >
          Custom visit window
        </Choice>
      </View>

      {sourceMode === "trip" && activePlan ? (
        <View style={styles.summaryBox}>
          <Text style={s.body}>
            Trip: {activePlan.destination} · {activePlan.start_date} to {activePlan.end_date}
          </Text>
          <Text style={s.secondary}>
            {visitWindow.stops?.length ?? 0} scheduled stops checked
            {proposal.tripRevision ? ` · Revision ${proposal.tripRevision}` : ""}
          </Text>
        </View>
      ) : (
        <View style={styles.form}>
          <View style={styles.fieldRow}>
            <View style={styles.field}>
              <Text style={s.secondary}>Start date (YYYY-MM-DD)</Text>
              <TextInput
                value={startDate}
                onChangeText={setStartDate}
                placeholder="2027-01-14"
                placeholderTextColor={G.secondary}
                accessibilityLabel="Visit start date"
                autoCapitalize="none"
                style={styles.input}
              />
            </View>
            <View style={styles.field}>
              <Text style={s.secondary}>End date (YYYY-MM-DD)</Text>
              <TextInput
                value={endDate}
                onChangeText={setEndDate}
                placeholder="2027-01-17"
                placeholderTextColor={G.secondary}
                accessibilityLabel="Visit end date"
                autoCapitalize="none"
                style={styles.input}
              />
            </View>
          </View>
          <View style={styles.fieldRow}>
            <View style={styles.field}>
              <Text style={s.secondary}>City (optional)</Text>
              <TextInput
                value={city}
                onChangeText={setCity}
                placeholder="e.g. Pune, Jaipur, Kochi"
                placeholderTextColor={G.secondary}
                accessibilityLabel="Visit city"
                style={styles.input}
              />
            </View>
            <View style={styles.field}>
              <Text style={s.secondary}>State (optional)</Text>
              <TextInput
                value={stateName}
                onChangeText={setStateName}
                placeholder="e.g. Maharashtra"
                placeholderTextColor={G.secondary}
                accessibilityLabel="Visit state"
                style={styles.input}
              />
            </View>
          </View>
          {dateValidationError && (
            <Text accessibilityRole="alert" style={[s.secondary, { color: G.danger }]}>
              {dateValidationError}
            </Text>
          )}
        </View>
      )}

      {/* Overlap & occurrence status */}
      <View style={styles.summaryBox}>
        <Text style={styles.subhead}>Overlap check</Text>
        <Text style={s.body}>{overlap.reason}</Text>
        {occurrence.startDate && occurrence.endDate && (
          <Text style={s.secondary}>
            Reference window: {occurrence.startDate} to {occurrence.endDate} (
            {occurrence.status.replace(/_/g, " ")})
          </Text>
        )}
        {occurrence.alternateStartDate && occurrence.alternateEndDate && (
          <Text style={s.secondary}>
            Alternate source window: {occurrence.alternateStartDate} to{" "}
            {occurrence.alternateEndDate}
          </Text>
        )}
        {proposal.affectedStopNames.length > 0 && (
          <Text style={s.secondary}>
            Stops on overlapping days: {proposal.affectedStopNames.join(", ")}
          </Text>
        )}
      </View>

      {/* Choice selector */}
      <View style={s.group}>
        <Text style={styles.subhead}>Choose how to plan</Text>
        <View style={s.row}>
          {CHOICE_OPTIONS.map((opt) => (
            <Choice
              key={opt.key}
              label={opt.label}
              selected={choice === opt.key}
              onPress={() => setChoice(opt.key)}
            >
              {opt.label}
            </Choice>
          ))}
        </View>
      </View>

      {/* Before / After Preview */}
      <View style={styles.previewBox}>
        <Text style={styles.subhead}>Preview · {beforeAfterPreview.summary}</Text>

        <View style={styles.previewBlock}>
          <Text style={styles.kicker}>Before</Text>
          {beforeAfterPreview.before.map((line, i) => (
            <Text key={`b-${i}`} style={s.body}>
              • {line}
            </Text>
          ))}
        </View>

        <View style={styles.previewBlock}>
          <Text style={styles.kicker}>After ({CHOICE_OPTIONS.find((c) => c.key === choice)?.label})</Text>
          {beforeAfterPreview.after.map((line, i) => (
            <Text key={`a-${i}`} style={s.body}>
              • {line}
            </Text>
          ))}
        </View>

        {beforeAfterPreview.alternatives.length > 0 && (
          <View style={styles.previewBlock}>
            <Text style={styles.kicker}>Explained alternatives</Text>
            {beforeAfterPreview.alternatives.map((alt, i) => (
              <View key={`alt-${i}`} style={styles.altRow}>
                <Text style={styles.altTitle}>
                  {alt.title}
                  {alt.timing ? ` (${alt.timing})` : ""}
                </Text>
                <Text style={s.secondary}>{alt.reason}</Text>
              </View>
            ))}
          </View>
        )}

        <View style={styles.previewBlock}>
          <Text style={styles.kicker}>Access & date cautions</Text>
          <Text style={s.secondary}>{accessEvidence.summary}</Text>
          {beforeAfterPreview.warnings.map((w, i) => (
            <Text key={`w-${i}`} style={s.secondary}>
              • {w}
            </Text>
          ))}
        </View>

        <Text style={s.secondary}>
          This preview does not overwrite your saved trip. Applying calendar changes to a saved
          itinerary with revision checks and undo is handled inside Trip Planner.
        </Text>

        {sourceMode === "trip" && activePlan ? (
          proposal.overlap.matchesLocation && proposal.overlap.matchesDates ? (
            <Action
              variant="primary"
              title="Send proposal to Trip Planner"
              onPress={() => {
                const start = proposal.start || activePlan.start_date;
                const end = proposal.end || activePlan.end_date;
                const mapped: PlannerCalendarProposal = {
                  proposalId: `${proposal.eventId}:${start}:${end}:${proposal.travellerChoice}`,
                  eventId: proposal.eventId,
                  eventName: proposal.eventName,
                  occurrence: {
                    verified: proposal.occurrence.status === "confirmed",
                    startDate: proposal.occurrence.startDate || start,
                    endDate: proposal.occurrence.endDate || end,
                    label: proposal.occurrence.uncertaintyNote ?? undefined,
                    uncertain: proposal.occurrence.status !== "confirmed",
                  },
                  source: {
                    label: proposal.occurrence.sources[0] || "Aaroh festival calendar",
                    freshness: proposal.occurrence.freshness ?? undefined,
                  },
                  locality: {
                    city: proposal.locality.city ?? undefined,
                    state: proposal.locality.state ?? undefined,
                    scope: proposal.locality.scope,
                  },
                  start,
                  end,
                  affectedStopIds: proposal.affectedStopIds,
                  accessEvidence: {
                    status:
                      proposal.accessEvidence.status === "confirmed_change"
                        ? "confirmed"
                        : proposal.accessEvidence.status === "no_confirmed_closure"
                          ? "unconfirmed"
                          : "none",
                    summary: proposal.accessEvidence.summary,
                    sourceUrl:
                      proposal.accessEvidence.source && /^https?:\/\//i.test(proposal.accessEvidence.source)
                        ? proposal.accessEvidence.source
                        : undefined,
                  },
                  choice: proposal.travellerChoice,
                  tripRevision: computeTripRevision(activePlan),
                  alternatives: proposal.beforeAfterPreview.alternatives.map((alt) => ({
                    name: alt.title,
                    reason: alt.reason,
                  })),
                };
                writePendingCalendarProposal(activePlan.trip_id, mapped);
                router.push({
                  pathname: "/itinerary",
                  params: {
                    ...(activePlan.saved_trip_id ? { id: activePlan.saved_trip_id } : {}),
                    slide: "festivals",
                  },
                });
              }}
            />
          ) : (
            <Text style={s.secondary}>
              No overlapping dates or locality with your active trip, so no itinerary change is needed.
            </Text>
          )
        ) : !dateValidationError ? (
          <Action
            variant="primary"
            title="Plan a trip with these festival dates"
            onPress={() => {
              const start = proposal.start || visitWindow.startDate;
              const end = proposal.end || visitWindow.endDate;
              const locality = [city.trim(), stateName.trim() || festival.stateName].filter(Boolean).join(", ");
              router.push({
                pathname: "/trip-preferences",
                params: {
                  ...(city.trim() ? { city: city.trim() } : {}),
                  ...(festival.month ? { month: String(festival.month) } : {}),
                  festivalId: proposal.eventId,
                  festivalName: proposal.eventName,
                  festivalChoice: proposal.travellerChoice,
                  festivalStart: start,
                  festivalEnd: end,
                  ...(locality ? { festivalLocality: locality } : {}),
                  festivalAccess: accessEvidence.summary,
                  festivalVerified: proposal.occurrence.status === "confirmed" ? "1" : "0",
                },
              });
            }}
          />
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: 10 },
  fieldRow: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  field: { flex: 1, minWidth: 140, gap: 4 },
  input: {
    ...typeStyles.body,
    color: G.text,
    backgroundColor: G.canvas,
    borderWidth: 1,
    borderColor: G.edge,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 44,
  },
  summaryBox: {
    backgroundColor: G.subtle,
    borderRadius: 12,
    padding: 12,
    gap: 6,
  },
  previewBox: {
    backgroundColor: G.canvas,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: G.edge,
    padding: 14,
    gap: 12,
  },
  previewBlock: { gap: 4 },
  subhead: { ...typeStyles.action, color: G.text },
  kicker: { ...typeStyles.secondary, color: G.action, fontWeight: "700" },
  altRow: { gap: 2, paddingLeft: 6 },
  altTitle: { ...typeStyles.body, color: G.text, fontWeight: "600" },
});
