import { useAppLanguage } from "../../providers/AppLanguageProvider";
import { useCallback, useRef, useState } from "react";
import { Linking, StyleSheet, View } from "react-native";
import { router, useFocusEffect } from "expo-router";

import { locateForDiscovery } from "../../lib/discovery/locateCity";
import { GUIDE as G } from "../../constants/colors";
import { useAppAuth } from "../../providers/authContext";
import { getNearbyReports, submitSafetyReport, type SafetyPoint, type SafetyReportKind } from "../../services/endpoints/community";
import { userMessage } from "../../services/userMessage";
import JourneyScreen, { Action, guideStyles as s } from "../common/JourneyScreen";
import { Pressable } from "../common/EditorialControls";
import Text from "../common/ReadableText";
import { communityStyles } from "./CommunityDetails";

const reportLabels: Record<SafetyReportKind, string> = {
  overcharging: "Overcharging",
  impersonation: "Impersonation",
  ticket_fraud: "Ticket fraud",
};
const consentLabel = "I agree to share this incident type and my current location with Aaroh under my account for review.";

type RequestState<T> =
  | { kind: "idle" | "loading" }
  | { kind: "location"; text: string }
  | { kind: "error"; error: unknown }
  | { kind: "success"; data: T };

function useLocationRequest<T>() {
  const [state, setState] = useState<RequestState<T>>({ kind: "idle" });
  const active = useRef<AbortController | null>(null);
  const reset = useCallback(() => {
    active.current?.abort();
    active.current = null;
    setState({ kind: "idle" });
  }, []);
  useFocusEffect(useCallback(() => reset, [reset]));

  async function run(send: (point: SafetyPoint, signal: AbortSignal) => Promise<T>) {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    const { signal } = controller;
    setState({ kind: "loading" });
    try {
      const position = await locateForDiscovery().catch(() => undefined);
      if (signal.aborted) return;
      if (!position) {
        setState({ kind: "location", text: position === null
          ? "Location permission is off. Allow location access to continue."
          : "Couldn’t read your current location. Check your location settings and try again." });
        return;
      }
      const data = await send({ lat: position.lat, lng: position.lng }, signal);
      if (!signal.aborted) setState({ kind: "success", data });
    } catch (error) {
      if (!signal.aborted) setState({ kind: "error", error });
    } finally {
      if (active.current === controller) active.current = null;
    }
  }
  return { state, reset, run };
}

function NearbyReports() {
  const { t } = useAppLanguage();
  const { state, run } = useLocationRequest<Awaited<ReturnType<typeof getNearbyReports>>>();
  return <View style={communityStyles.panel}>
    <Text accessibilityRole="header" style={s.heading}>Reviewed reports near you</Text>
    <Text style={s.body}>Aaroh uses your current location once per check to look for reviewed community reports.</Text>
    <Action title="Check reports near me" variant="primary" loading={state.kind === "loading"}
      onPress={() => void run(getNearbyReports)} />
    {state.kind === "loading" && <Text role="status" accessibilityLiveRegion="polite" style={s.body}>
      Checking for reviewed reports…
    </Text>}
    {state.kind === "location" && <Text accessibilityRole="alert" style={s.body}>{state.text}</Text>}
    {state.kind === "error" && <Text accessibilityRole="alert" style={s.body}>{t(`error_${userMessage(state.error).kind}`)}</Text>}
    {state.kind === "success" && <View style={s.group} accessibilityLiveRegion="polite">
      <Text style={s.body}>Within {state.data.radiusM} m · last {state.data.windowHours} hours</Text>
      {state.data.items.length
        ? state.data.items.map(({ kind }) => <Text key={kind} style={s.body}>{reportLabels[kind]}</Text>)
        : <Text style={s.body}>No reviewed report categories surfaced for this check. Coverage may be incomplete.</Text>}
      {!!state.data.items.length && <Text style={s.secondary}>{state.data.notice}</Text>}
    </View>}
  </View>;
}

function signIn() {
  router.push({ pathname: "/login", params: { next: "/feature/suraksha" } });
}

