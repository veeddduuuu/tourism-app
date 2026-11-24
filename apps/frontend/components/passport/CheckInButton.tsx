import React, { useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  ActivityIndicator,
  Linking,
  Platform,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router } from "expo-router";
import * as Location from "expo-location";
import { CircleCheck, CircleX, Info, LocateFixed, Stamp } from "lucide-react-native";

import PressableScale from "../common/PressableScale";
import { CTA_BACKGROUND } from "../festivals/StatusMessage";
import { formatDistance } from "./passportFormat";
import COLORS from "../../constants/colors";
import SPACING, { TOUCH_TARGET } from "../../constants/spacing";
import { FONT_FAMILY, FONT_SIZE } from "../../constants/typography";
import { useAppAuth } from "../../providers/authContext";
import { ApiError, checkInAtPlace, type CheckInResult } from "../../services/endpoints";

interface Props {
  placeId: string;
  placeName: string;
}

/** How long to wait for one GPS fix before giving up. */
const FIX_TIMEOUT_MS = 20_000;
/** Upper bound the server accepts for accuracyM. */
const MAX_ACCURACY_M = 100_000;

interface Outcome {
  tone: "success" | "info" | "error";
  title: string;
  body?: string;
  /** Show "View passport" (after a counted or already-counted visit). */
  passport?: boolean;
  retry?: boolean;
  signIn?: boolean;
  /** Android granted only approximate location — offer Settings. */
  settings?: boolean;
}

type Phase =
  | { kind: "idle" }
  | { kind: "explain" }
  | { kind: "locating" }
  | { kind: "submitting" }
  | { kind: "denied"; canAskAgain: boolean }
  | { kind: "services_off" }
  | { kind: "done"; outcome: Outcome };

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Location timed out")), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err: unknown) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

function openSettings() {
  Linking.openSettings().catch(() => {});
}

/**
 * Cultural Passport GPS check-in (§5.10, Gate 3 provisional rules).
 *
 * Location is requested only when the user taps, after saying why. One
 * high-accuracy fix is sent; the server measures the distance to the place's
 * catalog coordinates and decides. This is GPS proximity only — the copy
 * never claims the place was recognised.
 */
