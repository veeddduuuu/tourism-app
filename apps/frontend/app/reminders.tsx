import { useCallback, useRef, useState } from "react";
import { View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import JourneyScreen, { Action, QueryFeedback, guideStyles as s } from "../components/common/JourneyScreen";
import Text from "../components/common/ReadableText";
import PressableScale from "../components/common/PressableScale";
import { styles } from "../components/discovery/CultureControls";
import { userMessage } from "../services/userMessage";
import { MONTHS } from "../constants/festivalArt";
import { reminderStatusLabel } from "../components/festivals/reminderPresets";
import { useApiQuery } from "../hooks/useApiQuery";
import { useAppAuth } from "../providers/authContext";
import {
  deleteReminder,
  getReminders,
  updateReminder,
  type FestivalReminder,
} from "../services/endpoints";

function whenLabel(r: FestivalReminder): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: r.timezone,
    }).format(new Date(r.remindAt));
  } catch {
    return new Date(r.remindAt).toLocaleString();
  }
}

/** The signed-in user's festival reminders (owner-only on the server). */
export default function RemindersScreen() {
  const { userId } = useAppAuth();
  return <RemindersContent key={userId ?? 'guest'} />;
}
function RemindersContent() {
  const { enabled, isLoaded, isSignedIn } = useAppAuth();
  const [confirm, setConfirm] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const { data, loading, error, refetch } = useApiQuery(
    (signal) => (isSignedIn ? getReminders(signal) : Promise.resolve(null)),
    [isSignedIn]
  );

  const run = async (id: string, action: () => Promise<unknown>) => {
    if (busyId) return;
    setConfirm(null);
    setBusyId(id);
    setActionError(null);
    try {
      await action();
      refetch();
    } catch (failure) {
      setActionError(userMessage(failure).text);
    } finally {
      setBusyId(null);
    }
  };

  const firstFocus = useRef(true);
  useFocusEffect(useCallback(() => {
    setConfirm(null);
    setActionError(null);
    if (!firstFocus.current) refetch();
    firstFocus.current = false;
  }, [refetch]));

  return <JourneyScreen light title="Festival reminders" parent="/profile">
    {!isLoaded || (isSignedIn && (loading || error)) ?
      <QueryFeedback loading={!isLoaded || loading} error={error} retry={refetch} /> :
      !isSignedIn ? <View style={styles.card}>
        <Text style={s.body}>{enabled ? "Sign in to save and view festival reminders." : "Sign-in is unavailable right now."}</Text>
        {enabled && <Action variant="primary" title="Sign in" onPress={() =>
          router.replace({ pathname: "/login", params: { next: "/reminders" } })} />}
      </View> : <>
        {data?.delivery === "not_configured" && <Text style={s.body}>Reminders are saved to your account. Notifications aren’t switched on yet.</Text>}
        {!!actionError && <Text accessibilityRole="alert" style={s.body}>{actionError}</Text>}
        {!data?.items.length && <Text style={s.body}>No reminders yet.</Text>}
        {data?.items.map(r => {
          const cancelled = r.deliveryState === "cancelled";
          const name = r.festivalName ?? "Festival";
          return <View style={styles.card} key={r.id}>
            <PressableScale accessibilityLabel={`${name}, ${reminderStatusLabel(r.deliveryState, data?.delivery, r.remindAt)}`}
              onPress={() => router.push(`/festival/${r.festivalId}`)}>
              <Text style={s.heading}>{name} →</Text>
              <Text style={s.body}>{whenLabel(r)}</Text>
              <Text style={s.secondary}>{reminderStatusLabel(r.deliveryState, data?.delivery, r.remindAt)}</Text>
              {!!r.festivalMonth && <Text style={s.secondary}>Usually in {MONTHS[r.festivalMonth - 1]}</Text>}
            </PressableScale>
            {confirm === r.id ? <>
              <Text style={s.body}>Delete this reminder from your account?</Text>
              <Action title="Confirm removal" variant="danger" onPress={() => run(r.id, () => deleteReminder(r.id))} />
              <Action title="Keep reminder" onPress={() => setConfirm(null)} />
            </> : <>
              {r.deliveryState === "scheduled" && <Action title={`Cancel reminder for ${name}`} disabled={!!busyId}
                onPress={() => run(r.id, () => updateReminder(r.id, { cancelled: true }))} />}
              {cancelled && <Action title={`Restore reminder for ${name}`} disabled={!!busyId}
                onPress={() => run(r.id, () => updateReminder(r.id, { cancelled: false }))} />}
              <Action title={`Delete reminder for ${name}`} disabled={!!busyId} onPress={() => setConfirm(r.id)} />
              {busyId === r.id && <Text accessibilityLiveRegion="polite" style={s.secondary}>Updating reminder…</Text>}
            </>}
          </View>;
        })}
      </>}
    <Action title="Browse festivals" onPress={() => router.push("/festivals")} />
  </JourneyScreen>;
}
