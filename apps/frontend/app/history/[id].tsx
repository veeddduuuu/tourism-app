import { useAppLanguage } from "../../providers/AppLanguageProvider";
import { useMemo } from "react";
import { router, useLocalSearchParams } from "expo-router";
import JourneyScreen, { Action, QueryFeedback, guideStyles as s } from "../../components/common/JourneyScreen";
import Text from "../../components/common/ReadableText";
import { eventDate } from "../../components/discovery/HistoryTimeline";
import VisualStoryReader from "../../components/history/VisualStoryReader";
import { CURATED_BY_ID, CURATED_MEDIA } from "../../constants/curatedMedia";
import { findPlaceEnrichment } from "../../constants/historyEnrichment";
import { useApiQuery } from "../../hooks/useApiQuery";
import { buildHistoryEntryDeck } from "../../lib/historyReader";
import { getHistory, getHistoryEntry, getPlace } from "../../services/endpoints";

export default function HistoryDetails() {
  const { t } = useAppLanguage();
  const { id: rawId } = useLocalSearchParams<{ id: string }>();
  const id = Array.isArray(rawId) ? rawId[0] : rawId;
  const { data, loading, error, refetch } = useApiQuery(
    (signal) => getHistoryEntry(id, signal),
    [id]
  );
  const entry = loading ? null : data;
  const placeId = entry?.placeId ?? null;

  const placeQuery = useApiQuery(
    (signal) => (placeId ? getPlace(placeId, signal) : Promise.resolve(null)),
    [placeId]
  );
  const relatedQuery = useApiQuery(
    (signal) => (placeId ? getHistory({ placeId, limit: 12 }, signal) : Promise.resolve(null)),
    [placeId]
  );

  const deck = useMemo(() => {
    if (!entry) return null;
    const place = placeQuery.data ?? null;
    const curated = entry.placeId ? CURATED_BY_ID.get(entry.placeId) ?? null : null;
    const enrichment = findPlaceEnrichment(entry.placeName ?? place?.name);
    const hasArchivalComparison = entry.placeId === CURATED_MEDIA[0].id;
    return buildHistoryEntryDeck({
      entry,
      place,
      relatedEntries: relatedQuery.data?.items ?? [],
      curated,
      enrichment,
      hasArchivalComparison,
    });
  }, [entry, placeQuery.data, relatedQuery.data]);

  return (
    <JourneyScreen light parent="/history" title={t("screenHistoricalEvent")}>
      <QueryFeedback
        loading={loading}
        error={error}
        retry={refetch}
        empty={!entry ? t("screenThisEventIsUnavailable") : undefined}
      />
      {entry && deck && (
        <>
          {!!eventDate(entry) && <Text style={s.secondary}>{eventDate(entry)}</Text>}
          <Text accessibilityRole="header" style={s.title}>
            {entry.eventTitle}
          </Text>
          {!!entry.placeName && <Text style={s.secondary}>{entry.placeName}</Text>}

          <VisualStoryReader
            deck={deck}
            route={`/history/${entry.id}`}
            extraActions={
              <>
                {entry.placeId === CURATED_MEDIA[0].id && (
                  <Action
                    title={t("screenCompareArchival2016TajPhotos")}
                    onPress={() => router.push("/monument-time")}
                  />
                )}
                {!!entry.placeId && (
                  <Action
                    title={`Landmark films${entry.placeName ? ` · ${entry.placeName}` : ""}`}
                    onPress={() =>
                      router.push({
                        pathname: "/videos",
                        params: {
                          placeId: entry.placeId!,
                          ...(entry.placeName ? { placeName: entry.placeName } : {}),
                        },
                      })
                    }
                  />
                )}
              </>
            }
          />
        </>
      )}
    </JourneyScreen>
  );
}
