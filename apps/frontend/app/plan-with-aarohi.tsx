import { useAppLanguage } from "../providers/AppLanguageProvider";
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { DeskButton, PlanningDesk, desk } from "../components/trip/PlanningDesk";
import { TextInput } from "../components/common/EditorialControls";
import Text from "../components/common/ReadableText";
import { apiPost } from "../services/http";
import { useAppStore, type TripPrefs } from "../stores/appStore";

type Brief = Partial<TripPrefs> & { perPerson?: boolean };

export default function PlanWithAarohi() {
  const { t } = useAppLanguage();
  const { month } = useLocalSearchParams<{ month?: string }>();
  const [brief, setBrief] = useState<Brief>({});
  const [question, setQuestion] = useState<string | null>("Where would you like to go, and what do you have in mind?");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const request = useRef<AbortController | null>(null);
  const setDraft = useAppStore(state => state.setPlannerDraft);
  const setDestinationState = useAppStore(state => state.setDestinationState);
  const pace = useAppStore(state => state.tripPrefs?.pace);
  const { perPerson, ...details } = brief;
  const lines = [
    details.origin && "From " + details.origin,
    [details.startDate, details.endDate].filter(Boolean).join(" – "),
    details.travelers && details.travelers + " travelling",
    brief.budget && "₹" + brief.budget.toLocaleString("en-IN") + (perPerson ? " per person" : " group budget"),
    details.interests?.join(", "),
    details.constraints?.mustVisit,
  ].filter(Boolean);
  const hasBrief = Boolean(brief.destination || lines.length);

  useEffect(() => () => request.current?.abort(), []);
  async function send() {
    if (!message.trim() || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setError("");
    try {
      const result = await apiPost<{ draft: Brief; question: string | null }>("/ai/trip/brief",
        { message: message.trim(), current: brief }, { timeoutMs: 35000, signal: controller.signal });
      if (controller.signal.aborted) return;
      setBrief(result.draft);
      setQuestion(result.question);
      setMessage("");
    } catch {
      if (!controller.signal.aborted) setError("Aarohi couldn’t read your brief. Try again or enter the details yourself.");
    } finally {
      request.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  function editBrief(review: boolean) {
    const travelers = details.travelers ?? 2;
    const budget = details.budget == null ? 40000 : details.budget * (perPerson ? travelers : 1);
    setDestinationState(null);
    setDraft({
      origin: "", destination: "", pace: pace ?? "moderate", transportMode: "any", stayType: "budget", interests: [],
      ...details, startDate: details.startDate ?? "", endDate: details.endDate ?? "", currency: "INR", budget, travelers,
    });
    router.push({ pathname: "/trip-preferences", params: { month, resume: "1", draft: "1", review: review ? "1" : "0" } });
  }

  const reviewReady = hasBrief && question === null && !message.trim();
  return <PlanningDesk title={t("screenPlanATrip")} heading="Plan with Aarohi"
    footer={<>
      <DeskButton title={reviewReady ? t("screenReviewTrip") : busy ? t("screenReadingYourBrief") : t("screenSend")}
        disabled={busy || (!reviewReady && !message.trim())}
        onPress={() => reviewReady ? editBrief(true) : void send()} />
      <DeskButton title={hasBrief ? t("screenEditTripDetails") : t("screenEnterDetailsMyself")} quiet disabled={busy}
        onPress={() => editBrief(false)} />
    </>}>
    <Text style={desk.text} accessibilityLiveRegion="polite">
      {question ?? "Review your trip or tell Aarohi what you’d like to change."}
    </Text>
    <TextInput multiline maxLength={1200} editable={!busy} style={[desk.input, { minHeight: 112, textAlignVertical: "top" }]}
      accessibilityLabel={t("screenMessageAarohi")} placeholder={t("screenDescribeYourDestinationDatesTravellersAndBudget")}
      value={message} onChangeText={setMessage} />
    {!!error && <Text accessibilityRole="alert" style={desk.note}>{error}</Text>}
    {hasBrief && <View style={desk.surface}>
      <Text accessibilityRole="header" style={desk.label}>{brief.destination || "Trip details"}</Text>
      {lines.map((line, i) => <Text key={i} style={desk.note}>{line}</Text>)}
    </View>}
  </PlanningDesk>;
}
