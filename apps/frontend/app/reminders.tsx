import { editorialStyles } from "../constants/editorialStyles";
import React, { useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { BellOff, Trash2 } from "lucide-react-native";

import PressableScale from "../components/common/PressableScale";
import COLORS from "../constants/colors";
import { FONT_FAMILY, FONT_SIZE } from "../constants/typography";
import SPACING, { TOUCH_TARGET } from "../constants/spacing";
import { MONTHS } from "../constants/festivalArt";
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
  const { isLoaded, isSignedIn } = useAppAuth();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const { data, loading, error, refetch } = useApiQuery(
    (signal) => (isSignedIn ? getReminders(signal) : Promise.resolve(null)),
    [isSignedIn]
  );

  const run = async (id: string, action: () => Promise<unknown>) => {
    setBusyId(id);
    setActionError(null);
    try {
      await action();
      refetch();
    } catch {
      setActionError("Couldn't update the reminder. Please try again.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <PressableScale
          onPress={() => router.canGoBack() ? router.back() : router.replace("/(tabs)/profile" as never)}
          style={styles.back}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <Text style={styles.backText}>‹ Back</Text>
        </PressableScale>
        <Text style={styles.title} accessibilityRole="header">
          Festival reminders
        </Text>

        {data?.delivery === "not_configured" ? (
          <Text style={styles.notice}>
            Reminders are saved to your account. Notifications aren&apos;t switched
            on yet, so check this list for what&apos;s coming up.
          </Text>
        ) : null}

        {actionError ? <Text style={styles.error}>{actionError}</Text> : null}

        {!isLoaded || (isSignedIn && loading) ? (
          <ActivityIndicator color={COLORS.primary} style={styles.spinner} />
        ) : !isSignedIn ? (
          <View style={styles.card}>
            <Text style={styles.cardText}>Sign in to set and see festival reminders.</Text>
            <PressableScale
              style={styles.btn}
              onPress={() => router.push("/(auth)/login")}
              accessibilityRole="button"
              accessibilityLabel="Sign in"
            >
              <Text style={styles.btnText}>Sign in</Text>
            </PressableScale>
          </View>
        ) : error ? (
          <View style={styles.card}>
            <Text style={styles.cardText}>Couldn&apos;t load your reminders.</Text>
            <PressableScale
              style={styles.btn}
              onPress={refetch}
              accessibilityRole="button"
              accessibilityLabel="Retry"
            >
              <Text style={styles.btnText}>Retry</Text>
            </PressableScale>
          </View>
        ) : !data?.items.length ? (
          <View style={styles.card}>
            <Text style={styles.cardText}>No reminders yet.</Text>
            <PressableScale
              style={styles.btn}
              onPress={() => router.push("/festivals")}
              accessibilityRole="button"
              accessibilityLabel="Browse festivals"
            >
              <Text style={styles.btnText}>Browse festivals</Text>
            </PressableScale>
          </View>
        ) : (
          data.items.map((r) => {
            const cancelled = r.deliveryState === "cancelled";
            const name = r.festivalName ?? "Festival";
            return (
              <View key={r.id} style={[styles.row, cancelled && styles.rowMuted]}>
                <PressableScale
                  style={styles.rowMain}
                  onPress={() => router.push(`/festival/${r.festivalId}`)}
                  accessibilityRole="button"
                  accessibilityLabel={`${name}, ${cancelled ? "cancelled" : whenLabel(r)}`}
                >
                  <Text style={styles.rowTitle}>{name}</Text>
                  <Text style={styles.rowMeta}>
                    {cancelled ? "Cancelled" : whenLabel(r)}
                    {r.festivalMonth ? ` · during ${MONTHS[r.festivalMonth - 1]}` : ""}
                  </Text>
                </PressableScale>
                {busyId === r.id ? (
                  <ActivityIndicator color={COLORS.primary} />
                ) : (
                  <>
                    {!cancelled ? (
                      <PressableScale
                        style={styles.iconBtn}
                        onPress={() => run(r.id, () => updateReminder(r.id, { cancelled: true }))}
                        accessibilityRole="button"
                        accessibilityLabel={`Cancel reminder for ${name}`}
                      >
                        <BellOff color={COLORS.subtitle} size={20} />
                      </PressableScale>
                    ) : null}
                    <PressableScale
                      style={styles.iconBtn}
                      onPress={() => run(r.id, () => deleteReminder(r.id))}
                      accessibilityRole="button"
                      accessibilityLabel={`Delete reminder for ${name}`}
                    >
                      <Trash2 color={COLORS.error} size={20} />
                    </PressableScale>
                  </>
                )}
              </View>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scroll: {
    paddingHorizontal: SPACING.lg - 4,
    paddingBottom: 60,
  },
  back: {
    alignSelf: "flex-start",
    minHeight: TOUCH_TARGET,
    justifyContent: "center",
  },
  backText: {
    color: COLORS.gold,
    fontFamily: FONT_FAMILY.sansSemiBold,
    fontSize: FONT_SIZE.body,
  },
  title: {
    color: COLORS.text,
    fontSize: FONT_SIZE.title,
    marginBottom: SPACING.md,
    ...editorialStyles.title,
  },
  notice: {
    color: COLORS.subtitle,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.caption,
    lineHeight: 19,
    marginBottom: SPACING.md,
  },
  error: {
    color: COLORS.error,
    fontFamily: FONT_FAMILY.sansMedium,
    fontSize: FONT_SIZE.caption,
    marginBottom: SPACING.sm,
  },
  spinner: {
    marginTop: SPACING.xl,
  },
  card: {
    padding: SPACING.md,
    gap: SPACING.sm + 4,
    ...editorialStyles.cultureCard,
  },
  cardText: {
    color: COLORS.text,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.body,
  },
  btn: {
    alignSelf: "flex-start",
    minHeight: TOUCH_TARGET,
    paddingHorizontal: SPACING.md + 2,
    borderRadius: 12,
    backgroundColor: COLORS.primaryStrong,
    justifyContent: "center",
  },
  btnText: {
    color: COLORS.white,
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: FONT_SIZE.body,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.xs,
    marginBottom: SPACING.sm + 2,
    paddingLeft: SPACING.md,
    paddingRight: SPACING.xs,
    borderRadius: 16,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.borderSoft,
  },
  rowMuted: {
    opacity: 0.6,
  },
  rowMain: {
    flex: 1,
    minHeight: TOUCH_TARGET + 16,
    justifyContent: "center",
    paddingVertical: SPACING.sm + 2,
  },
  rowTitle: {
    color: COLORS.text,
    fontSize: FONT_SIZE.body,
    ...editorialStyles.register,
  },
  rowMeta: {
    marginTop: 2,
    color: COLORS.subtitle,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.caption,
  },
  iconBtn: {
    width: TOUCH_TARGET,
    height: TOUCH_TARGET,
    alignItems: "center",
    justifyContent: "center",
  },
});