export default function CheckInButton({ placeId, placeName }: Props) {
  const { isLoaded, isSignedIn } = useAppAuth();
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const coarseOnly = useRef(false);

  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const update = (next: Phase) => {
    if (mounted.current) setPhase(next);
  };

  // One flow at a time — the permission check is async, so taps can stack.
  const inFlight = useRef(false);
  const run = (task: () => Promise<void>) => async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      await task();
    } finally {
      inFlight.current = false;
    }
  };

  const finish = (outcome: Outcome) => {
    update({ kind: "done", outcome });
    if (mounted.current && Platform.OS === "ios") {
      AccessibilityInfo.announceForAccessibility(
        [outcome.title, outcome.body].filter(Boolean).join(". ")
      );
    }
  };

  const describeResult = (result: CheckInResult, accuracyM: number): Outcome => {
    const { visit, duplicate, newlyAwarded, passport } = result;
    const { radiusM, maxAccuracyM, repeatWindowH } = passport.policy;

    if (duplicate) {
      return {
        tone: "info",
        title: repeatWindowH <= 24 ? "Already checked in here today" : "Already checked in here recently",
        body: `Your visit to ${placeName} is already in your passport.`,
        passport: true,
      };
    }

    if (visit.status === "verified") {
      const titles = newlyAwarded.map(
        (id) => passport.badges.find((b) => b.id === id)?.title ?? id
      );
      const where =
        visit.distanceM != null
          ? `GPS puts you about ${formatDistance(visit.distanceM)} from ${placeName}.`
          : `GPS puts you within ${radiusM} m of ${placeName}.`;
      const badges = titles.length
        ? ` New ${titles.length === 1 ? "badge" : "badges"}: ${titles.join(", ")}.`
        : "";
      return { tone: "success", title: "Checked in", body: where + badges, passport: true };
    }

    if (visit.rejectReason === "too_far") {
      return {
        tone: "error",
        title:
          visit.distanceM != null
            ? `You're about ${formatDistance(visit.distanceM)} away`
            : "You're too far away",
        body: `Check-in works within ${radiusM} m of ${placeName}. Move closer and try again.`,
        retry: true,
      };
    }

    // low_accuracy (or any other rejection the server adds later)
    return {
      tone: "error",
      title: "Location isn't precise enough, try outdoors",
      body: coarseOnly.current
        ? "Aaroh only has approximate location. Allow precise location in Settings, then try again."
        : `Your fix was about ±${Math.round(accuracyM)} m; check-in needs ${maxAccuracyM} m or better.`,
      retry: true,
      settings: coarseOnly.current,
    };
  };

  const describeError = (err: unknown): Outcome => {
    if (err instanceof ApiError) {
      if (err.status === 422 && err.code === "place_has_no_location") {
        return {
          tone: "error",
          title: "This place has no map location yet",
          body: "Check-in isn't available here until the place is added to the map.",
        };
      }
      if (err.status === 401) {
        return { tone: "error", title: "Please sign in again", body: "Your session has expired.", signIn: true };
      }
      if (err.status === 404) {
        return { tone: "error", title: "This place couldn't be found" };
      }
      if (err.status === 429) {
        return { tone: "error", title: "Too many check-ins", body: err.message, retry: true };
      }
      if (err.isNetworkError || err.isTimeout) {
        return {
          tone: "error",
          title: "Couldn't reach Aaroh",
          body: "Check your connection and try again.",
          retry: true,
        };
      }
      return {
        tone: "error",
        title: "Check-in didn't go through",
        body: err.requestId ? `Please try again. (ref ${err.requestId})` : "Please try again.",
        retry: true,
      };
    }
    return { tone: "error", title: "Check-in didn't go through", body: "Please try again.", retry: true };
  };

  /** Permission is granted: get one fix and let the server decide. */
  const locateAndCheckIn = async () => {
    update({ kind: "locating" });

    try {
      if (!(await Location.hasServicesEnabledAsync())) {
        update({ kind: "services_off" });
        return;
      }
    } catch {
      // Not supported on this platform — try for a fix anyway.
    }

    let fix: Location.LocationObject;
    try {
      fix = await withTimeout(
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Highest }),
        FIX_TIMEOUT_MS
      );
    } catch {
      finish({
        tone: "error",
        title: "Couldn't get a location fix",
        body: "Move to an open spot, outdoors if you can, and try again.",
        retry: true,
      });
      return;
    }

    const accuracyM = fix.coords.accuracy;
    if (accuracyM == null || !Number.isFinite(accuracyM)) {
      finish({
        tone: "error",
        title: "Location isn't precise enough, try outdoors",
        body: "This device didn't report how precise its location is.",
        retry: true,
      });
      return;
    }

    update({ kind: "submitting" });
    try {
      // Coordinates go straight to the server and are not kept on the device.
      const result = await checkInAtPlace({
        placeId,
        lat: fix.coords.latitude,
        lng: fix.coords.longitude,
        accuracyM: Math.min(Math.max(accuracyM, 0), MAX_ACCURACY_M),
      });
      finish(describeResult(result, accuracyM));
    } catch (err) {
      finish(describeError(err));
    }
  };

  /** Ask for foreground permission now (only ever from a tap). */
  const requestAndCheckIn = async () => {
    update({ kind: "locating" });
    let perm: Location.LocationPermissionResponse;
    try {
      perm = await Location.requestForegroundPermissionsAsync();
    } catch {
      finish({
        tone: "error",
        title: "Location isn't available",
        body: "This device couldn't provide a location.",
      });
      return;
    }
    if (!perm.granted) {
      update({ kind: "denied", canAskAgain: perm.canAskAgain });
      return;
    }
    coarseOnly.current = perm.android?.accuracy === "coarse";
    await locateAndCheckIn();
  };

  /** Tap on "Check in here": explain first unless permission is already on. */
  const start = async () => {
    let granted = false;
    try {
      const perm = await Location.getForegroundPermissionsAsync();
      granted = perm.granted;
      coarseOnly.current = perm.android?.accuracy === "coarse";
    } catch {
      granted = false;
    }
    if (granted) await locateAndCheckIn();
    else update({ kind: "explain" });
  };

  // ---- render ---------------------------------------------------------------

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
        <Header />
        <Text style={styles.copy}>
          Sign in to check in at {placeName} and collect Cultural Passport badges.
        </Text>
        <PrimaryButton
          label="Sign in to check in"
          onPress={() => router.push("/(auth)/login")}
        />
      </View>
    );
  }

  const working = phase.kind === "locating" || phase.kind === "submitting";
  const outcome = phase.kind === "done" ? phase.outcome : null;
  const hasActions = Boolean(
    outcome && (outcome.passport || outcome.retry || outcome.settings || outcome.signIn)
  );

  return (
    <View style={styles.panel}>
      <Header />

      {phase.kind === "explain" ? (
        <>
          <Text style={styles.copy}>
            To check in, Aaroh reads your location once, right now. The server
            measures how far you are from {placeName}; only that distance and how
            precise the fix was are kept with your visit — not your coordinates.
          </Text>
          <Text style={styles.small}>
            This shows you&apos;re near the place by GPS. It doesn&apos;t identify what
            you&apos;re looking at.
          </Text>
          <View style={styles.row}>
            <PrimaryButton
              label="Allow location and check in"
              onPress={run(requestAndCheckIn)}
              compact
            />
            <SecondaryButton label="Not now" onPress={() => update({ kind: "idle" })} />
          </View>
        </>
      ) : phase.kind === "denied" ? (
        <>
          <StatusLine tone="error" title="Location permission is off" />
          <Text style={styles.copy}>
            Check-in needs your location to measure the distance to {placeName}.
            {phase.canAskAgain
              ? " You can allow it and try again."
              : " Turn on location for Aaroh in Settings, then try again."}
          </Text>
          <View style={styles.row}>
            <SecondaryButton label="Try again" onPress={run(requestAndCheckIn)} />
            {Platform.OS !== "web" ? (
              <SecondaryButton label="Open settings" onPress={openSettings} />
            ) : null}
          </View>
        </>
      ) : phase.kind === "services_off" ? (
        <>
          <StatusLine tone="error" title="Location services are off" />
          <Text style={styles.copy}>
            Turn on location services for this device, then try again.
          </Text>
          <View style={styles.row}>
            <SecondaryButton label="Try again" onPress={run(locateAndCheckIn)} />
            {Platform.OS !== "web" ? (
              <SecondaryButton label="Open settings" onPress={openSettings} />
            ) : null}
          </View>
        </>
      ) : phase.kind === "done" ? (
        <>
          <StatusLine
            tone={phase.outcome.tone}
            title={phase.outcome.title}
            body={phase.outcome.body}
          />
          {hasActions ? (
            <View style={styles.row}>
              {phase.outcome.passport ? (
                <PrimaryButton
                  label="View your passport"
                  onPress={() => router.push("/passport")}
                  compact
                />
              ) : null}
              {phase.outcome.retry ? (
                <SecondaryButton label="Try again" onPress={run(start)} />
              ) : null}
              {phase.outcome.settings && Platform.OS !== "web" ? (
                <SecondaryButton label="Open settings" onPress={openSettings} />
              ) : null}
              {phase.outcome.signIn ? (
                <SecondaryButton label="Sign in" onPress={() => router.push("/(auth)/login")} />
              ) : null}
            </View>
          ) : null}
        </>
      ) : (
        <>
          <Text style={styles.copy}>
            At {placeName}? Check in to add it to your passport. Your location is
            read once, only when you tap.
          </Text>
          <PressableScale
            style={[styles.primaryBtn, working && styles.btnBusy]}
            onPress={run(start)}
            disabled={working}
            accessibilityRole="button"
            accessibilityLabel={`Check in at ${placeName}`}
            accessibilityState={{ disabled: working, busy: working }}
          >
            {working ? (
              <ActivityIndicator color={COLORS.white} />
            ) : (
              <LocateFixed color={COLORS.white} size={18} />
            )}
            <Text style={styles.primaryText}>
              {phase.kind === "locating"
                ? "Getting a GPS fix…"
                : phase.kind === "submitting"
                  ? "Checking you in…"
                  : "Check in here"}
            </Text>
          </PressableScale>
        </>
      )}
    </View>
  );
}

