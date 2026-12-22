import { useAppLanguage } from "../providers/AppLanguageProvider";
import { GUIDE as G } from "../constants/colors";
import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, View } from "react-native";
import { Pressable, TextInput } from "../components/common/EditorialControls";
import { router } from "expo-router";

import Text from "../components/common/ReadableText";
import { DeskButton, PlanningDesk, desk } from "../components/trip/PlanningDesk";
import TripEmpty from "../components/trip/TripEmpty";
import { useSuvidha } from "../stores/suvidhaStore";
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
    budget: Math.round(plan.request?.budget.amount ?? matching?.budget ?? plan.budget.total),
    duration: plan.itinerary.days.length,
    preferences: plan.request ?? (matching ? toTripPlanRequest(matching) : {
          destination: plan.destination,
          start_date: plan.start_date,
          end_date: plan.end_date,
          budget: { amount: plan.budget.total, currency: plan.budget.currency },
        }),
    itinerary: plan,
  };
}

/** Conversational trip editor (Spec 04): chat edits patch the saved itinerary. */
export default function TripChatScreen() {
  const { t } = useAppLanguage();
  const plan = useAppStore((s) => s.activePlan);
  const setActivePlan = useAppStore((s) => s.setActivePlan);
  const prefs = useAppStore((s) => s.tripPrefs);
  const { reducedMotion } = useSuvidha();
  const [showLocks, setShowLocks] = useState(false);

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
          setLocal(revision); setLastEdit(localResult(revision)); setNotice('Review the revised estimates before applying this change.');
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
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: !reducedMotion }), 50);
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
          if (checkItinerary(local.after.itinerary.days,local.after.budget.total,(plan.request?.budget.amount ?? prefs?.budget)).some(c => c.status === 'conflict')) throw new Error('Resolve the displayed contradictions before applying.');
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

  if (!plan) return <TripEmpty title={t("screenEditWithChat")} message={t("screenOpenAnItineraryToAskAarohiFor")} />;

  const currency = plan.budget.currency || "INR";
  return (
    <PlanningDesk title={t("screenYourItinerary")} heading={t("screenEditWithChat")} scrollRef={scrollRef}
      onBack={() => router.canGoBack() ? router.back() : router.replace("/itinerary")}
      footer={<View style={styles.inputRow}>
        <TextInput style={[desk.input, { flex: 1 }]} value={input} onChangeText={setInput}
          accessibilityLabel={t("screenTripEditRequest")} placeholder={t("screenWhatWouldYouLikeToChange")} editable={!sending}
          onSubmitEditing={() => void send(input)} returnKeyType="send" />
        <DeskButton title={t("screenSend")} onPress={() => void send(input)} disabled={sending || !input.trim()} />
      </View>}>
      <Text style={desk.note}>{plan.destination} · {plan.itinerary.days.length} days · {money(plan.budget.total, currency)} estimated</Text>
      <Pressable accessibilityState={{ expanded: showLocks }} aria-expanded={showLocks}
        onPress={() => setShowLocks(!showLocks)} style={styles.suggestion}>
        <Text style={styles.back}>{t("screenManageStopLocks")}</Text>
      </Pressable>
      {showLocks && <>
            <Text style={styles.muted}>{t("screenKeepStopsFixedDuringEditsAndWeather")}</Text>
            {plan.itinerary.days.map((day,index) => <View key={index} style={styles.suggestions}>
              {(day.stops ?? []).map(stop => <Pressable key={stop.name} disabled={sending} onPress={() => toggleLock(index,stop.name,!stop.locked)} style={styles.suggestion}>
                <Text style={styles.suggestionText}>{stop.locked ? t("screenUnlock") : t("screenLock")} day {index+1} · {stop.name}</Text>
              </Pressable>)}
            </View>)}
      </>}
      {!messages.length ? (
        <>
          <Text style={styles.muted}>
            {t("screenTellAarohiWhatToChangeReviewA")}</Text>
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
              {m.mode === "itinerary_regen" ? t("screenFullRework") : ""}
            </Text>
          ) : null}
        </View>
      ))}

      {sending ? <ActivityIndicator color={G.action} style={{ marginTop: 12 }} /> : null}

      {notice ? <Text accessibilityLiveRegion="polite" style={styles.muted}>{notice}</Text> : null}
      {undo || plan.edit_undo ? <Pressable accessibilityRole="button" disabled={sending} onPress={() => decide('undo')}><Text style={styles.back}>{t("screenUndoLastAppliedEdit")}</Text></Pressable> : null}
      {lastEdit && lastEdit.after.length ? (
        <View style={styles.diff}>
          <Text style={styles.diffTitle}>{t("screenProposedChanges")}</Text>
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
          {checkItinerary(lastEdit.plan.itinerary.days, lastEdit.plan.budget.total, (plan.request?.budget.amount ?? prefs?.budget)).map((check,i) => <Text key={i} style={styles.muted}>{check.status === 'conflict' ? t("screenConflict") : t("screenUnknown")}: {check.message}</Text>)}
          <Pressable accessibilityRole="button" disabled={sending} onPress={() => decide('apply')}><Text style={styles.back}>{t("screenApplyProposal")}</Text></Pressable>
          <Pressable accessibilityRole="button" disabled={sending} onPress={() => decide('reject')}><Text style={styles.back}>{t("screenRejectProposal")}</Text></Pressable>
        </View>
      ) : null}
    </PlanningDesk>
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
  const { t } = useAppLanguage();
  const places = (d?: ItineraryDay) => (d?.places ?? []).join(", ") || "—";
  return (
    <View style={styles.diffCard}>
      <Text style={styles.diffDay}>
        Day {index + 1} · {after.date}
      </Text>
      {before ? (
        <View style={styles.diffRow}>
          <Text style={styles.diffLabel}>{t("screenBefore")}</Text>
          <Text style={styles.diffBefore}>
            {before.theme} — {places(before)} · {money(before.estimated_cost, currency)}
          </Text>
        </View>
      ) : null}
      <View style={styles.diffRow}>
        <Text style={styles.diffLabel}>{t("screenAfter")}</Text>
        <Text style={styles.diffAfter}>
          {after.theme} — {places(after)} · {money(after.estimated_cost, currency)}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  back: { ...desk.label, color: G.action, paddingVertical: 8 },
  muted: desk.note,
  suggestions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  suggestion: { backgroundColor: G.surface, borderColor: G.line, borderWidth: 1, borderRadius: 12,
    paddingHorizontal: 12, paddingVertical: 8, justifyContent: "center" },
  suggestionText: desk.label,
  bubble: { maxWidth: "92%", borderRadius: 14, padding: 12 },
  bubbleAi: { alignSelf: "flex-start", backgroundColor: G.surface },
  bubbleUser: { alignSelf: "flex-end", backgroundColor: G.subtle },
  bubbleText: desk.text,
  bubbleMeta: desk.note,
  diff: desk.surface,
  diffTitle: desk.label,
  diffCard: { padding: 10, gap: 6, borderRadius: 12, backgroundColor: G.subtle },
  diffDay: desk.label,
  diffRow: { gap: 4 },
  diffLabel: { ...desk.note, fontFamily: desk.label.fontFamily },
  diffBefore: desk.note,
  diffAfter: desk.text,
  inputRow: { flexDirection: "row", alignItems: "center", gap: 8 },
});
