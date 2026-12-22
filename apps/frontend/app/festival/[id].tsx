import { useAppLanguage } from "../../providers/AppLanguageProvider";
import LocalizedTravelText from "../../components/language/LocalizedTravelText";
import { useMemo } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { StyleSheet, View } from "react-native";
import JourneyScreen, { Action, QueryFeedback, guideStyles as s } from "../../components/common/JourneyScreen";
import Text from "../../components/common/ReadableText";
import FestivalReminder from "../../components/festivals/FestivalReminder";
import FestivalPhoto from "../../components/festivals/FestivalPhoto";
import FestivalImpactPlanner from "../../components/festivals/FestivalImpactPlanner";
import { durationLabel, monthName, regionLabel } from "../../components/festivals/festivalFormat";
import { resolveFestivalGuide } from "../../components/festivals/festivalGuideData";
import { styles as cultureStyles } from "../../components/discovery/CultureControls";
import { GUIDE as G } from "../../constants/colors";
import { useApiQuery } from "../../hooks/useApiQuery";
import { getFestival } from "../../services/endpoints";

function occurrenceStatusLabel(status: string): string {
  if (status === "confirmed") return "Confirmed date window";
  if (status === "conflicting_sources") return "Conflicting sources — confirm locally";
  if (status === "unconfirmed_lunar") return "Lunar calendar estimate — confirm locally";
  return "Seasonal month only — exact dates unconfirmed";
}

