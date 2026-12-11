import { editorialStyles } from "../constants/editorialStyles";
import { EDITORIAL } from "../constants/colors";
import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { Pressable, TextInput } from "../components/common/EditorialControls";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";

import { FONT_FAMILY } from "../constants/typography";
import {
  ApiError,
  editTripByChat,
  decideTripEdit,
  lockTripStop,
  getTripChat,
  saveTrip,
  toTripPlanRequest,
} from "../services/endpoints";
import { useAppStore, type TripPrefs } from "../stores/appStore";
import type {
  ItineraryDay,
  TripChatMessage,
  TripEditResult,
  TripPlan,
} from "../services/contracts";

import { proposeLocalEdit, localResult, readReview, writeReview, checkItinerary, type LocalRevision } from "../lib/tripReview";

const SUGGESTIONS = [
  "Make day two cheaper",
  "Less walking",
  "Make day 2 lighter",
  "More temples, fewer markets",
  "Cut food costs",
  "Swap day 1 and day 3",
  "Skip the fort",
];

function money(amount: number, currency = "INR") {
  return currency.toUpperCase() === "INR"
    ? `₹${Math.round(amount).toLocaleString("en-IN")}`
    : `${currency} ${Math.round(amount).toLocaleString()}`;
}

/** Body for POST /trips when an anonymous plan has not been saved yet. */
function savePayload(plan: TripPlan, prefs: TripPrefs | null) {
  const matching =
    prefs && prefs.destination === plan.destination && prefs.startDate === plan.start_date
      ? prefs
      : null;
  return {
    budget: Math.round(matching ? matching.budget : plan.budget.total),
    duration: plan.itinerary.days.length,
    preferences: matching
      ? toTripPlanRequest(matching)
      : {
          destination: plan.destination,
          start_date: plan.start_date,
          end_date: plan.end_date,
          budget: { amount: plan.budget.total, currency: plan.budget.currency },
        },
    itinerary: plan,
  };
}

