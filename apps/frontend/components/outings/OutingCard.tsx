import React from "react";
import { Image } from "expo-image";
import { Linking, StyleSheet, View } from "react-native";
import { router } from "expo-router";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  CloudRain,
  Compass,
  ExternalLink,
  IndianRupee,
  MapPin,
  Sparkles,
} from "lucide-react-native";
import Text from "../common/ReadableText";
import Button from "../common/Button";
import SavePlaceButton from "../common/SavePlaceButton";
import { Pressable } from "../common/EditorialControls";
import { GUIDE as G } from "../../constants/colors";
import { FONT_FAMILY, typeStyles } from "../../constants/typography";
import SPACING from "../../constants/spacing";
import {
  formatMinutes,
  type OutingRecommendation,
} from "../../lib/outings";

interface OutingCardProps {
  item: OutingRecommendation;
  onPlanTrip: (item: OutingRecommendation) => void;
  compact?: boolean;
}

const REASON_LABELS: Record<string, string> = {
  closed_now: "Closed at selected time",
  exceeds_duration: "Exceeds time window (with return)",
  outside_radius: "Beyond chosen distance",
  over_budget: "Above budget",
  rain_exposed: "Outdoor · exposed to rain",
};

export default function OutingCard({ item, onPlanTrip, compact = false }: OutingCardProps) {
  const { place, feasibility, timing, timings, cost, indoorSuitability, isOverlooked } = item;
  const heroImage = place.images[0] ?? null;

  const badgeStyle =
    feasibility === "feasible"
      ? styles.badgeOk
      : feasibility === "partial_evidence"
        ? styles.badgeWarn
        : styles.badgeBlocked;

  const badgeTextColor =
    feasibility === "feasible"
      ? G.success
      : feasibility === "partial_evidence"
        ? G.warning
        : G.danger;

  const badgeLabel =
    feasibility === "feasible"
      ? "Feasible"
      : feasibility === "partial_evidence"
        ? "Check missing details"
        : item.infeasibleReasons.map((r) => REASON_LABELS[r] ?? r).join(" · ");

  return (
    <View
      style={styles.card}
      accessibilityRole="summary"
      accessibilityLabel={`${place.name}, ${badgeLabel}`}
    >
      {!!heroImage && !compact && (
        <View style={styles.mediaWrap}>
          <Image
            source={{ uri: heroImage }}
            style={styles.media}
            contentFit="cover"
            transition={200}
            accessibilityLabel={`Photo of ${place.name}`}
          />
          {place.attribution?.imageCredit && (
            <Text style={styles.credit}>{place.attribution.imageCredit}</Text>
          )}
        </View>
      )}

      <View style={styles.body}>
        <View style={styles.badgeRow}>
          <View style={[styles.badge, badgeStyle]}>
            {feasibility === "feasible" ? (
              <CheckCircle2 size={14} color={badgeTextColor} />
            ) : (
              <AlertTriangle size={14} color={badgeTextColor} />
            )}
            <Text style={[styles.badgeText, { color: badgeTextColor }]}>{badgeLabel}</Text>
          </View>

          {isOverlooked && (
            <View style={[styles.badge, styles.badgeAccent]}>
              <Sparkles size={13} color={G.emphasis} />
              <Text style={[styles.badgeText, { color: G.emphasis }]}>Lesser-known</Text>
            </View>
          )}

          {(indoorSuitability === "indoor" || indoorSuitability === "covered") && (
            <View style={[styles.badge, styles.badgeIndoor]}>
              <CloudRain size={13} color={G.action} />
              <Text style={[styles.badgeText, { color: G.action }]}>
                {indoorSuitability === "indoor" ? "Indoor" : "Sheltered"}
              </Text>
            </View>
          )}
        </View>

        <View style={styles.titleBlock}>
          <Text style={styles.placeTitle}>{place.name}</Text>
          <Text style={styles.subtitle}>
            {[place.category, place.cityName, place.stateName].filter(Boolean).join(" · ")}
          </Text>
        </View>

        <Text style={styles.whyText}>{item.whyRecommended}</Text>

        {/* Time, return leg & cost breakdown */}
        <View style={styles.factsBox}>
          <View style={styles.factRow}>
            <MapPin size={15} color={G.action} />
            <Text style={styles.factText}>
              {timing.distanceKm !== null && timing.outboundMin !== null && timing.returnMin !== null
                ? `~${timing.roadDistanceKm?.toFixed(1)} km road · ${formatMinutes(timing.outboundMin)} go + ${formatMinutes(timing.dwellMin)} visit + ${formatMinutes(timing.returnMin)} return = ${formatMinutes(timing.totalMin)}`
                : `Estimated visit ${formatMinutes(timing.dwellMin)} · travel & return unverified (missing coordinates)`}
            </Text>
          </View>

          <View style={styles.factRow}>
            <Clock size={15} color={timings.status === "closed" ? G.danger : G.action} />
            <Text style={[styles.factText, timings.status === "closed" && { color: G.danger }]}>
              {timings.summary}
              {timings.nextOpenHint ? ` ${timings.nextOpenHint}` : ""}
            </Text>
          </View>

          <View style={styles.factRow}>
            <IndianRupee size={15} color={cost.status === "verified_over" ? G.danger : G.action} />
            <Text style={[styles.factText, cost.status === "verified_over" && { color: G.danger }]}>
              {cost.summary}
            </Text>
          </View>
        </View>

        {cost.unverifiedNotes.length > 0 && (
          <View style={styles.noteBox}>
            {cost.unverifiedNotes.map((note, idx) => (
              <Text key={idx} style={styles.noteText}>
                • {note}
              </Text>
            ))}
          </View>
        )}

        {/* Provenance / source */}
        <View style={styles.sourceRow}>
          <Text style={styles.sourceText}>{item.sourceLabel}</Text>
          {!!item.sourceUrl && (
            <Pressable
              accessibilityLabel={`Open source for ${place.name}`}
              onPress={() => void Linking.openURL(item.sourceUrl!)}
              style={styles.sourceLink}
            >
              <ExternalLink size={14} color={G.action} />
              <Text style={styles.sourceLinkText}>Source</Text>
            </Pressable>
          )}
        </View>

        {/* Actions: one primary action + save + trip handoff */}
        <View style={styles.actionsRow}>
          <Button
            title="View place"
            variant="primary"
            icon={<Compass size={16} color={G.inverse} />}
            onPress={() => router.push({ pathname: "/destination/[id]", params: { id: place.id } })}
          />
          <Button
            title="Plan as trip"
            variant="secondary"
            onPress={() => onPlanTrip(item)}
          />
          <SavePlaceButton id={place.id} light />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: G.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: G.line,
    overflow: "hidden",
  },
  mediaWrap: {
    position: "relative",
    backgroundColor: G.subtle,
  },
  media: {
    width: "100%",
    height: 176,
  },
  credit: {
    ...typeStyles.secondary,
    fontSize: 12,
    color: G.secondary,
    paddingHorizontal: SPACING.md,
    paddingVertical: 6,
    backgroundColor: G.canvas,
  },
  body: {
    padding: SPACING.md,
    gap: 12,
  },
  badgeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  badgeOk: { backgroundColor: "#E4F3EC" },
  badgeWarn: { backgroundColor: "#FDF3DF" },
  badgeBlocked: { backgroundColor: "#FCE8E9" },
  badgeAccent: { backgroundColor: "#F9ECE5" },
  badgeIndoor: { backgroundColor: G.subtle },
  badgeText: {
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: 12,
    lineHeight: 16,
  },
  titleBlock: {
    gap: 2,
  },
  placeTitle: {
    fontFamily: "PlayfairDisplay_700Bold",
    fontSize: 22,
    lineHeight: 28,
    color: G.text,
  },
  subtitle: {
    ...typeStyles.secondary,
    color: G.secondary,
    textTransform: "capitalize",
  },
  whyText: {
    ...typeStyles.body,
    color: G.text,
  },
  factsBox: {
    backgroundColor: G.canvas,
    borderRadius: 12,
    padding: 12,
    gap: 8,
    borderWidth: 1,
    borderColor: G.line,
  },
  factRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  factText: {
    ...typeStyles.secondary,
    color: G.text,
    flex: 1,
  },
  noteBox: {
    gap: 4,
    paddingHorizontal: 4,
  },
  noteText: {
    ...typeStyles.secondary,
    fontSize: 13,
    color: G.secondary,
  },
  sourceRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: G.line,
    paddingTop: 10,
  },
  sourceText: {
    ...typeStyles.secondary,
    fontSize: 12,
    color: G.secondary,
    flexShrink: 1,
  },
  sourceLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: G.subtle,
    minHeight: 36,
    minWidth: 44,
  },
  sourceLinkText: {
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: 12,
    color: G.action,
  },
  actionsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    alignItems: "center",
    paddingTop: 4,
  },
});
