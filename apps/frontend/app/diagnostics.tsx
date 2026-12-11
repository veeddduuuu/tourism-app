import React, { useEffect, useState } from "react";
import { Text, View } from "react-native";
import JourneyScreen, { Action, QueryFeedback, useJourneyStyles } from "../components/common/JourneyScreen";
import { useApiQuery } from "../hooks/useApiQuery";
import { readAnalyticsConsent, writeAnalyticsConsent } from "../lib/telemetry";
import {
  getTelemetryReadiness,
  getTelemetrySummary,
  recordConsentedEvent,
} from "../services/endpoints";

export default function DiagnosticsScreen() {
  const s = useJourneyStyles();
  const [consent, setConsent] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    setConsent(readAnalyticsConsent());
  }, []);

  const ready = useApiQuery((signal) => getTelemetryReadiness(signal), []);
  const summary = useApiQuery((signal) => getTelemetrySummary(signal), []);

  const toggleConsent = () => {
    const next = writeAnalyticsConsent(!consent);
    setConsent(next);
    setNotice(
      next
        ? "Anonymous in-session diagnostic events enabled (no PII, coordinates or tokens)."
        : "Optional diagnostic events turned off."
    );
  };

  const sendSample = async () => {
    if (!consent) {
      setNotice("Enable consent above before sending an optional diagnostic event.");
      return;
    }
    await recordConsentedEvent("screen_view", "diagnostics");
    setNotice("Recorded one consented screen_view event.");
    summary.refetch();
  };

  return (
    <JourneyScreen
      title="Diagnostics & privacy"
      intro="Check backend dependency readiness and manage optional non-PII product analytics. External crash/analytics SaaS keys remain unconfigured."
    >
      <View style={s.panel}>
        <Text style={s.tag}>CONSENT & PRIVACY</Text>
        <Text style={s.muted}>
          By default, no usage events are sent. Opt-in events record only an allowlisted action name and optional screen tag — never tokens, emails, search queries or GPS coordinates.
        </Text>
        <View style={s.row}>
          <Action
            title={consent ? "✓ Analytics consent: ON" : "Analytics consent: OFF"}
            onPress={toggleConsent}
          />
          <Action title="Send test event" disabled={!consent} onPress={() => void sendSample()} />
        </View>
        {notice ? <Text style={s.tag} accessibilityLiveRegion="polite">{notice}</Text> : null}
      </View>

      <View style={s.panel}>
        <Text style={s.tag}>SERVICE READINESS</Text>
        <QueryFeedback loading={ready.loading} error={ready.error} retry={ready.refetch} />
        {ready.data ? (
          <>
            <Text style={s.heading}>API status: {ready.data.status.toUpperCase()}</Text>
            <Text style={s.muted}>
              Database: {ready.data.dependencies.database} · Redis: {ready.data.dependencies.redis} · Uptime: {ready.data.uptimeS}s
            </Text>
          </>
        ) : null}
      </View>

      <View style={s.panel}>
        <Text style={s.tag}>RUNTIME SUMMARY (IN-PROCESS)</Text>
        <QueryFeedback loading={summary.loading} error={summary.error} retry={summary.refetch} />
        {summary.data ? (
          <>
            <Text style={s.muted}>{summary.data.privacyNote}</Text>
            <Text style={s.heading}>
              {summary.data.requests.total} requests · {summary.data.requests.status2xx} 2xx · {summary.data.requests.status4xx} 4xx · {summary.data.requests.status5xx} 5xx
            </Text>
            {summary.data.routes.slice(0, 8).map((r) => (
              <Text key={r.route} style={s.muted}>
                {r.route} — {r.count} hits · avg {r.avgMs} ms · max {r.maxMs} ms · errors {r.errors}
              </Text>
            ))}
            <Text style={s.tag}>CONSENTED EVENTS</Text>
            {Object.keys(summary.data.consentedEvents).length ? (
              Object.entries(summary.data.consentedEvents).map(([k, count]) => (
                <Text key={k} style={s.muted}>
                  {k}: {count}
                </Text>
              ))
            ) : (
              <Text style={s.muted}>No consented events recorded in this process yet.</Text>
            )}
          </>
        ) : null}
        <Action
          title="Refresh metrics"
          onPress={() => {
            ready.refetch();
            summary.refetch();
          }}
        />
      </View>
    </JourneyScreen>
  );
}
