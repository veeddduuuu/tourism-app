import { useAppLanguage } from "../../providers/AppLanguageProvider";
import React, { useEffect, useMemo, useState } from "react";
import { Linking, StyleSheet, Text, View } from "react-native";
import { LocateFixed, Minus, Plus } from "lucide-react-native";
import Svg, { Circle, G, Line, Rect, Text as SvgText } from "react-native-svg";

import COLORS from "../../constants/utilityColors";
import { FONT_FAMILY, FONT_SIZE } from "../../constants/typography";
import SPACING, { TOUCH_TARGET } from "../../constants/spacing";
import type { ListingsCenter } from "../../lib/listingsModel";
import type { Listing, ListingKind } from "../../services/contracts";
import PressableScale from "../common/PressableScale";
import TripMapCanvas from "../trip/TripMapCanvas";
import { fitViewport, type MapMarker, type MapStatus } from "../trip/tripMapModel";
import ListingCard from "./ListingCard";
import { distanceLabel } from "./format";

interface Props {
  listings: Listing[];
  center: ListingsCenter | null;
  kind: ListingKind;
  providerName: string;
  comparedIds: string[];
  onToggleCompare: (id: string) => void;
}

/**
 * Interactive map + accessible selectable pin list for stays and restaurants.
 * Falls back cleanly to a schematic coordinate view when tiles are offline.
 */
export default function ListingsMap({
  listings,
  center,
  kind,
  providerName,
  comparedIds,
  onToggleCompare,
}: Props) {
  const { t, language } = useAppLanguage();
  const mapped = useMemo(
    () =>
      listings.filter(
        (item): item is Listing & { lat: number; lng: number } =>
          item.lat != null && item.lng != null && Number.isFinite(item.lat) && Number.isFinite(item.lng),
      ),
    [listings],
  );

  const [selectedId, setSelectedId] = useState<string | null>(mapped[0]?.id ?? null);
  const [status, setStatus] = useState<MapStatus>("loading");
  const [retry, setRetry] = useState(0);
  const [slow, setSlow] = useState(false);
  const [recenter, setRecenter] = useState(0);
  const [zoom, setZoom] = useState({ step: 0, delta: 0 });
  const [creditError, setCreditError] = useState(false);

  useEffect(() => {
    setSelectedId((prev) => (prev && mapped.some((item) => item.id === prev) ? prev : mapped[0]?.id ?? null));
  }, [mapped]);

  useEffect(() => {
    if (status !== "loading") return;
    const timeout = setTimeout(() => setSlow(true), 32_000);
    return () => clearTimeout(timeout);
  }, [status, retry]);

  const markers = useMemo<MapMarker[]>(() => {
    const pins: MapMarker[] = mapped.map((item, idx) => ({
      id: item.id,
      lat: item.lat,
      lng: item.lng,
      label: String(idx + 1),
      color: item.id === selectedId ? "#994323" : "#075B53",
      kind: "stop",
    }));
    if (center) {
      pins.push({
        id: "center",
        lat: center.lat,
        lng: center.lng,
        label: "•",
        color: "#182E30",
        kind: "current",
      });
    }
    return pins;
  }, [center, mapped, selectedId]);

  const selected = mapped.find((item) => item.id === selectedId) ?? mapped[0] ?? null;
  const focusKey = `${center?.label ?? "none"}:${mapped.length}:${recenter}`;

  return (
    <View style={styles.wrap}>
      <View style={styles.frame}>
        <View style={styles.header}>
          <Text accessibilityRole="header" style={styles.title}>
            {kind === "hotels" ? `${t("screenNearbyStays")} · ${t("mapMode")}` : `${t("screenNearbyFood")} · ${t("mapMode")}`}
          </Text>
          <Text style={styles.caption}>
            {mapped.length} of {listings.length} listings have map coordinates
          </Text>
        </View>

        <View style={styles.stage}>
          <Schematic markers={markers} />
          {status !== "unavailable" && mapped.length > 0 ? (
            <View style={[StyleSheet.absoluteFill, status === "loading" && styles.hidden]}>
              <TripMapCanvas
                key={`${language}:${retry}`}
                language={language}
                markers={markers}
                focus={focusKey}
                zoom={zoom}
                onStatus={setStatus}
              />
            </View>
          ) : null}
          {status === "ready" && mapped.length > 0 ? (
            <View style={styles.controls}>
              <PressableScale
                accessibilityLabel={t("mapRecenter")}
                style={styles.mapBtn}
                onPress={() => setRecenter((v) => v + 1)}
              >
                <LocateFixed size={18} color={COLORS.text} />
              </PressableScale>
              <PressableScale
                accessibilityLabel={t("mapZoomIn")}
                style={styles.mapBtn}
                onPress={() => setZoom((z) => ({ step: z.step + 1, delta: 1 }))}
              >
                <Plus size={18} color={COLORS.text} />
              </PressableScale>
              <PressableScale
                accessibilityLabel={t("mapZoomOut")}
                style={styles.mapBtn}
                onPress={() => setZoom((z) => ({ step: z.step + 1, delta: -1 }))}
              >
                <Minus size={18} color={COLORS.text} />
              </PressableScale>
            </View>
          ) : null}
        </View>

        <View style={styles.legend}>
          {center ? <LegendItem color="#182E30" label="Search center" /> : null}
          <LegendItem color="#075B53" label="Listing pin" />
          <LegendItem color="#994323" label="Selected" />
        </View>

        {mapped.length > 0 && (status === "unavailable" || (status === "loading" && slow)) ? (
          <PressableScale
            style={styles.attribution}
            onPress={() => {
              setStatus("loading");
              setSlow(false);
              setRetry((v) => v + 1);
            }}
          >
            <Text style={styles.note}>
              {t(status === "unavailable" ? "mapStreetUnavailable" : "mapStreetSlow")} · {t("retry")}
            </Text>
          </PressableScale>
        ) : null}

        {status === "ready" ? (
          <PressableScale
            accessibilityRole="link"
            style={styles.attribution}
            onPress={() => {
              void Linking.openURL("https://openfreemap.org/").catch(() => setCreditError(true));
            }}
          >
            <Text style={styles.note}>OpenFreeMap · © OpenMapTiles · © OpenStreetMap contributors</Text>
          </PressableScale>
        ) : null}
        {creditError ? (
          <Text accessibilityRole="alert" style={styles.note}>
            Could not open map credits link.
          </Text>
        ) : null}
      </View>

      {mapped.length === 0 ? (
        <Text style={styles.caption}>
          None of these listings include map coordinates. Switch to List view to inspect addresses.
        </Text>
      ) : (
        <>
          <Text style={styles.caption}>Select a numbered pin below to inspect it:</Text>
          <View style={styles.pinList} accessibilityRole="radiogroup" accessibilityLabel="Map pins">
            {mapped.map((item, idx) => {
              const active = item.id === selected?.id;
              const dist = distanceLabel(item.distanceKm)?.text;
              return (
                <PressableScale
                  key={item.id}
                  style={[styles.pinChip, active && styles.pinChipOn]}
                  onPress={() => setSelectedId(item.id)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: active }}
                  accessibilityLabel={`Pin ${idx + 1}: ${item.name}${dist ? `, ${dist}` : ""}`}
                >
                  <Text style={[styles.pinText, active && styles.pinTextOn]}>
                    {idx + 1}. {item.name}
                    {dist ? ` · ${dist}` : ""}
                  </Text>
                </PressableScale>
              );
            })}
          </View>
          {selected ? (
            <ListingCard
              listing={selected}
              kind={kind}
              providerName={providerName}
              compared={comparedIds.includes(selected.id)}
              compareDisabled={comparedIds.length >= 3}
              onToggleCompare={() => onToggleCompare(selected.id)}
            />
          ) : null}
        </>
      )}
    </View>
  );
}

