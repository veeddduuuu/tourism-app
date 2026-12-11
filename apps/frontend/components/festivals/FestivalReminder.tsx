import { editorialStyles } from "../../constants/editorialStyles";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  ActivityIndicator,
  Platform,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router, useFocusEffect } from "expo-router";
import { Bell, BellOff, BellRing } from "lucide-react-native";

import PressableScale from "../common/PressableScale";
import StatusMessage, { CTA_BACKGROUND, apiErrorText } from "./StatusMessage";
import {
  buildPresets,
  deviceTimeZone,
  formatReminderDate,
  formatReminderDateLong,
  type ReminderPresetKey,
} from "./reminderPresets";
import COLORS from "../../constants/colors";
import SPACING, { TOUCH_TARGET } from "../../constants/spacing";
import { FONT_FAMILY, FONT_SIZE } from "../../constants/typography";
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

function saveErrorText(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 422 && err.code === "reminder_in_past") {
      return "That time has already passed. Please pick the other option.";
    }
    if (err.status === 404) return "This festival is no longer in our calendar.";
  }
  return apiErrorText(err, "Couldn’t save the reminder. Please try again.");
}

/**
 * Festival reminder controls (§5.8). Signed-in only. Offers two presets at
 * 09:00 device time and stores them server-side. Delivery depends on a
 * notification provider that isn't chosen yet — when the server says
 * `delivery: "not_configured"` we say so plainly instead of promising a push.
 */