function Header() {
  return (
    <View style={styles.header}>
      <Stamp color={COLORS.gold} size={18} />
      <Text style={styles.headerText} accessibilityRole="header">
        Cultural Passport
      </Text>
    </View>
  );
}

function StatusLine({
  tone,
  title,
  body,
}: {
  tone: Outcome["tone"];
  title: string;
  body?: string;
}) {
  const Icon = tone === "success" ? CircleCheck : tone === "info" ? Info : CircleX;
  const color = tone === "success" ? COLORS.success : tone === "info" ? COLORS.gold : COLORS.error;
  return (
    <View style={styles.status} accessibilityLiveRegion="polite">
      <Icon color={color} size={20} />
      <View style={styles.statusText}>
        <Text style={styles.statusTitle}>{title}</Text>
        {body ? <Text style={styles.small}>{body}</Text> : null}
      </View>
    </View>
  );
}

function PrimaryButton({
  label,
  onPress,
  compact,
}: {
  label: string;
  onPress: () => void;
  compact?: boolean;
}) {
  return (
    <PressableScale
      style={[styles.primaryBtn, compact && styles.compactBtn]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Text style={styles.primaryText}>{label}</Text>
    </PressableScale>
  );
}

function SecondaryButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <PressableScale
      haptic={false}
      style={styles.secondaryBtn}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Text style={styles.secondaryText}>{label}</Text>
    </PressableScale>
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
  },
  small: {
    color: COLORS.subtitle,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.caption,
    lineHeight: 19,
    marginTop: SPACING.xs,
  },
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: SPACING.sm,
    marginTop: SPACING.md,
  },
  status: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: SPACING.sm + 2,
    marginBottom: SPACING.xs,
  },
  statusText: {
    flex: 1,
  },
  statusTitle: {
    color: COLORS.text,
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: FONT_SIZE.body,
  },
  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: SPACING.sm,
    marginTop: SPACING.md,
    minHeight: TOUCH_TARGET + 4,
    paddingHorizontal: SPACING.lg - 4,
    paddingVertical: SPACING.sm + 4,
    borderRadius: 26,
    backgroundColor: CTA_BACKGROUND,
  },
  compactBtn: {
    marginTop: 0,
    minHeight: TOUCH_TARGET,
  },
  btnBusy: {
    opacity: 0.85,
  },
  primaryText: {
    flexShrink: 1,
    color: COLORS.white,
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: FONT_SIZE.body,
    textAlign: "center",
  },
  secondaryBtn: {
    minHeight: TOUCH_TARGET,
    paddingHorizontal: SPACING.md + 2,
    paddingVertical: SPACING.sm + 2,
    borderRadius: 22,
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
});