/** Conversational trip editor (Spec 04): chat edits patch the saved itinerary. */
export default function TripChatScreen() {
  const plan = useAppStore((s) => s.activePlan);
  const setActivePlan = useAppStore((s) => s.setActivePlan);
  const prefs = useAppStore((s) => s.tripPrefs);
  const guide = useAppStore((s) => s.guide);
  const accent = guide?.color ?? "#E8581A";

  const [tripId, setTripId] = useState<string | null>(null);
  const [messages, setMessages] = useState<TripChatMessage[]>([]);
  const [lastEdit, setLastEdit] = useState<TripEditResult | null>(null);
  const [local, setLocal] = useState<LocalRevision | null>(null);
  const [undo, setUndo] = useState<TripPlan | null>(null);
  const [notice, setNotice] = useState('');
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<ScrollView>(null);

  // Earlier conversation, if this trip is already saved (404 = saved on first edit).
  const planTripId = plan?.trip_id;
  useEffect(() => {
    if (!planTripId) return;
    const savedReview = readReview(planTripId);
    setLocal(savedReview.pending); setUndo(savedReview.undo);
    if (savedReview.pending) setLastEdit(localResult(savedReview.pending));
    const controller = new AbortController();
    getTripChat(planTripId, controller.signal)
      .then((r) => {
        setTripId(r.trip_id);
        setMessages(r.messages);
        if (!savedReview.pending && !savedReview.undo) {
          if (r.plan) setActivePlan(r.plan);
          if (r.proposal) setLastEdit(r.proposal);
        }
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [planTripId, setActivePlan]);

  const send = async (text: string) => {
    const message = text.trim();
    if (!plan || !message || sending) return;
    setInput("");
    setSending(true);
    setMessages((prev) => [...prev, { role: "user", content: message, at: new Date().toISOString() }]);
    try {
      let result: TripEditResult;
      try {
        result = await editTripByChat(tripId ?? plan.saved_trip_id ?? plan.trip_id, message);
      } catch (err) {
        if (!(err instanceof ApiError && err.status === 404 && !tripId)) throw err;
        const saved = await saveTrip(savePayload(plan, prefs));
        result = await editTripByChat(saved.id, message);
      }
      setTripId(result.trip_id);
      setMessages(result.messages);
      if (result.status === "proposed") {
        setLocal(null);
        setLastEdit(result);
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 401 && !plan.saved_trip_id && !tripId) {
        try {
          const revision = proposeLocalEdit(plan, message);
          writeReview(plan.trip_id, revision, undo);
          setLocal(revision); setLastEdit(localResult(revision)); setNotice('Browser-local proposal. Estimates are spending targets.');
        } catch (localError) { setNotice((localError as Error).message); }
        return;
      }
      const status = err instanceof ApiError ? err.status : 0;
      const reply =
        status === 401
          ? "Sign in to edit trips. Saved trips belong to your account, so edits need you signed in."
          : status === 422
          ? "I couldn't apply that edit safely, so your plan is unchanged. Try rephrasing?"
          : status === 429
            ? "Too many edits in a short time — give it a few minutes."
            : status === 409
              ? "The trip changed in the meantime. Go back and reopen it, then try again."
              : "Couldn't reach Aarohi right now. Your plan is unchanged.";
      setMessages((prev) => [...prev, { role: "assistant", content: reply, at: new Date().toISOString() }]);
    } finally {
      setSending(false);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 50);
    }
  };

  const toggleLock = async (index: number, name: string, locked: boolean) => {
    if (!plan || sending) return;
    setSending(true);
    try {
      let next: TripPlan;
      try { next = (await lockTripStop(tripId ?? plan.saved_trip_id ?? plan.trip_id,index,name,locked)).plan; }
      catch (err) {
        if (!(err instanceof ApiError && (err.status === 401 || (err.status === 404 && !tripId)))) throw err;
        next = structuredClone(plan);
        const stop = next.itinerary.days[index].stops?.find(s => s.name === name);
        if (!stop) throw new Error('Stop unavailable.');
        stop.locked = locked;
      }
      writeReview(plan.trip_id,null,null); setActivePlan(next);setLocal(null);setLastEdit(null);setUndo(null);
      setNotice(locked ? 'Stop locked. Its slot will be preserved.' : 'Stop unlocked.');
    } catch (err) {setNotice((err as Error).message);}
    finally {setSending(false);}
  };

  const decide = async (action: 'apply' | 'reject' | 'undo') => {
    if (!plan || sending) return;
    setSending(true);
    try {
      if (local || (action === 'undo' && undo)) {
        if (action === 'apply' && local) {
          if (checkItinerary(local.after.itinerary.days,local.after.budget.total,prefs?.budget).some(c => c.status === 'conflict')) throw new Error('Resolve the displayed contradictions before applying.');
          if (JSON.stringify(plan) !== JSON.stringify(local.before)) throw new Error('The plan changed. Request a fresh proposal.');
          writeReview(plan.trip_id, null, plan);
          setUndo(plan); setActivePlan(local.after);
        } else if (action === 'undo' && undo) { writeReview(plan.trip_id, null, null); setActivePlan(undo); setUndo(null); }
      } else {
        const response = await decideTripEdit(tripId ?? plan.saved_trip_id ?? plan.trip_id, action, lastEdit?.proposal_id);
        setActivePlan(response.plan);
        setUndo(null);
      }
      if (action === 'reject' && local) writeReview(plan.trip_id, null, undo);
      setLocal(null); setLastEdit(null);
      setNotice(action === 'apply' ? 'Applied. Saved for this browser; signed-in edits are also saved to your account.' : action === 'undo' ? 'Undone and saved.' : 'Proposal rejected. Itinerary unchanged.');
    } catch (err) { setNotice((err as Error).message); }
    finally { setSending(false); }
  };

  if (!plan) {
    return (
      <LinearGradient colors={[EDITORIAL.deep, EDITORIAL.ink]} style={[styles.fill, styles.center]}>
        <Text style={styles.muted}>Open an itinerary first, then edit it here.</Text><Pressable accessibilityRole="button" onPress={() => router.replace("/trips")} style={{ padding: 16 }}><Text style={styles.back}>Open saved trips</Text></Pressable>
      </LinearGradient>
    );
  }

  const currency = plan.budget.currency || "INR";

  return (
    <LinearGradient colors={[EDITORIAL.deep, EDITORIAL.ink, EDITORIAL.panel]} style={styles.fill}>
      <SafeAreaView style={styles.fill} edges={["top", "bottom"]}>
        <View style={styles.header}>
          <Pressable accessibilityRole="button" onPress={() => router.canGoBack() ? router.back() : router.replace("/trips" as never)}>
            <Text style={styles.back}>← Back to itinerary</Text>
          </Pressable>
          <Text style={styles.kicker}>EDIT WITH CHAT</Text>
          <Text style={styles.title} numberOfLines={1}>
            {plan.destination}
          </Text>
          <Text style={styles.sub}>
            {plan.itinerary.days.length} days · {money(plan.budget.total, currency)}
            {plan.budget.within_budget ? " · within budget" : ""}
          </Text>
        </View>

        <KeyboardAvoidingView
          style={styles.fill}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <ScrollView ref={scrollRef} contentContainerStyle={styles.chat}>
            <Text style={styles.muted}>Keep stops fixed during edits and weather changes:</Text>
            {plan.itinerary.days.map((day,index) => <View key={index} style={styles.suggestions}>
              {(day.stops ?? []).map(stop => <Pressable key={stop.name} disabled={sending} onPress={() => toggleLock(index,stop.name,!stop.locked)} style={styles.suggestion}>
                <Text style={styles.suggestionText}>{stop.locked ? 'Unlock' : 'Lock'} day {index+1} · {stop.name}</Text>
              </Pressable>)}
            </View>)}
            {!messages.length ? (
              <>
                <Text style={styles.muted}>
                  Tell Aarohi what to change. Review a proposal before applying it. Dates
                  and your budget cap stay the same.
                </Text>
                <View style={styles.suggestions}>
                  {SUGGESTIONS.map((s) => (
                    <Pressable key={s} style={styles.suggestion} onPress={() => send(s)}>
                      <Text style={styles.suggestionText}>{s}</Text>
                    </Pressable>
                  ))}
                </View>
              </>
            ) : null}

            {messages.map((m, i) => (
              <View
                key={`${m.at}-${i}`}
                style={[styles.bubble, m.role === "user" ? styles.bubbleUser : styles.bubbleAi]}
              >
                <Text style={styles.bubbleText}>{m.content}</Text>
                {m.role === "assistant" && m.changed_days?.length ? (
                  <Text style={styles.bubbleMeta}>
                    Updated day {m.changed_days.map((d) => d + 1).join(", ")}
                    {m.mode === "itinerary_regen" ? " · full rework" : ""}
                  </Text>
                ) : null}
              </View>
            ))}

            {sending ? <ActivityIndicator color="white" style={{ marginTop: 12 }} /> : null}

            {notice ? <Text style={styles.muted}>{notice}</Text> : null}
            {undo || plan.edit_undo ? <Pressable accessibilityRole="button" disabled={sending} onPress={() => decide('undo')}><Text style={styles.back}>Undo last applied edit</Text></Pressable> : null}
            {lastEdit && lastEdit.after.length ? (
              <View style={styles.diff}>
                <Text style={styles.diffTitle}>Proposed changes · not applied</Text>
                <Text style={styles.muted}>{lastEdit.reply}</Text>
                <Text style={styles.muted}>Trip estimate: {money(plan.budget.total, currency)} → {money(lastEdit.plan.budget.total, currency)}</Text>
                {lastEdit.after.map((a) => {
                  const before = lastEdit.before.find((b) => b.index === a.index)?.day;
                  return (
                    <DayDiff
                      key={a.index}
                      index={a.index}
                      before={before}
                      after={a.day}
                      currency={currency}
                    />
                  );
                })}
                {checkItinerary(lastEdit.plan.itinerary.days, lastEdit.plan.budget.total, prefs?.budget).map((check,i) => <Text key={i} style={styles.muted}>{check.status === 'conflict' ? 'Conflict' : 'Unknown'}: {check.message}</Text>)}
                <Pressable accessibilityRole="button" disabled={sending} onPress={() => decide('apply')}><Text style={styles.back}>Apply proposal</Text></Pressable>
                <Pressable accessibilityRole="button" disabled={sending} onPress={() => decide('reject')}><Text style={styles.back}>Reject proposal</Text></Pressable>
              </View>
            ) : null}
          </ScrollView>

          <View style={styles.inputRow}>
            <TextInput
              style={styles.input}
              value={input}
              onChangeText={setInput}
              accessibilityLabel="Trip edit request"
              placeholder="e.g. make day 2 more relaxed"
              placeholderTextColor="#7FA6D6"
              editable={!sending}
              onSubmitEditing={() => send(input)}
              returnKeyType="send"
            />
            <Pressable
              accessibilityRole="button"
              style={[styles.sendBtn, { backgroundColor: accent, opacity: sending ? 0.5 : 1 }]}
              onPress={() => send(input)}
              disabled={sending}
            >
              <Text style={styles.sendText}>Send</Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </LinearGradient>
  );
}

function DayDiff({
  index,
  before,
  after,
  currency,
}: {
  index: number;
  before?: ItineraryDay;
  after: ItineraryDay;
  currency: string;
}) {
  const places = (d?: ItineraryDay) => (d?.places ?? []).join(", ") || "—";
  return (
    <View style={styles.diffCard}>
      <Text style={styles.diffDay}>
        Day {index + 1} · {after.date}
      </Text>
      {before ? (
        <View style={styles.diffRow}>
          <Text style={styles.diffLabel}>Before</Text>
          <Text style={styles.diffBefore}>
            {before.theme} — {places(before)} · {money(before.estimated_cost, currency)}
          </Text>
        </View>
      ) : null}
      <View style={styles.diffRow}>
        <Text style={styles.diffLabel}>After</Text>
        <Text style={styles.diffAfter}>
          {after.theme} — {places(after)} · {money(after.estimated_cost, currency)}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  center: { alignItems: "center", justifyContent: "center", padding: 30 },
  header: { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 8, ...editorialStyles.topFrame },
  back: { color: "#9FD3FF", fontWeight: "700", marginBottom: 6 },
  kicker: { color: "#7FB0E8", fontSize: 11, fontFamily: FONT_FAMILY.sansExtraBold, letterSpacing: 2 },
  title: { color: "white", fontSize: 28, marginTop: 2, ...editorialStyles.title },
  sub: { color: "#8FB6E6", marginTop: 4, fontSize: 13 },
  muted: { color: "#C9DCF2", fontSize: 14, lineHeight: 21 },

  chat: { padding: 16, gap: 10, paddingBottom: 24 },
  suggestions: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 12 },
  suggestion: {
    backgroundColor: "rgba(159,211,255,0.14)",
    borderColor: "rgba(159,211,255,0.35)",
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
  },
  suggestionText: { color: "#DCEEFF", fontWeight: "700", fontSize: 13 },

  bubble: { maxWidth: "88%", borderRadius: 16, padding: 12 },
  bubbleAi: { alignSelf: "flex-start", backgroundColor: "rgba(255,255,255,0.1)" },
  bubbleUser: { alignSelf: "flex-end", backgroundColor: "rgba(232,88,26,0.35)" },
  bubbleText: { color: "white", fontSize: 15, lineHeight: 22 },
  bubbleMeta: { color: "#9EC3EC", fontSize: 12, marginTop: 6, fontWeight: "700" },

  diff: { marginTop: 8, gap: 8 },
  diffTitle: { color: "#FFD166", fontSize: 11, textTransform: "uppercase", ...editorialStyles.title },
  diffCard: {
    padding: 12,
    gap: 6,
    ...editorialStyles.travelCard,
  },
  diffDay: { color: "white", fontWeight: "800" },
  diffRow: { flexDirection: "row", gap: 8 },
  diffLabel: { color: "#7FB0E8", fontSize: 12, fontWeight: "800", width: 46 },
  diffBefore: { color: "#9EB3CC", fontSize: 13, flex: 1, textDecorationLine: "line-through" },
  diffAfter: { color: "#EAF3FF", fontSize: 13, flex: 1 },

  inputRow: { flexDirection: "row", gap: 8, padding: 12, borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.1)" },
  input: {
    flex: 1,
    color: "white",
    backgroundColor: "rgba(255,255,255,0.08)",
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
  },
  sendBtn: { paddingHorizontal: 16, paddingVertical: 12, borderRadius: 16, justifyContent: "center" },
  sendText: { color: "white", fontWeight: "800" },
});