export default function FestivalReminder(props: Props) {
  const { userId } = useAppAuth();
  return <ReminderContent key={userId ?? 'guest'} {...props} />;
}
function ReminderContent({ festivalId, festivalName, month }: Props) {
  const { isLoaded, isSignedIn } = useAppAuth();

  const remindersQ = useApiQuery(
    (signal) => (isSignedIn ? getReminders(signal) : Promise.resolve(null)),
    [isSignedIn]
  );

  // After a save / cancel / remove we keep the server's answer locally.
  const [local, setLocal] = useState<{ reminder: Reminder | null } | null>(null);
  const [delivery, setDelivery] = useState<ReminderDelivery | null>(null);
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
  const isThisMonth = month === new Date().getMonth() + 1;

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
      if (mounted.current) announce({ tone: "error", text: saveErrorText(err) });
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
        announce({ tone: "error", text: apiErrorText(err, "Couldn’t cancel the reminder.") });
      }
    } finally {
      if (mounted.current) setBusy(null);
    }
  };

  const remove = async () => {
    if (!existing || busy) return;
    setBusy("remove");
    setNotice(null);
    try {
      await deleteReminder(existing.id);
      if (!mounted.current) return;
      setLocal({ reminder: null });
      announce({ tone: "success", text: "Reminder removed." });
    } catch (err) {
      if (mounted.current) {
        announce({ tone: "error", text: apiErrorText(err, "Couldn’t remove the reminder.") });
      }
    } finally {
      if (mounted.current) setBusy(null);
    }
  };

  // ---- signed out / loading / error ---------------------------------------

  if (!isLoaded) {
    return (
      <View style={styles.panel}>
        <ActivityIndicator color={COLORS.primary} accessibilityLabel="Loading" />
      </View>
    );
  }

  if (!isSignedIn) {
    return (
      <View style={styles.panel}>
        <PanelHeader icon="bell" title="Get a reminder" />
        <Text style={styles.copy}>
          Sign in to save a reminder for {festivalName}.
        </Text>
        <PressableScale
          style={styles.primaryBtn}
          onPress={() => router.push("/(auth)/login")}
          accessibilityRole="button"
          accessibilityLabel="Sign in to set a reminder"
        >
          <Text style={styles.primaryText}>Sign in</Text>
        </PressableScale>
      </View>
    );
  }

  if (remindersQ.error && !local) {
    return (
      <View style={styles.panel}>
        <StatusMessage
          title="Couldn’t load your reminders"
          body={apiErrorText(remindersQ.error, "Something went wrong on our side.")}
          actionLabel="Retry"
          onAction={remindersQ.refetch}
        />
      </View>
    );
  }

  // No data yet also covers the render right after sign-in, before the fetch.
  if (!remindersQ.data && !local) {
    return (
      <View style={styles.panel}>
        <StatusMessage loading title="Checking your reminders…" />
      </View>
    );
  }

  // ---- signed in -----------------------------------------------------------

  const scheduled = existing?.deliveryState === "scheduled";
  const remindAt = existing ? new Date(existing.remindAt) : null;
  const passed = scheduled && remindAt !== null && remindAt.getTime() <= Date.now();

  let statusTitle: string | null = null;
  if (existing && remindAt) {
    if (existing.deliveryState === "cancelled") statusTitle = "Reminder cancelled";
    else if (existing.deliveryState === "sent") statusTitle = "Reminder sent";
    else if (passed) statusTitle = "Reminder time has passed";
    else statusTitle = "Reminder saved";
  }

  return (
    <View style={styles.panel}>
      <PanelHeader
        icon={scheduled && !passed ? "ring" : existing?.deliveryState === "cancelled" ? "off" : "bell"}
        title={existing ? "Your reminder" : "Get a reminder"}
      />

      {existing && remindAt && statusTitle ? (
        <View
          style={styles.current}
          accessible
          accessibilityLabel={`${statusTitle}: ${formatReminderDateLong(remindAt)}`}
        >
          <Text style={styles.currentTitle}>{statusTitle}</Text>
          <Text style={styles.currentDate}>{formatReminderDate(remindAt)}</Text>
          {scheduled && currentDelivery === "not_configured" ? (
            <Text style={styles.small}>
              Notifications aren’t switched on yet, so this is saved but nothing
              will be sent for now.
            </Text>
          ) : null}
        </View>
      ) : null}

      {presets.length === 0 ? (
        <Text style={styles.copy}>
          This festival has no month in our calendar yet, so a reminder can’t be set.
        </Text>
      ) : (
        <>
          <Text style={styles.copy}>
            {existing ? "Change it to:" : "Remind me:"}
          </Text>
          {isThisMonth ? (
            <Text style={styles.small}>
              {festivalName} usually falls this month, so these times are for its
              next occurrence.
            </Text>
          ) : null}

          {presets.map((p) => (
            <PressableScale
              key={p.key}
              style={styles.preset}
              onPress={() => save(p.key)}
              disabled={busy !== null}
              accessibilityRole="button"
              accessibilityLabel={`Remind me ${p.label}, ${formatReminderDateLong(p.date)}`}
              accessibilityState={{ disabled: busy !== null, busy: busy === p.key }}
            >
              <View style={styles.presetText}>
                <Text style={styles.presetLabel}>{p.label}</Text>
                <Text style={styles.presetDate}>{formatReminderDate(p.date)}</Text>
              </View>
              {busy === p.key ? <ActivityIndicator color={COLORS.primary} /> : null}
            </PressableScale>
          ))}
        </>
      )}

      {existing ? (
        <View style={styles.actions}>
          {scheduled ? (
            <PressableScale
              haptic={false}
              style={styles.secondaryBtn}
              onPress={cancel}
              disabled={busy !== null}
              accessibilityRole="button"
              accessibilityLabel="Cancel reminder"
              accessibilityState={{ disabled: busy !== null, busy: busy === "cancel" }}
            >
              <Text style={styles.secondaryText}>
                {busy === "cancel" ? "Cancelling…" : "Cancel reminder"}
              </Text>
            </PressableScale>
          ) : null}
          <PressableScale
            haptic={false}
            style={styles.secondaryBtn}
            onPress={remove}
            disabled={busy !== null}
            accessibilityRole="button"
            accessibilityLabel="Remove reminder"
            accessibilityState={{ disabled: busy !== null, busy: busy === "remove" }}
          >
            <Text style={styles.secondaryText}>
              {busy === "remove" ? "Removing…" : "Remove"}
            </Text>
          </PressableScale>
        </View>
      ) : null}

      {notice ? (
        <Text
          style={[styles.notice, notice.tone === "error" && styles.noticeError]}
          accessibilityLiveRegion="polite"
        >
          {notice.text}
        </Text>
      ) : null}

      {existing || notice?.tone === "success" ? (
        <PressableScale
          haptic={false}
          style={styles.linkBtn}
          onPress={() => router.push("/reminders")}
          accessibilityRole="link"
          accessibilityLabel="View all your reminders"
        >
          <Text style={styles.linkText}>View your reminders</Text>
        </PressableScale>
      ) : null}
    </View>
  );
}