function ReportForm() {
  const { t } = useAppLanguage();
  const [kind, setKind] = useState<SafetyReportKind | null>(null);
  const [consent, setConsent] = useState(false);
  const { state, reset, run } = useLocationRequest<Awaited<ReturnType<typeof submitSafetyReport>>>();
  const busy = state.kind === "loading";
  const failure = state.kind === "error" ? userMessage(state.error) : null;

  if (state.kind === "success") return <View style={s.group}>
    <Text role="status" accessibilityLiveRegion="polite" style={s.body}>Report received and pending review.</Text>
    <Action title="Start a new report" onPress={() => { setKind(null); setConsent(false); reset(); }} />
  </View>;

  return <>
    <Text style={s.body}>Report an incident that happened at your current location.</Text>
    <View accessibilityRole="radiogroup" accessibilityLabel="Incident type" style={s.group}>
      {(Object.keys(reportLabels) as SafetyReportKind[]).map(value => <Pressable key={value} accessibilityRole="radio"
        accessibilityLabel={reportLabels[value]} accessibilityState={{ checked: kind === value }}
        style={[styles.choice, kind === value && styles.selected]}
        disabled={busy} onPress={() => { reset(); setKind(value); }}>
        <Text style={s.body}>{kind === value ? "●" : "○"} {reportLabels[value]}</Text>
      </Pressable>)}
    </View>
    <Pressable accessibilityRole="checkbox" accessibilityLabel={consentLabel}
      accessibilityState={{ checked: consent }} disabled={busy}
      onPress={() => { reset(); setConsent(!consent); }} style={[styles.choice, consent && styles.selected]}>
      <Text style={s.body}>
        {consent ? "☑" : "☐"} {consentLabel}
      </Text>
    </Pressable>
    <Text style={s.secondary}>Pending reports expire after six hours. Nearby results show reviewed categories only.</Text>
    <Action title="Send report for review" variant="primary" disabled={!kind || !consent} loading={busy}
      onPress={() => {
        if (kind && consent) void run((point, signal) => submitSafetyReport(point, kind, signal));
      }} />
    {busy && <Text role="status" accessibilityLiveRegion="polite" style={s.body}>Sending report for review…</Text>}
    {state.kind === "location" && <Text accessibilityRole="alert" style={s.body}>{state.text}</Text>}
    {failure && <>
      <Text accessibilityRole="alert" style={s.body}>
        {failure.kind === "offline" || failure.kind === "timeout" || failure.kind === "unexpected"
          ? "We couldn’t confirm whether your report was received. Check your connection."
          : t(`error_${failure.kind}`)}
      </Text>
      {failure.kind === "signIn" && <Action title="Sign in again" onPress={signIn} />}
    </>}
  </>;
}

const styles = StyleSheet.create({
  choice: { justifyContent: "center", paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1, borderRadius: 12, borderColor: G.edge },
  selected: { borderColor: G.action, backgroundColor: G.subtle },
});

export default function Suraksha() {
  const auth = useAppAuth();
  const [callFailed, setCallFailed] = useState(false);
  return <JourneyScreen light parent="/showcase" title="Suraksha Shield">
    <View style={communityStyles.panel}>
      <Text accessibilityRole="header" style={s.heading}>Emergency help in India</Text>
      <Text style={s.body}>Call 112 for immediate help. Aaroh reports are reviewed later.</Text>
      <Action title="Call 112" onPress={() => {
        void Linking.openURL("tel:112").catch(() => setCallFailed(true));
      }} />
      {callFailed && <Text accessibilityRole="alert" style={s.body}>Open your phone dialler and enter 112.</Text>}
    </View>
    <NearbyReports />
    <View style={communityStyles.panel}>
      <Text accessibilityRole="header" style={s.heading}>Report an incident</Text>
      {auth.isSignedIn ? <ReportForm key={auth.userId} /> : !auth.isLoaded
        ? <Text style={s.body}>Checking sign-in status…</Text>
        : <>
          <Text style={s.body}>{auth.enabled ? "Sign in to send a report for review." : "Report submission requires sign-in. Sign-in is unavailable here."}</Text>
          {auth.enabled && <Action title="Sign in to report" onPress={signIn} />}
        </>}
    </View>
  </JourneyScreen>;
}