function LegendItem({ color, label }: { color: string; label: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text style={styles.note}>{label}</Text>
    </View>
  );
}

function Schematic({ markers }: { markers: MapMarker[] }) {
  const bounds = fitViewport(markers);
  return (
    <Svg aria-hidden width="100%" height="100%" viewBox="0 0 360 230" preserveAspectRatio="xMidYMid meet">
      <Rect x="0" y="0" width="360" height="230" fill="#F2ECE0" />
      {[40, 100, 160, 220, 280, 340].map((x) => (
        <Line key={x} x1={x} y1="0" x2={x} y2="230" stroke="#D9E0DA" strokeDasharray="2,4" />
      ))}
      {[40, 90, 140, 190].map((y) => (
        <Line key={y} x1="0" y1={y} x2="360" y2={y} stroke="#D9E0DA" strokeDasharray="2,4" />
      ))}
      <SvgText x={328} y={24} fill={COLORS.text} fontSize={12} fontWeight="bold">
        N
      </SvgText>
      {!bounds ? (
        <SvgText x={180} y={118} textAnchor="middle" fill={COLORS.subtitle} fontSize={13}>
          Map pins appear when coordinates are available
        </SvgText>
      ) : (
        markers.map(({ id, color, label, lat, lng }) => {
          const [[west, south], [east, north]] = bounds;
          const spanLng = Math.max(east - west, 0.0001);
          const spanLat = Math.max(north - south, 0.0001);
          const x = 28 + (304 * (lng - west)) / spanLng;
          const y = 26 + (178 * (north - lat)) / spanLat;
          return (
            <G key={id}>
              <Circle cx={x} cy={y} r={11} fill={color} stroke="#FFFFFF" strokeWidth={2} />
              <SvgText x={x} y={y + 4} fontSize={10} fontWeight="bold" textAnchor="middle" fill="#FFFFFF">
                {label}
              </SvgText>
            </G>
          );
        })
      )}
    </Svg>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: SPACING.md },
  frame: {
    borderRadius: 16,
    overflow: "hidden",
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderSoft,
  },
  header: {
    padding: SPACING.md,
    gap: 2,
  },
  title: {
    color: COLORS.text,
    fontFamily: FONT_FAMILY.displayBold,
    fontSize: FONT_SIZE.subHeading,
  },
  caption: {
    color: COLORS.subtitle,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.caption,
  },
  stage: {
    height: 260,
    backgroundColor: "#F2ECE0",
  },
  hidden: {
    opacity: 0,
  },
  controls: {
    position: "absolute",
    right: 10,
    top: 10,
    gap: 6,
  },
  mapBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  legend: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  dot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  note: {
    color: COLORS.subtitle,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.small,
  },
  attribution: {
    paddingHorizontal: SPACING.md,
    paddingBottom: SPACING.sm,
  },
  pinList: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: SPACING.xs + 2,
  },
  pinChip: {
    minHeight: TOUCH_TARGET,
    paddingHorizontal: SPACING.sm + 4,
    paddingVertical: SPACING.xs,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    justifyContent: "center",
    maxWidth: "100%",
  },
  pinChipOn: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  pinText: {
    color: COLORS.text,
    fontFamily: FONT_FAMILY.sansMedium,
    fontSize: FONT_SIZE.caption,
  },
  pinTextOn: {
    color: COLORS.background,
    fontFamily: FONT_FAMILY.sansBold,
  },
});
