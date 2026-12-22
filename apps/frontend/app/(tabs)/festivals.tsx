import LocalizedTravelText from "../../components/language/LocalizedTravelText";
import { useAppLanguage } from "../../providers/AppLanguageProvider";
import { useEffect, useMemo, useState } from "react";
import { StyleSheet, TextInput, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import JourneyScreen, { Action, QueryFeedback, guideStyles as s } from "../../components/common/JourneyScreen";
import Text from "../../components/common/ReadableText";
import PressableScale from "../../components/common/PressableScale";
import { Choice, RegionPicker, styles as cultureStyles } from "../../components/discovery/CultureControls";
import { getCatalogStates } from "../../services/endpoints/catalog";
import { getCities } from "../../services/endpoints/places";
import FestivalCard from "../../components/cards/FestivalCard";
import MonthSelector from "../../components/festivals/MonthSelector";
import {
  durationLabel,
  festivalImage,
  monthName,
  regionLabel,
} from "../../components/festivals/festivalFormat";
import {
  filterFestivalsForCalendar,
  matchScopeLabel,
  type CalendarFestivalItem,
  type CalendarViewMode,
} from "../../components/festivals/festivalCalendar";
import {
  parseIsoDate,
  visitWindowFromTrip,
  type VisitWindowInput,
} from "../../components/festivals/festivalImpact";
import { GUIDE as G } from "../../constants/colors";
import { typeStyles } from "../../constants/typography";
import { getFestivals, type Festival } from "../../services/endpoints";
import { useApiQuery } from "../../hooks/useApiQuery";
import { useAppStore } from "../../stores/appStore";

const LIMIT = 50;

const VIEW_MODES: { key: CalendarViewMode; label: string }[] = [
  { key: "month", label: "Month" },
  { key: "agenda", label: "Agenda" },
  { key: "city", label: "City" },
  { key: "state", label: "State" },
  { key: "trip", label: "Trip dates" },
];

function toCard(entry: CalendarFestivalItem) {
  const f: Festival = entry.festival;
  const occ = entry.guide.occurrences[0];
  const dateLabel = occ ? `${occ.startDate} – ${occ.endDate}` : undefined;
  return {
    id: f.id,
    name: f.name,
    state: `${regionLabel(f)} · ${matchScopeLabel(entry.matchScope, f.stateName)}`,
    month: monthName(f.month) ?? "",
    date: dateLabel,
    duration: durationLabel(f.durationDays) ?? undefined,
    description: [
      entry.overlapSummary,
      entry.uncertaintyLabel,
      f.description ?? "",
    ]
      .filter(Boolean)
      .join(" · "),
    image: { uri: festivalImage(f.name) },
  };
}

export default function FestivalsScreen() {
  const { t } = useAppLanguage();
  const params = useLocalSearchParams<{ state?: string; city?: string; view?: string }>();
  const initialState = typeof params.state === "string" ? params.state : null;
  const initialCity = typeof params.city === "string" ? params.city : null;
  const activePlan = useAppStore((st) => st.activePlan ?? st.savedPlan);

  const [viewMode, setViewMode] = useState<CalendarViewMode>(() => {
    if (params.view === "agenda" || params.view === "city" || params.view === "state" || params.view === "trip") {
      return params.view;
    }
    if (initialCity) return "city";
    if (initialState) return "state";
    return "month";
  });
  const [state, setState] = useState<string | null>(initialState);
  const [city, setCity] = useState<string | null>(initialCity);
  const [cityQuery, setCityQuery] = useState("");
  const [month, setMonth] = useState<number | null>(() =>
    initialState ? null : new Date().getMonth() + 1
  );

  // Manual visit window state for Trip dates view (falls back when no active trip exists or user edits)
  const [useActiveTrip, setUseActiveTrip] = useState(Boolean(activePlan?.start_date));
  const [tripStart, setTripStart] = useState(() => activePlan?.start_date ?? "2027-01-14");
  const [tripEnd, setTripEnd] = useState(() => activePlan?.end_date ?? "2027-01-17");
  const [tripCity, setTripCity] = useState(() => activePlan?.destination ?? "");
  const [tripState, setTripState] = useState("");

  useEffect(() => {
    if (initialState) {
      setState(initialState);
      setMonth(null);
      setViewMode("state");
    }
  }, [initialState]);

  const directory = useApiQuery(getCatalogStates);
  const citiesQ = useApiQuery((signal) => getCities(undefined, signal));

  // Fetch full festival list (up to LIMIT) for agenda/city/trip views; apply API filters on month/state views
  const queryMonth = viewMode === "month" ? (month ?? undefined) : undefined;
  const { data, loading, error, refetch } = useApiQuery(
    (signal) => getFestivals({ month: queryMonth, limit: LIMIT }, signal),
    [queryMonth]
  );

  const selectedCityObj = useMemo(
    () =>
      (citiesQ.data ?? []).find(
        (c) => c.name.trim().toLowerCase() === (city ?? "").trim().toLowerCase()
      ) ?? null,
    [citiesQ.data, city]
  );

  const matchingCities = useMemo(() => {
    const q = cityQuery.trim().toLowerCase();
    const list = citiesQ.data ?? [];
    if (!q) return list.slice(0, 12);
    return list
      .filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          (c.stateName ?? "").toLowerCase().includes(q)
      )
      .slice(0, 12);
  }, [citiesQ.data, cityQuery]);

  const tripDateError = useMemo(() => {
    if (viewMode !== "trip") return null;
    if (useActiveTrip && activePlan) return null;
    const sDate = parseIsoDate(tripStart);
    const eDate = parseIsoDate(tripEnd);
    if (!sDate || !eDate) return "Enter valid YYYY-MM-DD dates to check festival overlap.";
    if (sDate > eDate) return "End date must be on or after the start date.";
    return null;
  }, [viewMode, useActiveTrip, activePlan, tripStart, tripEnd]);

  const tripWindow: VisitWindowInput | null = useMemo(() => {
    if (viewMode !== "trip") return null;
    if (useActiveTrip && activePlan) return visitWindowFromTrip(activePlan);
    if (tripDateError) return null;
    return {
      startDate: tripStart.trim(),
      endDate: tripEnd.trim(),
      city: tripCity.trim() || null,
      state: tripState.trim() || null,
    };
  }, [viewMode, useActiveTrip, activePlan, tripDateError, tripStart, tripEnd, tripCity, tripState]);

  const calendarItems = useMemo(() => {
    const rows = data?.items ?? [];
    return filterFestivalsForCalendar(rows, {
      mode: viewMode,
      month,
      state,
      city,
      cityState: selectedCityObj?.stateName ?? null,
      tripWindow,
    });
  }, [data, viewMode, month, state, city, selectedCityObj, tripWindow]);

  const selectedName = monthName(month);
  const headingText = useMemo(() => {
    if (viewMode === "month") return selectedName ? `During ${selectedName}` : "All months";
    if (viewMode === "agenda") return "Upcoming festival agenda";
    if (viewMode === "city") return city ? `Festivals around ${city}` : "Choose a city";
    if (viewMode === "state") return state ? `Festivals in ${state}` : "All states & Pan-India";
    return tripWindow
      ? `Overlapping ${tripWindow.startDate} to ${tripWindow.endDate}`
      : "Check your trip dates";
  }, [viewMode, selectedName, city, state, tripWindow]);

  const openPlan = (entry: CalendarFestivalItem) => {
    router.push({
      pathname: "/festival/[id]",
      params: {
        id: entry.festival.id,
        ...(tripWindow
          ? {
              start: tripWindow.startDate,
              end: tripWindow.endDate,
              ...(tripWindow.city ? { city: tripWindow.city } : {}),
              ...(tripWindow.state ? { state: tripWindow.state } : {}),
            }
          : city
            ? { city, ...(selectedCityObj?.stateName ? { state: selectedCityObj.stateName } : {}) }
            : state
              ? { state }
              : {}),
      },
    });
  };

  return (
    <JourneyScreen light aboveTabBar title={t("screenFestivalCalendar")} parent="/explore">
      {/* View switcher: Month, Agenda, City, State, Trip dates */}
      <View style={s.group}>
        <Text style={s.secondary}>{t("screenBrowseBy")}</Text>
        <View style={s.row}>
          {VIEW_MODES.map((m) => (
            <Choice
              key={m.key}
              label={`${m.label} view`}
              selected={viewMode === m.key}
              onPress={() => setViewMode(m.key)}
            >
              {m.label}
            </Choice>
          ))}
        </View>
      </View>

      {/* Mode-specific controls */}
      {viewMode === "month" && <MonthSelector value={month} onChange={setMonth} />}

      {viewMode === "state" && (
        <RegionPicker
          value={state}
          change={setState}
          names={directory.data?.map((item) => item.name) ?? []}
          retry={directory.error && !error ? directory.refetch : undefined}
        />
      )}

      {viewMode === "city" && (
        <View style={cultureStyles.card}>
          <Text style={s.body}>{t("screenFilterByCity")}</Text>
          <TextInput
            value={cityQuery}
            onChangeText={setCityQuery}
            placeholder={t("screenSearchACityEGPuneJaipur")}
            placeholderTextColor={G.secondary}
            accessibilityLabel={t("screenSearchCityForFestivals")}
            style={styles.input}
          />
          <View style={s.row}>
            <Choice label={t("screenAllCities")} selected={!city} onPress={() => setCity(null)}>
              All cities
            </Choice>
            {matchingCities.map((c) => (
              <Choice
                key={c.id}
                label={`City: ${c.name}`}
                selected={city === c.name}
                onPress={() => setCity(c.name)}
              >
                {c.name}
              </Choice>
            ))}
          </View>
          <Text style={s.secondary}>
            {t("screenStatewideAndPanIndiaCelebrationsAreLabelled")}</Text>
        </View>
      )}

      {viewMode === "trip" && (
        <View style={cultureStyles.card}>
          <Text style={s.body}>{t("screenCheckOverlapWithTripOrVisitDates")}</Text>
          {activePlan && (
            <View style={s.row}>
              <Choice
                label={t("screenUseActiveTripDates")}
                selected={useActiveTrip}
                onPress={() => setUseActiveTrip(true)}
              >
                Active trip ({activePlan.destination})
              </Choice>
              <Choice
                label={t("screenEnterCustomVisitWindow")}
                selected={!useActiveTrip}
                onPress={() => setUseActiveTrip(false)}
              >
                Custom dates
              </Choice>
            </View>
          )}
          {useActiveTrip && activePlan ? (
            <Text style={s.secondary}>
              Checking {activePlan.destination}: {activePlan.start_date} to {activePlan.end_date}.
            </Text>
          ) : (
            <View style={styles.form}>
              <View style={styles.fieldRow}>
                <View style={styles.field}>
                  <Text style={s.secondary}>{t("screenStartYyyyMmDd")}</Text>
                  <TextInput
                    value={tripStart}
                    onChangeText={setTripStart}
                    placeholder="2027-01-14"
                    placeholderTextColor={G.secondary}
                    accessibilityLabel={t("screenTripStartDate")}
                    autoCapitalize="none"
                    style={styles.input}
                  />
                </View>
                <View style={styles.field}>
                  <Text style={s.secondary}>{t("screenEndYyyyMmDd")}</Text>
                  <TextInput
                    value={tripEnd}
                    onChangeText={setTripEnd}
                    placeholder="2027-01-17"
                    placeholderTextColor={G.secondary}
                    accessibilityLabel={t("screenTripEndDate")}
                    autoCapitalize="none"
                    style={styles.input}
                  />
                </View>
              </View>
              <View style={styles.fieldRow}>
                <View style={styles.field}>
                  <Text style={s.secondary}>{t("screenCityOptional")}</Text>
                  <TextInput
                    value={tripCity}
                    onChangeText={setTripCity}
                    placeholder={t("screenEGPuneJaipur")}
                    placeholderTextColor={G.secondary}
                    accessibilityLabel={t("screenTripCity")}
                    style={styles.input}
                  />
                </View>
                <View style={styles.field}>
                  <Text style={s.secondary}>{t("screenStateOptional")}</Text>
                  <TextInput
                    value={tripState}
                    onChangeText={setTripState}
                    placeholder={t("screenEGMaharashtra")}
                    placeholderTextColor={G.secondary}
                    accessibilityLabel={t("screenTripState")}
                    style={styles.input}
                  />
                </View>
              </View>
              {tripDateError && (
                <Text accessibilityRole="alert" style={[s.secondary, { color: G.danger }]}>
                  {tripDateError}
                </Text>
              )}
            </View>
          )}
        </View>
      )}

      <Action title={t("screenMyFestivalReminders")} onPress={() => router.push("/reminders")} />

      <Text style={s.heading} accessibilityRole="header">
        {headingText}
      </Text>
      <Text style={s.secondary}>
        {t("screenMonthsAreSeasonalGuidesUnconfirmedLunarDates")}</Text>

      <QueryFeedback
        loading={loading}
        error={error}
        retry={() => {
          refetch();
          if (directory.error) directory.refetch();
        }}
        empty={
          !calendarItems.length
            ? viewMode === "trip"
              ? t("screenNoOverlappingFestivalsFoundForTheseDates")
              : t("screenNoFestivalsFoundForThisSelection")
            : undefined
        }
      />

      {!loading && !error && (
        <>
          {!calendarItems.length && (
            <Action
              title={t("screenShowAllMonths")}
              onPress={() => {
                setViewMode("month");
                setState(null);
                setCity(null);
                setMonth(null);
              }}
            />
          )}

          {viewMode === "agenda" || viewMode === "trip"
            ? calendarItems.map((entry) => (
                <View key={entry.festival.id} style={cultureStyles.card}>
                  <PressableScale
                    onPress={() => openPlan(entry)}
                    accessibilityLabel={`${entry.festival.name}, ${regionLabel(entry.festival)}`}
                  >
                    <Text style={s.heading}>{entry.festival.name}</Text>
                    <Text style={s.secondary}>
                      {[
                        monthName(entry.festival.month)
                          ? `Usually in ${monthName(entry.festival.month)}`
                          : "Month unknown",
                        durationLabel(entry.festival.durationDays),
                        matchScopeLabel(entry.matchScope, entry.festival.stateName),
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </Text>
                    {entry.overlapSummary && (
                      <Text style={[s.body, { color: G.action }]}>{entry.overlapSummary}</Text>
                    )}
                    {entry.uncertaintyLabel && (
                      <Text style={s.secondary}>{entry.uncertaintyLabel}</Text>
                    )}
                    {!!entry.festival.description && (
                      <LocalizedTravelText text={entry.festival.description} style={s.body} />
                    )}
                  </PressableScale>
                  <Action
                    title={t("screenPlanAroundThisDate")}
                    onPress={() => openPlan(entry)}
                  />
                </View>
              ))
            : calendarItems.map((entry) => (
                <FestivalCard key={entry.festival.id} item={toCard(entry)} light />
              ))}

          {data && data.total > data.items.length && (
            <Text style={s.body}>{t("screenChooseAMonthCityOrStateTo")}</Text>
          )}
        </>
      )}
    </JourneyScreen>
  );
}

const styles = StyleSheet.create({
  form: { gap: 10 },
  fieldRow: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  field: { flex: 1, minWidth: 140, gap: 4 },
  input: {
    ...typeStyles.body,
    color: G.text,
    backgroundColor: G.canvas,
    borderWidth: 1,
    borderColor: G.edge,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 44,
  },
});
