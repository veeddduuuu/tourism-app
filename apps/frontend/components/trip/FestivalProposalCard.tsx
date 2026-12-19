import { useEffect, useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import { router } from "expo-router";
import { TriangleAlert } from "lucide-react-native";

import { Pressable } from "../common/EditorialControls";
import Text from "../common/ReadableText";
import { DeskButton, desk } from "./PlanningDesk";
import { GUIDE as G } from "../../constants/colors";
import type {
  CalendarProposal,
  FestivalChoice,
  FestivalOverlayItem,
  TripPlan,
} from "../../services/contracts";
import {
  applyCalendarProposalLocal,
  buildProposalFromFestivalOverlay,
  choiceLabel,
  computeTripRevision,
  previewCalendarProposal,
  readPendingCalendarProposal,
  undoCalendarProposalLocal,
  writePendingCalendarProposal,
} from "../../lib/calendarProposal";
import {
  applyFestivalProposal,
  undoFestivalProposal,
} from "../../services/endpoints/trip";
import { userMessage } from "../../services/userMessage";
import { useAppStore } from "../../stores/appStore";

const CHOICES: readonly FestivalChoice[] = [
  "include_celebration",
  "avoid_affected_areas",
  "keep_current_plan",
];

export default function FestivalProposalCard({ plan }: { plan: TripPlan }) {
  const setActivePlan = useAppStore((s) => s.setActivePlan);
  const setSavedPlan = useAppStore((s) => s.setSavedPlan);

  const [pendingProposal, setPendingProposal] = useState<CalendarProposal | null>(() =>
    readPendingCalendarProposal(plan.trip_id),
  );
  const [selectedOverlay, setSelectedOverlay] = useState<FestivalOverlayItem | null>(
    () => plan.festival_overlay?.items?.[0] ?? null,
  );
  const [choice, setChoice] = useState<FestivalChoice>("include_celebration");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const incoming = readPendingCalendarProposal(plan.trip_id);
    if (incoming) {
      setPendingProposal(incoming);
      setChoice(incoming.choice);
    }
  }, [plan.trip_id]);

  const activeProposal: CalendarProposal | null = useMemo(() => {
    if (pendingProposal) {
      return { ...pendingProposal, choice };
    }
    if (selectedOverlay) {
      return buildProposalFromFestivalOverlay(plan, selectedOverlay, choice);
    }
    return null;
  }, [pendingProposal, selectedOverlay, plan, choice]);

  const preview = useMemo(() => {
    if (!activeProposal) return null;
    try {
      return previewCalendarProposal(plan, activeProposal);
    } catch {
      return null;
    }
  }, [plan, activeProposal]);

  const refreshProposalRevision = () => {
    if (!pendingProposal) return;
    const refreshed = { ...pendingProposal, tripRevision: computeTripRevision(plan) };
    setPendingProposal(refreshed);
    writePendingCalendarProposal(plan.trip_id, refreshed);
    setError("");
    setStatus("Preview refreshed against the latest itinerary.");
  };

  async function handleApply() {
    if (!activeProposal || busy) return;
    setBusy(true);
    setError("");
    setStatus("");
    try {
      let next: TripPlan;
      if (plan.saved_trip_id) {
        const response = await applyFestivalProposal(plan.saved_trip_id, activeProposal);
        next = { ...response.plan, saved_trip_id: plan.saved_trip_id };
      } else {
        const applied = applyCalendarProposalLocal(plan, activeProposal);
        next = applied.plan;
      }
      setSavedPlan(next);
      setActivePlan(next);
      if (pendingProposal) {
        writePendingCalendarProposal(plan.trip_id, null);
        setPendingProposal(null);
      }
      setStatus(`Applied "${choiceLabel(activeProposal.choice)}" for ${activeProposal.eventName}.`);
    } catch (err) {
      setError(userMessage(err).text || (err instanceof Error ? err.message : "Could not apply festival choice."));
    } finally {
      setBusy(false);
    }
  }

  async function handleUndo() {
    if (!plan.festival_undo || busy) return;
    setBusy(true);
    setError("");
    setStatus("");
    try {
      const revision = computeTripRevision(plan);
      let restored: TripPlan;
      if (plan.saved_trip_id) {
        const response = await undoFestivalProposal(plan.saved_trip_id, revision);
        restored = { ...response.plan, saved_trip_id: plan.saved_trip_id };
      } else {
        restored = undoCalendarProposalLocal(plan, revision);
      }
      setSavedPlan(restored);
      setActivePlan(restored);
      setStatus("Undid the last festival change and restored the previous stops.");
    } catch (err) {
      setError(userMessage(err).text || (err instanceof Error ? err.message : "Could not undo festival change."));
    } finally {
      setBusy(false);
    }
  }

  const overlayItems = plan.festival_overlay?.items ?? [];
  const accepted = plan.accepted_festivals ?? [];

  return (
    <View style={styles.stack}>
      <View style={desk.surface}>
        <Text style={styles.kicker}>Festivals & travel impact</Text>
        <Text accessibilityRole="header" style={styles.title}>
          Plan around overlapping events
        </Text>
        <Text style={desk.note}>
          {plan.festival_overlay?.note ||
            "Review festival dates and access evidence before updating your itinerary. Closures are never inferred without confirmed evidence."}
        </Text>
        {!!status && (
          <Text accessibilityLiveRegion="polite" style={styles.status}>
            {status}
          </Text>
        )}
        {!!error && (
          <View style={styles.warningBox} accessibilityRole="alert">
            <TriangleAlert size={18} color={G.warning} />
            <Text style={[desk.note, { color: G.warning, flex: 1 }]}>{error}</Text>
          </View>
        )}
      </View>

      {accepted.length > 0 ? (
        <View style={desk.surface}>
          <Text accessibilityRole="header" style={desk.label}>
            Applied festival choices ({accepted.length})
          </Text>
          {accepted.map((item) => (
            <View key={item.proposalId} style={styles.itemRow}>
              <Text style={desk.label}>
                {item.eventName} · {choiceLabel(item.choice)}
              </Text>
              <Text style={desk.note}>
                {item.start} – {item.end} · {item.source.label}
              </Text>
            </View>
          ))}
          {plan.festival_undo ? (
            <DeskButton
              quiet
              title={busy ? "Undoing…" : `Undo ${plan.festival_undo.eventName}`}
              disabled={busy}
              onPress={() => void handleUndo()}
            />
          ) : null}
        </View>
      ) : null}

      {overlayItems.length > 1 && !pendingProposal ? (
        <View style={desk.surface}>
          <Text style={desk.label}>Seasonal matches in your travel months</Text>
          <View style={styles.wrap}>
            {overlayItems.slice(0, 6).map((item) => {
              const selected = selectedOverlay?.id === item.id;
              return (
                <Pressable
                  key={item.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => {
                    setSelectedOverlay(item);
                    setError("");
                    setStatus("");
                  }}
                  style={[styles.chip, selected && styles.chipActive]}
                >
                  <Text style={[desk.note, selected && { color: G.inverse }]}>{item.name}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}

      {activeProposal && preview ? (
        <View style={desk.surface}>
          <Text accessibilityRole="header" style={desk.label}>
            {activeProposal.eventName}
          </Text>
          <Text style={desk.note}>
            {activeProposal.start} – {activeProposal.end} · Scope: {activeProposal.locality.scope} ·{" "}
            {activeProposal.occurrence.verified ? "Confirmed occurrence" : "Unconfirmed date"}
          </Text>
          <Text style={desk.note}>Source: {activeProposal.source.label}</Text>
          <Text style={desk.note}>
            Access evidence ({activeProposal.accessEvidence.status}):{" "}
            {activeProposal.accessEvidence.summary}
          </Text>

          <Text style={desk.label}>Your choice</Text>
          <View style={styles.wrap}>
            {CHOICES.map((option) => {
              const selected = choice === option;
              return (
                <Pressable
                  key={option}
                  accessibilityRole="radio"
                  accessibilityState={{ selected, checked: selected }}
                  onPress={() => {
                    setChoice(option);
                    setError("");
                  }}
                  style={[styles.chip, selected && styles.chipActive]}
                >
                  <Text style={[desk.note, selected && { color: G.inverse }]}>
                    {choiceLabel(option)}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={desk.label}>Before / after preview</Text>
          <Text style={desk.note}>
            Affected days: {preview.overlappingDays.map((i) => `Day ${i + 1}`).join(", ") || "None"} ·
            Budget change: ₹{preview.budgetDelta} · Stop order{" "}
            {preview.preservesStopOrder ? "preserved" : "blocked by lock"}
          </Text>
          {preview.changes.map((diff) => (
            <View key={diff.index} style={styles.diffBox}>
              <Text style={desk.label}>
                Day {diff.index + 1} · {diff.date}
              </Text>
              <Text style={desk.note}>
                Before: {(diff.before.places ?? []).join(", ") || "No listed stops"}
              </Text>
              <Text style={desk.text}>
                After: {(diff.after.places ?? []).join(", ") || "No listed stops"}
              </Text>
              {diff.after.weather_note ? (
                <Text style={desk.note}>Note: {diff.after.weather_note}</Text>
              ) : null}
            </View>
          ))}

          {preview.warnings.map((warning, idx) => (
            <Text key={`w-${idx}`} style={styles.warningText}>
              • {warning}
            </Text>
          ))}
          {preview.conflicts.map((conflict, idx) => (
            <View key={`c-${idx}`} style={styles.warningBox} accessibilityRole="alert">
              <TriangleAlert size={18} color={G.danger} />
              <Text style={[desk.note, { color: G.danger, flex: 1 }]}>{conflict.message}</Text>
            </View>
          ))}

          {preview.conflicts.some((c) => c.code === "stale_revision") && pendingProposal ? (
            <DeskButton quiet title="Refresh preview" onPress={refreshProposalRevision} />
          ) : null}

          <DeskButton
            title={busy ? "Applying…" : `Apply: ${choiceLabel(choice)}`}
            disabled={busy || !preview.canApply}
            onPress={() => void handleApply()}
          />
        </View>
      ) : (
        <View style={desk.surface}>
          <Text style={desk.note}>
            No overlapping festivals are attached to this trip yet. Browse the Festival calendar to
            check events for your dates.
          </Text>
          <DeskButton
            quiet
            title="Open Festival calendar"
            onPress={() => router.push("/(tabs)/festivals" as never)}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 10 },
  kicker: { ...desk.note, color: G.action },
  title: { ...desk.label, fontSize: 20, lineHeight: 26 },
  status: { ...desk.note, color: G.action, backgroundColor: G.subtle, padding: 10, borderRadius: 10 },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    borderWidth: 1,
    borderColor: G.edge,
    backgroundColor: G.canvas,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    minHeight: 40,
    justifyContent: "center",
  },
  chipActive: { backgroundColor: G.action, borderColor: G.action },
  itemRow: { paddingVertical: 6, borderTopWidth: 1, borderColor: G.line, gap: 2 },
  diffBox: { padding: 10, borderRadius: 10, backgroundColor: G.subtle, gap: 4 },
  warningBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    padding: 10,
    borderRadius: 10,
    backgroundColor: "#FAEDD5",
  },
  warningText: { ...desk.note, color: G.warning },
});