function PanelHeader({ icon, title }: { icon: "bell" | "ring" | "off"; title: string }) {
  const Icon = icon === "ring" ? BellRing : icon === "off" ? BellOff : Bell;
  return (
    <View style={styles.header}>
      <Icon color={COLORS.gold} size={18} />
      <Text style={styles.headerText} accessibilityRole="header">
        {title}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    marginTop: SPACING.lg,
    padding: SPACING.md,
    borderRadius: 18,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.borderSoft,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.sm,
    marginBottom: SPACING.sm,
    ...editorialStyles.topFrame,
  },
  headerText: {
    flexShrink: 1,
    color: COLORS.text,
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: FONT_SIZE.subHeading,
  },
  copy: {
    color: COLORS.text,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.body,
    lineHeight: 22,
    marginTop: SPACING.xs,
  },
  small: {
    color: COLORS.subtitle,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.caption,
    lineHeight: 19,
    marginTop: SPACING.xs,
  },
  current: {
    padding: SPACING.md - 4,
    borderRadius: 14,
    backgroundColor: COLORS.elevated,
    marginBottom: SPACING.sm,
  },
  currentTitle: {
    color: COLORS.gold,
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: FONT_SIZE.caption,
    letterSpacing: 0.4,
  },
  currentDate: {
    color: COLORS.text,
    fontFamily: FONT_FAMILY.sansSemiBold,
    fontSize: FONT_SIZE.body,
    marginTop: 2,
  },
  preset: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.sm,
    minHeight: TOUCH_TARGET + 8,
    marginTop: SPACING.sm,
    paddingHorizontal: SPACING.md - 2,
    paddingVertical: SPACING.sm + 2,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  presetText: {
    flex: 1,
  },
  presetLabel: {
    color: COLORS.text,
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: FONT_SIZE.body,
  },
  presetDate: {
    color: COLORS.subtitle,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.caption,
    marginTop: 2,
  },
  actions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: SPACING.sm,
    marginTop: SPACING.md,
  },
  primaryBtn: {
    marginTop: SPACING.md,
    minHeight: TOUCH_TARGET,
    borderRadius: 24,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm + 2,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: CTA_BACKGROUND,
  },
  primaryText: {
    color: COLORS.white,
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: FONT_SIZE.body,
  },
  secondaryBtn: {
    minHeight: TOUCH_TARGET,
    borderRadius: 22,
    paddingHorizontal: SPACING.md + 2,
    paddingVertical: SPACING.sm + 2,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  secondaryText: {
    color: COLORS.text,
    fontFamily: FONT_FAMILY.sansSemiBold,
    fontSize: FONT_SIZE.caption,
  },
  notice: {
    marginTop: SPACING.md,
    color: COLORS.success,
    fontFamily: FONT_FAMILY.sansSemiBold,
    fontSize: FONT_SIZE.caption,
    lineHeight: 19,
  },
  noticeError: {
    color: "#FCA5A5",
  },
  linkBtn: {
    alignSelf: "flex-start",
    minHeight: TOUCH_TARGET,
    justifyContent: "center",
    marginTop: SPACING.xs,
  },
  linkText: {
    color: COLORS.gold,
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: FONT_SIZE.caption,
    textDecorationLine: "underline",
  },
});
