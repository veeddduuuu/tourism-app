import { useAppLanguage } from "../../providers/AppLanguageProvider";
import { useCallback, useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Platform, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import Text from "../common/ReadableText";
import PressableScale from "../common/PressableScale";
import { Action, QueryFeedback, guideStyles as s } from "../common/JourneyScreen";
import { styles } from "../discovery/CultureControls";
import { GUIDE as G } from "../../constants/colors";
import { userMessage } from "../../services/userMessage";
import {
  buildPresets,
  deviceTimeZone,
  formatReminderDate,
  formatReminderDateLong,
  reminderStatusLabel,
  type ReminderPresetKey,
} from "./reminderPresets";
import { useApiQuery } from "../../hooks/useApiQuery";
import { useAppAuth } from "../../providers/authContext";
import {
  ApiError,
  deleteReminder,
  getReminders,
  setFestivalReminder,
  updateReminder,
  type FestivalReminder as Reminder,
  type ReminderDelivery,
} from "../../services/endpoints";

interface Props {
  festivalId: string;
  festivalName: string;
  /** 1–12; null when the catalog has no month (no presets possible). */
  month: number | null;
}

type Busy = ReminderPresetKey | "cancel" | "remove" | null;

interface Notice {
  tone: "success" | "error";
  text: string;
}

const NOT_CONFIGURED_TEXT =
  "Reminder saved. Notifications aren't switched on yet — you'll find it under your reminders.";

function saveErrorText(err: unknown, t: ReturnType<typeof useAppLanguage>["t"]): string {
  if (err instanceof ApiError) {
    if (err.status === 422 && err.code === "reminder_in_past") {
      return "That time has already passed. Please pick the other option.";
    }
    if (err.status === 404) return "This festival is no longer in our calendar.";
  }
  return t(`error_${userMessage(err).kind}`);
}

/**
 * Festival reminder controls (§5.8). Signed-in only. Offers two presets at
 * 09:00 device time and stores them server-side. Delivery depends on a
 * notification provider that isn't chosen yet — when the server says
 * `delivery: "not_configured"` we say so plainly instead of promising a push.
 */
export default function FestivalReminder(props: Props) {
  const { userId } = useAppAuth();
  return <ReminderContent key={(userId ?? 'guest') + props.festivalId} {...props} />;
}
function ReminderContent({ festivalId, festivalName, month }: Props) {
  const { t } = useAppLanguage();
  const { enabled, isLoaded, isSignedIn } = useAppAuth();

  const remindersQ = useApiQuery(
    (signal) => (isSignedIn ? getReminders(signal) : Promise.resolve(null)),
    [isSignedIn]
  );

  // After a save / cancel / remove we keep the server's answer locally.
  const [local, setLocal] = useState<{ reminder: Reminder | null } | null>(null);
  const [delivery, setDelivery] = useState<ReminderDelivery | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState<Busy>(null);
  const [notice, setNotice] = useState<Notice | null>(null);

  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    setLocal(null);
    setNotice(null);
  }, [isSignedIn]);

  // Fresh server data always wins over the locally held answer.
  useEffect(() => {
    setLocal(null);
  }, [remindersQ.data]);

  // Reminders can be cancelled on /reminders — refresh when we come back.
  const { refetch } = remindersQ;
  const firstFocus = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      setNotice(null);
      setConfirm(false);
      refetch();
    }, [refetch])
  );

  const announce = (next: Notice) => {
    setNotice(next);
    // Android and web read the live region; iOS needs an explicit announcement.
    if (Platform.OS === "ios") AccessibilityInfo.announceForAccessibility(next.text);
  };

  const existing: Reminder | null = local
    ? local.reminder
    : remindersQ.data?.items.find((r) => r.festivalId === festivalId) ?? null;
  const currentDelivery = delivery ?? remindersQ.data?.delivery ?? null;
  const presets = buildPresets(month);

  const save = async (key: ReminderPresetKey) => {
    if (busy) return;
    // Recompute at press time so the reminder is always in the future.
    const preset = buildPresets(month, new Date()).find((p) => p.key === key);
    if (!preset) return;
    setBusy(key);
    setNotice(null);
    try {
      const res = await setFestivalReminder({
        festivalId,
        remindAt: preset.date.toISOString(),
        timezone: deviceTimeZone(),
      });
      if (!mounted.current) return;
      setLocal({ reminder: res.reminder });
      setDelivery(res.delivery);
      announce({
        tone: "success",
        text:
          res.delivery === "not_configured"
            ? NOT_CONFIGURED_TEXT
            : `Reminder set for ${formatReminderDate(preset.date)}.`,
      });
    } catch (err) {
      if (mounted.current) announce({ tone: "error", text: saveErrorText(err, t) });
    } finally {
      if (mounted.current) setBusy(null);
    }
  };

  const cancel = async () => {
    if (!existing || busy) return;
    setBusy("cancel");
    setNotice(null);
    try {
      const updated = await updateReminder(existing.id, { cancelled: true });
      if (!mounted.current) return;
      setLocal({ reminder: updated });
      announce({ tone: "success", text: "Reminder cancelled. You can set a new one any time." });
    } catch (err) {
      if (mounted.current) {
        announce({ tone: "error", text: t(`error_${userMessage(err).kind}`) });
      }
    } finally {
      if (mounted.current) setBusy(null);
    }
  };

  const remove = async () => {
    if (!existing || busy) return;
    setConfirm(false);
    setBusy("remove");
    setNotice(null);
    try {
      await deleteReminder(existing.id);
      if (!mounted.current) return;
      setLocal({ reminder: null });
      announce({ tone: "success", text: "Reminder removed." });
    } catch (err) {
      if (mounted.current) {
        announce({ tone: "error", text: t(`error_${userMessage(err).kind}`) });
      }
    } finally {
      if (mounted.current) setBusy(null);
    }
  };

  if (!isLoaded) return <QueryFeedback loading error={null} retry={refetch} />;
  if (!isSignedIn) return <View style={styles.card}>
    <Text style={s.heading} accessibilityRole="header">Festival reminder</Text>
    <Text style={s.body}>{!enabled ? "Sign-in is unavailable right now." :
      presets.length ? `Sign in to save a reminder for ${festivalName}.` : "No reminder month is available yet."}</Text>
    {enabled && !!presets.length && <Action title="Sign in to set a reminder" onPress={() => router.replace({
      pathname: "/login", params: { next: `/festival/${festivalId}` },
    })} />}
  </View>;
  if (remindersQ.loading || remindersQ.error || !remindersQ.data) {
    return <QueryFeedback loading={remindersQ.loading} error={remindersQ.error} retry={refetch} />;
  }

  const scheduled = existing?.deliveryState === "scheduled";
  const remindAt = existing && new Date(existing.remindAt);
  return <View style={styles.card}>
    <Text style={s.heading} accessibilityRole="header">{existing ? "Your reminder" : "Save a reminder"}</Text>
    {existing && remindAt && (
      <Text style={s.body}>
        {reminderStatusLabel(existing.deliveryState, currentDelivery, remindAt)} ·{" "}
        {formatReminderDate(remindAt)}
      </Text>
    )}
    {currentDelivery === "not_configured" && notice?.text !== NOT_CONFIGURED_TEXT &&
      <Text style={s.secondary}>Reminders are saved to your account. Notifications aren’t switched on yet.</Text>}
    <Text style={s.body}>{presets.length ? "Choose when to check the festival dates." : "No reminder month is available yet."}</Text>
    {presets.map(p => <PressableScale key={p.key} style={styles.choice} disabled={busy !== null}
      accessibilityLabel={`Remind me ${p.label}, ${formatReminderDateLong(p.date)}`}
      accessibilityState={{ busy: busy === p.key }} onPress={() => { setConfirm(false); void save(p.key); }}>
      <Text style={styles.label}>{p.label}</Text>
      <Text style={s.secondary}>{busy === p.key ? "Saving…" : formatReminderDate(p.date)}</Text>
    </PressableScale>)}
    {scheduled && <Action title="Cancel reminder" disabled={!!busy} loading={busy === "cancel"}
      onPress={() => { setConfirm(false); void cancel(); }} />}
    {existing && (confirm ? <>
      <Text style={s.body}>Remove this reminder from your account?</Text>
      <Action title="Confirm removal" variant="danger" onPress={remove} />
      <Action title="Keep reminder" onPress={() => setConfirm(false)} />
    </> : <Action title="Remove reminder" disabled={!!busy} loading={busy === "remove"} onPress={() => setConfirm(true)} />)}
    {notice && <Text accessibilityLiveRegion="polite" style={[s.body, { color: notice.tone === "error" ? G.danger : G.success }]}>{notice.text}</Text>}
    <Action title="View all your reminders" onPress={() => router.push("/reminders")} />
  </View>;
}
