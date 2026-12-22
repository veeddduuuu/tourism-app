import { useAppLanguage } from "../../providers/AppLanguageProvider";
import { useCallback, useMemo, useRef as useScrollRef, useState } from "react";
import { useFocusEffect } from "@react-navigation/native";
import { router, type Href } from "expo-router";
import {
  ChevronRight,
  CloudRain,
  CloudSun,
  Download,
  Languages,
  MapPin,
  Navigation,
  ShieldAlert,
  Wallet,
  type LucideIcon,
} from "lucide-react-native";
import { Platform, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Action } from "../../components/common/JourneyScreen";
import PressableScale from "../../components/common/PressableScale";
import Text from "../../components/common/ReadableText";
import { TourAnchor } from "../../components/tour/Guidance";
import { GUIDE as G } from "../../constants/colors";
import { tourTargets } from "../../constants/navigation";
import { FONT_FAMILY as F, typeStyles } from "../../constants/typography";
import { useApiQuery } from "../../hooks/useApiQuery";
import { formatINR } from "../../lib/expenses";
import { OFFLINE_PACK_LIMIT } from "../../lib/offlinePacks";
import {
  readBrowserToolsSummary,
  selectDestinationShortcuts,
  type BrowserToolsSummary,
} from "../../lib/travelTools";
import { useAppAuth } from "../../providers/authContext";
import { getCities } from "../../services/endpoints/places";
import { useAppStore } from "../../stores/appStore";

function ToolRow({
  title,
  detail,
  href,
  icon: Icon,
  id,
  last = false,
}: {
  title: string;
  detail: string;
  href: Href;
  icon: LucideIcon;
  id?: string;
  last?: boolean;
}) {
  return (
    <PressableScale
      nativeID={id}
      style={[s.row, last ? s.rowLast : null]}
      accessibilityLabel={title}
      accessibilityHint={detail}
      onPress={() => router.push(href)}
    >
      <View style={s.icon}>
        <Icon color={G.action} size={22} />
      </View>
      <View style={s.copy}>
        <Text style={s.label}>{title}</Text>
        <Text style={s.detail}>{detail}</Text>
      </View>
      <ChevronRight color={G.secondary} size={20} />
    </PressableScale>
  );
}

const EMPTY_SUMMARY: BrowserToolsSummary = {
  ledgerCount: 0,
  totalSpentPaise: 0,
  latestLedgerName: null,
  offlineCount: 0,
  storageWarning: false,
};

