import { editorialStyles } from "../constants/editorialStyles";
import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Linking, Platform, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Location from "expo-location";
import { Navigation } from "lucide-react-native";

import PressableScale from "../components/common/PressableScale";
import COLORS from "../constants/colors";
import { FONT_FAMILY, FONT_SIZE } from "../constants/typography";
import SPACING, { TOUCH_TARGET } from "../constants/spacing";
import { useApiQuery } from "../hooks/useApiQuery";
import { getPlace } from "../services/endpoints";

/** Initial bearing from point 1 to point 2, degrees clockwise from true north. */
function bearingDeg(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const y = Math.sin(toRad(lng2 - lng1)) * Math.cos(toRad(lat2));
  const x =
    Math.cos(toRad(lat1)) * Math.sin(toRad(lat2)) -
    Math.sin(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.cos(toRad(lng2 - lng1));
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

function distanceM(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const a =
    Math.sin(toRad(lat2 - lat1) / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(toRad(lng2 - lng1) / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.min(1, Math.sqrt(a)));
}

function formatDistance(m: number): string {
  return m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(m < 10_000 ? 1 : 0)} km`;
}

type Status = "idle" | "asking" | "denied" | "tracking" | "error";

/**
 * Place view: GPS distance and a compass arrow towards a catalog place.
 *
 * This is location context only — "you are near this place" — never visual
 * identification. Camera overlay and monument recognition wait on Gate 2
 * (recognition method, confidence and privacy policy).
 */
export default function PlaceViewScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const placeId = Array.isArray(id) ? id[0] : id;
  const { data: place, loading, error, refetch } = useApiQuery(
    (signal) => getPlace(placeId, signal),
    [placeId]
  );

  const [status, setStatus] = useState<Status>("idle");
  const [fix, setFix] = useState<Location.LocationObject | null>(null);
  const [heading, setHeading] = useState<number | null>(null);
  const [headingAccuracy, setHeadingAccuracy] = useState<number | null>(null);
  const subs = useRef<Location.LocationSubscription[]>([]);

  useEffect(
    () => () => {
      subs.current.forEach((s) => s.remove());
      subs.current = [];
    },
    []
  );

  const start = async () => {
    setStatus("asking");
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== "granted") {
        setStatus("denied");
        return;
      }
      subs.current.forEach((s) => s.remove());
      subs.current = [
        await Location.watchPositionAsync(
          { accuracy: Location.Accuracy.High, distanceInterval: 5 },
          (loc) => setFix(loc)
        ),
      ];
      // Compass heading is Android/iOS only; web shows distance without the arrow.
      if (Platform.OS !== "web") {
        subs.current.push(
          await Location.watchHeadingAsync((h) => {
            setHeading(h.trueHeading >= 0 ? h.trueHeading : h.magHeading);
            setHeadingAccuracy(h.accuracy);
          })
        );
      }
      setStatus("tracking");
    } catch {
      setStatus("error");
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={COLORS.primary} />
      </View>
    );
  }

  if (error || !place) {
    return (
      <View style={styles.center}>
        <Text style={styles.body}>Couldn&apos;t load this place.</Text>
        <PressableScale style={styles.btn} onPress={refetch} accessibilityRole="button" accessibilityLabel="Retry">
          <Text style={styles.btnText}>Retry</Text>
        </PressableScale>
      </View>
    );
  }

  const hasCoords = place.lat != null && place.lng != null;
  const coords = fix?.coords;
  const dist =
    hasCoords && coords ? distanceM(coords.latitude, coords.longitude, place.lat!, place.lng!) : null;
  const bearing =
    hasCoords && coords ? bearingDeg(coords.latitude, coords.longitude, place.lat!, place.lng!) : null;
  const arrow = bearing != null && heading != null ? (bearing - heading + 360) % 360 : null;
  const accuracyM = coords?.accuracy != null ? Math.round(coords.accuracy) : null;
  // Within the fix's own error circle we can't tell which way the place is.
  const tooCloseToPoint = dist != null && accuracyM != null && dist <= accuracyM;

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <PressableScale
        style={styles.back}
        onPress={() => router.canGoBack() ? router.back() : router.replace("/states" as never)}
        accessibilityRole="button"
        accessibilityLabel="Back"
      >
        <Text style={styles.backText}>← Back</Text>
      </PressableScale>

      <Text style={styles.kicker}>PLACE VIEW</Text>
      <Text style={styles.title} accessibilityRole="header">
        {place.name}
      </Text>
      <Text style={styles.caption}>
        Based on your phone&apos;s GPS and compass. Aaroh does not recognise
        monuments from the camera, so this shows where the place is, not what
        you are looking at.
      </Text>

      <View style={styles.dial}>
        {!hasCoords ? (
          <Text style={styles.body}>This place has no map location in our catalog yet.</Text>
        ) : status === "idle" || status === "asking" ? (
          <>
            <Text style={styles.body}>
              We need your location to show how far {place.name} is and which way to walk.
              It stays on your device.
            </Text>
            <PressableScale
              style={styles.btn}
              onPress={start}
              disabled={status === "asking"}
              accessibilityRole="button"
              accessibilityLabel="Use my location"
            >
              <Text style={styles.btnText}>{status === "asking" ? "Waiting…" : "Use my location"}</Text>
            </PressableScale>
          </>
        ) : status === "denied" ? (
          <>
            <Text style={styles.body}>
              Location permission is off, so we can&apos;t show distance or direction.
            </Text>
            <PressableScale
              style={styles.btn}
              onPress={() => Linking.openSettings()}
              accessibilityRole="button"
              accessibilityLabel="Open settings"
            >
              <Text style={styles.btnText}>Open settings</Text>
            </PressableScale>
            <PressableScale style={styles.link} onPress={start} accessibilityRole="button" accessibilityLabel="Try again">
              <Text style={styles.linkText}>Try again</Text>
            </PressableScale>
          </>
        ) : status === "error" ? (
          <>
            <Text style={styles.body}>Couldn&apos;t read your location. Check that location services are on.</Text>
            <PressableScale style={styles.btn} onPress={start} accessibilityRole="button" accessibilityLabel="Try again">
              <Text style={styles.btnText}>Try again</Text>
            </PressableScale>
          </>
        ) : dist == null ? (
          <ActivityIndicator color={COLORS.primary} />
        ) : (
          <>
            {arrow != null && !tooCloseToPoint ? (
              <View
                style={{ transform: [{ rotate: `${arrow}deg` }] }}
                accessible
                accessibilityLabel={`Direction arrow, ${Math.round(arrow)} degrees from where your phone points`}
              >
                <Navigation color={COLORS.primary} fill={COLORS.primary} size={96} />
              </View>
            ) : null}
            <Text style={styles.distance} accessibilityLiveRegion="polite">
              {tooCloseToPoint ? "You're at or very near this place" : `${formatDistance(dist)} away`}
            </Text>
            <Text style={styles.caption}>
              {fixQualityLine(accuracyM, headingAccuracy, arrow != null)}
            </Text>
          </>
        )}
      </View>
    </SafeAreaView>
  );
}

function fixQualityLine(accuracyM: number | null, headingAcc: number | null, hasArrow: boolean): string {
  const parts: string[] = [];
  if (accuracyM != null) parts.push(`GPS accurate to about ${formatDistance(accuracyM)}`);
  if (!hasArrow) parts.push("compass not available on this device");
  else if (headingAcc != null && headingAcc < 2) parts.push("compass needs calibration — move your phone in a figure 8");
  return parts.join(" · ");
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    paddingHorizontal: SPACING.lg - 4,
  },
  center: {
    flex: 1,
    backgroundColor: COLORS.background,
    alignItems: "center",
    justifyContent: "center",
    gap: SPACING.md,
    padding: SPACING.lg,
  },
  back: {
    alignSelf: "flex-start",
    minHeight: TOUCH_TARGET,
    justifyContent: "center",
  },
  backText: {
    color: COLORS.text,
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: FONT_SIZE.body,
  },
  kicker: {
    marginTop: SPACING.sm,
    color: COLORS.gold,
    fontFamily: FONT_FAMILY.sansExtraBold,
    fontSize: FONT_SIZE.small,
    letterSpacing: 1.2,
  },
  title: {
    color: COLORS.text,
    fontSize: FONT_SIZE.title,
    marginTop: SPACING.xs,
    ...editorialStyles.title,
  },
  caption: {
    marginTop: SPACING.sm,
    color: COLORS.subtitle,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.caption,
    lineHeight: 19,
    textAlign: "center",
  },
  dial: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: SPACING.md,
  },
  body: {
    color: COLORS.text,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.body,
    lineHeight: 22,
    textAlign: "center",
    ...editorialStyles.raisedCard,
  },
  distance: {
    color: COLORS.text,
    fontFamily: FONT_FAMILY.display,
    fontSize: FONT_SIZE.hero,
    textAlign: "center",
  },
  btn: {
    minHeight: TOUCH_TARGET + 4,
    paddingHorizontal: SPACING.lg,
    borderRadius: 24,
    backgroundColor: COLORS.primaryStrong,
    alignItems: "center",
    justifyContent: "center",
  },
  btnText: {
    color: COLORS.white,
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: FONT_SIZE.body,
  },
  link: {
    minHeight: TOUCH_TARGET,
    justifyContent: "center",
  },
  linkText: {
    color: COLORS.gold,
    fontFamily: FONT_FAMILY.sansSemiBold,
    fontSize: FONT_SIZE.body,
  },
});