export default function FestivalDetail() {
  const { t } = useAppLanguage();
  const params = useLocalSearchParams<{
    id: string;
    start?: string;
    end?: string;
    city?: string;
    state?: string;
  }>();
  const id = typeof params.id === "string" ? params.id : "";
  const { data: festival, loading, error, refetch } = useApiQuery(
    (signal) => getFestival(id, signal),
    [id]
  );

  const guide = useMemo(
    () => (festival ? resolveFestivalGuide(festival) : null),
    [festival]
  );
  const month = monthName(festival?.month);
  const primaryOccurrence = guide?.occurrences[0] ?? null;

  return (
    <JourneyScreen light title={festival?.name ?? "Festival guide"} parent="/festivals">
      <QueryFeedback loading={loading} error={error} retry={refetch} />
      {!loading && !error && festival && guide && (
        <>
          {/* Hero & Significance */}
          <View style={s.group}>
            <FestivalPhoto name={festival.name} />
            <Text style={s.secondary}>
              {[
                regionLabel(festival),
                guide.localityScope === "city"
                  ? "City-anchored venues"
                  : guide.localityScope === "state"
                    ? "Statewide celebration"
                    : "Pan-India celebration",
              ].join(" · ")}
            </Text>
            {!!guide.significance && (
              <View style={s.group}>
                <Text style={s.heading} accessibilityRole="header">
                  {t("screenSignificance")}</Text>
                <Text style={s.body}>{guide.significance}</Text>
              </View>
            )}
          </View>

          {/* Date details & uncertainty */}
          <View style={cultureStyles.card}>
            <Text style={s.heading} accessibilityRole="header">
              {t("screenDateDetailsVerification")}</Text>
            <Text style={s.body}>
              {[
                month ? `Usually in ${month}` : "Month unknown",
                durationLabel(festival.durationDays),
              ]
                .filter(Boolean)
                .join(" · ")}
            </Text>
            {primaryOccurrence ? (
              <View style={styles.metaBlock}>
                <Text style={s.body}>
                  Reference window ({primaryOccurrence.year}): {primaryOccurrence.startDate} to{" "}
                  {primaryOccurrence.endDate}
                </Text>
                <Text style={styles.badge}>
                  {occurrenceStatusLabel(primaryOccurrence.status)}
                </Text>
                {primaryOccurrence.alternateRange && (
                  <Text style={s.secondary}>
                    Alternate source ({primaryOccurrence.alternateRange.source}):{" "}
                    {primaryOccurrence.alternateRange.startDate} to{" "}
                    {primaryOccurrence.alternateRange.endDate}
                  </Text>
                )}
              </View>
            ) : (
              <Text style={styles.badge}>
                {occurrenceStatusLabel("seasonal_month_only")}
              </Text>
            )}
            {guide.uncertaintyNotes.map((note, idx) => (
              <Text key={`unc-${idx}`} style={s.secondary}>
                • {note}
              </Text>
            ))}
          </View>

          {/* Traditions */}
          {!!guide.traditions && (
            <View style={cultureStyles.card}>
              <Text style={s.heading} accessibilityRole="header">
                {t("screenTraditions")}</Text>
              <LocalizedTravelText text={guide.traditions} automatic style={s.body} />
            </View>
          )}

          {/* Regional food */}
          {guide.regionalFoods.length > 0 && (
            <View style={cultureStyles.card}>
              <Text style={s.heading} accessibilityRole="header">
                {t("screenRegionalFestiveFood")}</Text>
              <View style={s.row}>
                {guide.regionalFoods.map((food) => (
                  <View key={food} style={styles.pill}>
                    <Text style={s.body}>{food}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* Visitor etiquette */}
          {guide.etiquette.length > 0 && (
            <View style={cultureStyles.card}>
              <Text style={s.heading} accessibilityRole="header">
                {t("screenVisitorEtiquette")}</Text>
              {guide.etiquette.map((tip, idx) => (
                <Text key={`etq-${idx}`} style={s.body}>
                  • {tip}
                </Text>
              ))}
            </View>
          )}

          {/* Venues */}
          {guide.venues.length > 0 && (
            <View style={cultureStyles.card}>
              <Text style={s.heading} accessibilityRole="header">
                {t("screenKeyVenuesLocalities")}</Text>
              {guide.venues.map((venue) => (
                <View key={`${venue.name}-${venue.city}`} style={styles.venueRow}>
                  <Text style={s.body}>
                    {venue.name} · {venue.city}, {venue.state}
                  </Text>
                  {!!venue.note && <LocalizedTravelText text={venue.note} style={s.secondary} />}
                </View>
              ))}
            </View>
          )}

          {/* Confirmed access changes */}
          <View style={cultureStyles.card}>
            <Text style={s.heading} accessibilityRole="header">
              {t("screenConfirmedAccessChanges")}</Text>
            <LocalizedTravelText text={guide.accessEvidence.summary} style={s.body} />
            {guide.accessEvidence.affectedAreas.length > 0 && (
              <Text style={s.secondary}>
                Affected areas: {guide.accessEvidence.affectedAreas.join(", ")}
              </Text>
            )}
            {!!guide.accessEvidence.source && (
              <Text style={s.secondary}>
                Access source: {guide.accessEvidence.source}
                {guide.accessEvidence.verifiedAt ? ` (checked ${guide.accessEvidence.verifiedAt})` : ""}
              </Text>
            )}
          </View>

          {/* Plan around this date (D07 travel impact & calendar proposal preview) */}
          <FestivalImpactPlanner
            festival={festival}
            initialStart={typeof params.start === "string" ? params.start : undefined}
            initialEnd={typeof params.end === "string" ? params.end : undefined}
            initialCity={typeof params.city === "string" ? params.city : undefined}
            initialState={typeof params.state === "string" ? params.state : undefined}
          />

          {/* Festival reminders (signed-in, saved vs delivered distinction) */}
          <FestivalReminder
            festivalId={festival.id}
            festivalName={festival.name}
            month={festival.month}
          />

          {/* Sources and freshness */}
          <View style={cultureStyles.card}>
            <Text style={s.heading} accessibilityRole="header">
              {t("screenSourcesFreshness")}</Text>
            {guide.sources.map((src, idx) => (
              <Text key={`src-${idx}`} style={s.secondary}>
                • {src}
              </Text>
            ))}
            <Text style={s.secondary}>
              {guide.freshness
                ? `Last reviewed: ${guide.freshness}`
                : t("screenReviewDateNotRecordedOnCatalogEntry")}
            </Text>
          </View>
        </>
      )}
      <Action title={t("screenBrowseFestivalCalendar")} onPress={() => router.navigate("/festivals")} />
    </JourneyScreen>
  );
}

const styles = StyleSheet.create({
  metaBlock: { gap: 6 },
  badge: {
    color: G.action,
    fontWeight: "600",
  },
  pill: {
    backgroundColor: G.subtle,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  venueRow: { gap: 2 },
});