export default function ToolsScreen() {
  const { t, direction } = useAppLanguage();
  const tourScroll = useScrollRef<ScrollView>(null);
  const plan = useAppStore((state) => state.activePlan);
  const { isSignedIn } = useAppAuth();
  const isWeb = Platform.OS === "web";

  const [summary, setSummary] = useState<BrowserToolsSummary>(EMPTY_SUMMARY);
  const [cityOpen, setCityOpen] = useState(false);
  const [selectedCityId, setSelectedCityId] = useState<string | null>(null);

  const cities = useApiQuery((signal) => getCities(undefined, signal));
  const shortcuts = useMemo(
    () => selectDestinationShortcuts(cities.data ?? [], plan?.destination, 6),
    [cities.data, plan?.destination],
  );
  const activeShortcut = useMemo(
    () => shortcuts.find((c) => c.id === selectedCityId) ?? shortcuts[0] ?? null,
    [shortcuts, selectedCityId],
  );

  useFocusEffect(
    useCallback(() => {
      if (!isWeb || typeof window === "undefined") {
        setSummary(EMPTY_SUMMARY);
        return;
      }
      setSummary(readBrowserToolsSummary(window.localStorage));
    }, [isWeb]),
  );

  const hasActiveTrip = !!plan?.itinerary.days.length && (!plan.saved_trip_id || isSignedIn);

  const spendingDetail =
    summary.ledgerCount > 0
      ? `${summary.ledgerCount} ${summary.ledgerCount === 1 ? "trip" : "trips"} · ${formatINR(summary.totalSpentPaise)} recorded on this browser`
      : t("tripSpendingDetail");

  const offlineDetail = isWeb
    ? `${summary.offlineCount} of ${OFFLINE_PACK_LIMIT} regions saved · Text guides only (no maps or photos)`
    : t("offlineRegionsDetail");

  return (
    <SafeAreaView style={[s.screen, { direction }]} edges={["top", "left", "right"]}>
      <ScrollView ref={tourScroll} contentContainerStyle={s.page}>
        <View style={s.header}>
          <Text accessibilityRole="header" style={s.title}>
            {t("travelTools")}
          </Text>
        </View>

        <View style={s.card}>
          <ToolRow title={t("nearbyEssentials")} detail={t("nearbyEssentialsDetail")} icon={ShieldAlert}
            href={{ pathname: "/nearby-essentials", params: { city: plan?.destination ?? "" } }} last={!hasActiveTrip} />
          {hasActiveTrip && <ToolRow title={t("activeTripTools")} detail={t("activeTripDetail")} icon={Navigation}
            href={{ pathname: "/trip-companion", params: { trip: plan.trip_id, tools: "1" } }} last />}
        </View>
        <Text accessibilityRole="header" style={s.heading}>
          {t("coreUtilities")}
        </Text>
        <View style={s.group}>
          <TourAnchor id="translate" scroll={tourScroll}>
            <ToolRow
              id={tourTargets.translate}
              title={t("translate")}
              detail={t("translationToolDetail")}
              icon={Languages}
              href="/(tabs)/translate"
            />
          </TourAnchor>
          <ToolRow
            title={t("tripSpending")}
            detail={spendingDetail}
            icon={Wallet}
            href="/budget"
          />
          <ToolRow
            title={t("weather")}
            detail={
              plan?.destination
                ? `${t("weatherDetail")} · ${plan.destination}`
                : t("weatherDetail")
            }
            icon={CloudSun}
            href={
              plan?.destination
                ? { pathname: "/weather", params: { city: plan.destination } }
                : "/weather"
            }
          />
          <ToolRow
            title={t("nearbyStays")}
            detail={t("nearbyStaysDetail")}
            icon={MapPin}
            href="/listings"
          />
          <ToolRow
            title={t("offlineRegions")}
            detail={offlineDetail}
            icon={Download}
            href="/offline"
            last={!hasActiveTrip}
          />
          {hasActiveTrip ? (
            <ToolRow
              title={t("rainAlternatives")}
              detail={`${t("rainDetail")} · ${plan.destination}`}
              icon={CloudRain}
              href={{ pathname: "/rain-plan", params: { day: "0" } }}
              last
            />
          ) : null}
        </View>

        {shortcuts.length > 0 && <Action title={cityOpen ? t("hideCityShortcuts") : t("cityShortcuts")} onPress={() => setCityOpen(!cityOpen)} />}
        {cityOpen && shortcuts.length > 0 ? (
          <View style={s.card}>
            <Text style={s.eyebrow}>{t("cityShortcuts")}</Text>
            <Text style={s.heading}>{t("quickCity")}</Text>
            <View style={s.chipRow}>
              {shortcuts.map((city) => {
                const selected = activeShortcut?.id === city.id;
                return (
                  <Action
                    key={city.id}
                    variant={selected ? "primary" : "secondary"}
                    title={`${selected ? "✓ " : ""}${city.name}`}
                    onPress={() => {
                      setSelectedCityId(city.id);
                    }}
                  />
                );
              })}
            </View>
            {activeShortcut ? (
              <View style={s.shortcutActions}>
                <Text style={s.detail}>
                  {activeShortcut.name}
                  {activeShortcut.stateName ? ` · ${activeShortcut.stateName}` : ""}
                </Text>
                <View style={s.chipRow}>
                  <Action
                    title={`${t("forecast")} · ${activeShortcut.name}`}
                    onPress={() =>
                      router.push({ pathname: "/weather", params: { city: activeShortcut.name } })
                    }
                  />
                  <Action
                    title={t("nearbyStays")}
                    onPress={() =>
                      router.push({ pathname: "/listings", params: { city: activeShortcut.name } })
                    }
                  />
                  {activeShortcut.stateName ? (
                    <Action
                      title={`${t("offline")} · ${activeShortcut.stateName}`}
                      onPress={() =>
                        router.push({
                          pathname: "/offline",
                          params: { region: activeShortcut.stateName ?? "" },
                        })
                      }
                    />
                  ) : null}
                </View>
              </View>
            ) : null}
          </View>
        ) : null}

      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: G.canvas },
  page: {
    padding: 16,
    paddingBottom: 32,
    gap: 16,
    flexGrow: 1,
    width: "100%",
    maxWidth: 760,
    alignSelf: "center",
  },
  header: { gap: 4, paddingTop: 4 },
  title: { ...typeStyles.headline, color: G.text },
  heading: { ...typeStyles.section, color: G.text },
  eyebrow: { color: G.emphasis, fontFamily: F.sansBold, fontSize: 12, letterSpacing: 0.8 },
  group: {
    backgroundColor: G.surface,
    borderRadius: 16,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: G.line,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderColor: G.line,
  },
  rowLast: { borderBottomWidth: 0 },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: G.subtle,
    alignItems: "center",
    justifyContent: "center",
  },
  copy: { flex: 1, gap: 3 },
  label: { ...typeStyles.action, color: G.text },
  detail: { ...typeStyles.secondary, color: G.secondary },
  card: {
    backgroundColor: G.surface,
    borderRadius: 16,
    padding: 16,
    gap: 12,
    borderWidth: 1,
    borderColor: G.line,
  },
  cardTitleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  shortcutActions: { gap: 8, paddingTop: 8, borderTopWidth: 1, borderColor: G.line },
});
