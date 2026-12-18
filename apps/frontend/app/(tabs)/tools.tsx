import { useCallback, useMemo, useRef as useScrollRef, useState } from "react";
import { useFocusEffect } from "@react-navigation/native";
import { router, type Href } from "expo-router";
import {
  ChevronRight,
  CloudRain,
  CloudSun,
  Download,
  ExternalLink,
  Languages,
  MapPin,
  Navigation,
  PhoneCall,
  ShieldAlert,
  Wallet,
  type LucideIcon,
} from "lucide-react-native";
import { Linking, Platform, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { TextInput } from "../../components/common/EditorialControls";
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
  buildEssentialSearchUrl,
  ESSENTIAL_SERVICES,
  INDIA_EMERGENCY_NUMBERS,
  readBrowserToolsSummary,
  selectDestinationShortcuts,
  type BrowserToolsSummary,
  type EssentialService,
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
  const tourScroll = useScrollRef<ScrollView>(null);
  const plan = useAppStore((state) => state.activePlan);
  const { isSignedIn } = useAppAuth();
  const isWeb = Platform.OS === "web";

  const [summary, setSummary] = useState<BrowserToolsSummary>(EMPTY_SUMMARY);
  const [essentialArea, setEssentialArea] = useState(() => plan?.destination ?? "");
  const [selectedCityId, setSelectedCityId] = useState<string | null>(null);
  const [fallbackLink, setFallbackLink] = useState<{ label: string; url: string } | null>(null);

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

  const openEssential = (service: EssentialService) => {
    const targetArea = essentialArea.trim() || activeShortcut?.name || plan?.destination || "";
    const url = buildEssentialSearchUrl(service, targetArea);
    setFallbackLink(null);
    void Linking.openURL(url).catch(() => {
      setFallbackLink({ label: service.label, url });
    });
  };

  const spendingDetail =
    summary.ledgerCount > 0
      ? `${summary.ledgerCount} ${summary.ledgerCount === 1 ? "trip" : "trips"} · ${formatINR(summary.totalSpentPaise)} recorded on this browser`
      : "Set an INR budget, log expenses and export CSV on this browser";

  const offlineDetail = isWeb
    ? `${summary.offlineCount} of ${OFFLINE_PACK_LIMIT} regions saved · Text guides only (no maps or photos)`
    : "Available on web · Use Translate for offline Hindi phrases";

  return (
    <SafeAreaView style={s.screen} edges={["top", "left", "right"]}>
      <ScrollView ref={tourScroll} contentContainerStyle={s.page}>
        <View style={s.header}>
          <Text accessibilityRole="header" style={s.title}>
            Travel tools
          </Text>
          <Text style={s.subtitle}>
            Spending ledger, seven-day weather, offline text guides and nearby essentials in one place.
          </Text>
        </View>

        <View style={s.heroCard}>
          <Text style={s.eyebrow}>
            {plan?.destination ? `PREPARING FOR ${plan.destination.toUpperCase()}` : "TRAVEL PREPARATION"}
          </Text>
          <Text style={s.heroTitle}>
            {summary.ledgerCount > 0
              ? `${formatINR(summary.totalSpentPaise)} tracked across ${summary.ledgerCount} ${summary.ledgerCount === 1 ? "trip" : "trips"}`
              : "Keep your INR spending and offline guides ready"}
          </Text>
          <Text style={s.detail}>
            {summary.storageWarning
              ? "Some browser-local data could not be read. Open Trip spending or Offline regions to inspect."
              : isWeb
                ? `${summary.offlineCount} of ${OFFLINE_PACK_LIMIT} offline regional text guides saved on this browser.`
                : "Offline Hindi phrases are built into Translate."}
          </Text>
          <View style={s.actionRow}>
            <Action
              variant="primary"
              title={summary.ledgerCount > 0 ? "Open trip spending" : "Start trip spending ledger"}
              onPress={() =>
                router.push(
                  plan?.destination
                    ? { pathname: "/budget", params: { destination: plan.destination } }
                    : "/budget",
                )
              }
            />
          </View>
        </View>

        <Text accessibilityRole="header" style={s.heading}>
          Core utilities
        </Text>
        <View style={s.group}>
          <TourAnchor id="translate" scroll={tourScroll}>
            <ToolRow
              id={tourTargets.translate}
              title="Translate"
              detail="Type, speak or read offline Hindi phrases"
              icon={Languages}
              href="/(tabs)/translate"
            />
          </TourAnchor>
          <ToolRow
            title="Trip spending"
            detail={spendingDetail}
            icon={Wallet}
            href="/budget"
          />
          <ToolRow
            title="Weather"
            detail={
              plan?.destination
                ? `Seven-day forecast and rain check for ${plan.destination}`
                : "Seven-day forecast with India timestamps and rain guidance"
            }
            icon={CloudSun}
            href={
              plan?.destination
                ? { pathname: "/weather", params: { city: plan.destination } }
                : "/weather"
            }
          />
          <ToolRow
            title="Nearby stays & food"
            detail="Search restaurants and stays by city or location"
            icon={MapPin}
            href="/listings"
          />
          <ToolRow
            title="Offline regions"
            detail={offlineDetail}
            icon={Download}
            href="/offline"
            last={!hasActiveTrip}
          />
          {hasActiveTrip ? (
            <ToolRow
              title="Rain alternatives"
              detail={`Review indoor swaps for ${plan.destination}`}
              icon={CloudRain}
              href={{ pathname: "/rain-plan", params: { day: "0" } }}
              last
            />
          ) : null}
        </View>

        {shortcuts.length > 0 ? (
          <View style={s.card}>
            <Text style={s.eyebrow}>DESTINATION SHORTCUTS</Text>
            <Text style={s.heading}>Quick check by city</Text>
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
                      if (!essentialArea.trim()) setEssentialArea(city.name);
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
                    title={`Forecast · ${activeShortcut.name}`}
                    onPress={() =>
                      router.push({ pathname: "/weather", params: { city: activeShortcut.name } })
                    }
                  />
                  <Action
                    title="Stays & food"
                    onPress={() =>
                      router.push({ pathname: "/listings", params: { city: activeShortcut.name } })
                    }
                  />
                  {activeShortcut.stateName ? (
                    <Action
                      title={`Offline · ${activeShortcut.stateName}`}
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

        <View style={s.card}>
          <View style={s.cardTitleRow}>
            <ShieldAlert color={G.emphasis} size={20} />
            <Text accessibilityRole="header" style={s.heading}>
              Nearby essentials
            </Text>
          </View>
          <Text style={s.detail}>
            Search hospitals, pharmacies, ATMs, police stations or transit hubs. Links open Google Maps externally.
          </Text>
          <TextInput
            accessibilityLabel="City or area for nearby essentials"
            placeholder="City or area (e.g. Pune, Jaipur)"
            placeholderTextColor={G.secondary}
            value={essentialArea}
            onChangeText={setEssentialArea}
            style={s.input}
          />
          <View style={s.chipRow}>
            {ESSENTIAL_SERVICES.map((service) => (
              <PressableScale
                key={service.id}
                style={s.serviceChip}
                accessibilityLabel={`Find ${service.label}`}
                accessibilityHint={`${service.hint}. Opens Google Maps.`}
                onPress={() => openEssential(service)}
              >
                <Text style={s.serviceLabel}>{service.label}</Text>
                <ExternalLink color={G.action} size={14} />
              </PressableScale>
            ))}
          </View>
          {fallbackLink ? (
            <View style={s.fallbackBox}>
              <Text style={s.detail}>
                Could not open Maps automatically for {fallbackLink.label}. Copy or open:
              </Text>
              <Text selectable style={s.fallbackUrl}>
                {fallbackLink.url}
              </Text>
            </View>
          ) : null}

          <View style={s.helplineBlock}>
            <View style={s.cardTitleRow}>
              <PhoneCall color={G.action} size={18} />
              <Text style={s.helplineHeading}>India emergency reference numbers</Text>
            </View>
            <View style={s.helplineGrid}>
              {INDIA_EMERGENCY_NUMBERS.map((item) => (
                <View key={item.number} style={s.helplineItem}>
                  <Text style={s.helplineNumber}>{item.number}</Text>
                  <Text style={s.helplineLabel}>{item.label}</Text>
                  <Text style={s.helplineScope}>{item.scope}</Text>
                </View>
              ))}
            </View>
          </View>

          {hasActiveTrip ? (
            <View style={s.companionLink}>
              <ToolRow
                title="Active trip tools"
                detail="Open live stop tracking and essentials in Trip Companion"
                icon={Navigation}
                href={{ pathname: "/trip-companion", params: { trip: plan.trip_id, tools: "1" } }}
                last
              />
            </View>
          ) : null}
        </View>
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
  subtitle: { ...typeStyles.secondary, color: G.secondary },
  heading: { ...typeStyles.section, color: G.text },
  eyebrow: { color: G.emphasis, fontFamily: F.sansBold, fontSize: 12, letterSpacing: 0.8 },
  heroCard: {
    backgroundColor: G.surface,
    borderRadius: 16,
    padding: 16,
    gap: 10,
    borderWidth: 1,
    borderColor: G.line,
  },
  heroTitle: { color: G.text, fontFamily: F.display, fontSize: 22, lineHeight: 28 },
  actionRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 2 },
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
  input: {
    color: G.text,
    fontSize: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: G.edge,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: G.canvas,
    minHeight: 48,
  },
  serviceChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: G.subtle,
    borderWidth: 1,
    borderColor: G.line,
    minHeight: 44,
  },
  serviceLabel: { color: G.text, fontFamily: F.sansBold, fontSize: 14 },
  fallbackBox: {
    padding: 12,
    borderRadius: 12,
    backgroundColor: G.canvas,
    borderWidth: 1,
    borderColor: G.line,
    gap: 4,
  },
  fallbackUrl: { color: G.action, fontSize: 13 },
  helplineBlock: { gap: 10, paddingTop: 10, borderTopWidth: 1, borderColor: G.line },
  helplineHeading: { color: G.text, fontFamily: F.sansBold, fontSize: 15 },
  helplineGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  helplineItem: {
    flexGrow: 1,
    flexBasis: 145,
    padding: 10,
    borderRadius: 12,
    backgroundColor: G.canvas,
    borderWidth: 1,
    borderColor: G.line,
    gap: 2,
  },
  helplineNumber: { color: G.emphasis, fontFamily: F.sansBold, fontSize: 18 },
  helplineLabel: { color: G.text, fontFamily: F.sansBold, fontSize: 13 },
  helplineScope: { color: G.secondary, fontSize: 12, lineHeight: 17 },
  companionLink: { borderTopWidth: 1, borderColor: G.line, marginTop: 4 },
});
