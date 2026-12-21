import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Linking, StyleSheet, Text, View } from "react-native";
import type { NearbyCategory, NearbyServices } from "@aaroh/shared";
import { CirclePlus, Fuel, Landmark, Navigation, Wallet } from "lucide-react-native";

import COLORS from "../../constants/utilityColors";
import { FONT_FAMILY, FONT_SIZE } from "../../constants/typography";
import SPACING, { TOUCH_TARGET } from "../../constants/spacing";
import { ESSENTIAL_CATEGORIES, type ListingsCenter } from "../../lib/listingsModel";
import { mapsDirections, mapsSearch } from "../../lib/tripCompanion";
import { getNearbyEssentials } from "../../services/endpoints";
import PressableScale from "../common/PressableScale";
import { distanceLabel } from "./format";

const CATEGORY_ICONS: Record<NearbyCategory, typeof CirclePlus> = {
  hospital: CirclePlus,
  atm: Wallet,
  bank: Landmark,
  fuel: Fuel,
  pharmacy: CirclePlus, police: Landmark, transit: Navigation,
};

interface Props {
  center: ListingsCenter | null;
}

/**
 * Nearby essential services (hospitals, ATMs, banks, petrol pumps within 5 km)
 * backed by POST /trip-companion/nearby (OpenStreetMap vector tiles).
 */
export default function EssentialsPanel({ center }: Props) {
  const [category, setCategory] = useState<NearbyCategory | null>(null);
  const [data, setData] = useState<NearbyServices | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    abortRef.current?.abort();
    setCategory(null);
    setData(null);
    setLoading(false);
    setError(null);
  }, [center?.lat, center?.lng]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const loadCategory = async (next: NearbyCategory) => {
    if (!center) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setCategory(next);
    setLoading(true);
    setError(null);
    try {
      const res = await getNearbyEssentials(center.lat, center.lng, next, controller.signal);
      if (!controller.signal.aborted) setData(res);
    } catch {
      if (!controller.signal.aborted) {
        setData(null);
        setError("Nearby essential services could not be loaded right now.");
      }
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  };

  const activeMeta = ESSENTIAL_CATEGORIES.find((item) => item.id === category);

  return (
    <View style={styles.panel}>
      <Text accessibilityRole="header" style={styles.title}>
        Nearby essential services
      </Text>
      {!center ? (
        <Text style={styles.body}>
          Choose a catalog city or share your location to check hospitals, ATMs, banks and petrol pumps within 5 km.
        </Text>
      ) : (
        <>
          <Text style={styles.body}>
            Check OpenStreetMap essential services within 5 km of {center.label}.
          </Text>
          <View style={styles.chips}>
            {ESSENTIAL_CATEGORIES.map((item) => {
              const Icon = CATEGORY_ICONS[item.id];
              const selected = category === item.id;
              return (
                <PressableScale
                  key={item.id}
                  style={[styles.chip, selected && styles.chipOn]}
                  onPress={() => void loadCategory(item.id)}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  accessibilityLabel={item.label}
                  accessibilityHint={item.hint}
                >
                  <Icon color={selected ? COLORS.background : COLORS.primary} size={16} />
                  <Text style={[styles.chipText, selected && styles.chipTextOn]}>{item.label}</Text>
                </PressableScale>
              );
            })}
          </View>

          {loading ? (
            <View style={styles.statusRow} accessibilityLiveRegion="polite">
              <ActivityIndicator size="small" color={COLORS.primary} />
              <Text style={styles.body}>Finding {activeMeta?.label.toLowerCase() ?? "services"}…</Text>
            </View>
          ) : null}

          {error && category ? (
            <View style={styles.errorBox} accessibilityLiveRegion="polite">
              <Text style={styles.errorText}>{error}</Text>
              <View style={styles.chips}>
                <PressableScale
                  style={styles.secondaryBtn}
                  onPress={() => void loadCategory(category)}
                  accessibilityRole="button"
                  accessibilityLabel="Retry essential services"
                >
                  <Text style={styles.secondaryText}>Try again</Text>
                </PressableScale>
                <PressableScale
                  style={styles.secondaryBtn}
                  onPress={() => {
                    void Linking.openURL(
                      mapsSearch(`${activeMeta?.label ?? category} near ${center.label}`),
                    ).catch(() => {});
                  }}
                  accessibilityRole="link"
                  accessibilityLabel="Open in Google Maps"
                >
                  <Text style={styles.secondaryText}>Open in Maps</Text>
                </PressableScale>
              </View>
            </View>
          ) : null}

          {!loading && !error && data ? (
            <View style={styles.results}>
              <Text style={styles.meta}>
                {data.items.length} {activeMeta?.label.toLowerCase() ?? "places"} within {data.radiusKm} km · Source: OpenStreetMap
              </Text>
              {data.items.length === 0 ? (
                <Text style={styles.body}>
                  No {activeMeta?.label.toLowerCase() ?? "essential services"} mapped within {data.radiusKm} km.
                </Text>
              ) : (
                data.items.slice(0, 6).map((item) => {
                  const dist = distanceLabel(item.distanceKm)?.text;
                  return (
                    <View key={item.id} style={styles.itemRow}>
                      <View style={styles.itemCopy}>
                        <Text style={styles.itemName}>{item.name}</Text>
                        <Text style={styles.meta}>{dist ?? "Distance unknown"}</Text>
                      </View>
                      <PressableScale
                        style={styles.dirBtn}
                        onPress={() => {
                          void Linking.openURL(mapsDirections({ lat: item.lat, lng: item.lng })).catch(() => {});
                        }}
                        accessibilityRole="link"
                        accessibilityLabel={`Directions to ${item.name}`}
                      >
                        <Navigation color={COLORS.primary} size={15} />
                        <Text style={styles.dirText}>Directions</Text>
                      </PressableScale>
                    </View>
                  );
                })
              )}
            </View>
          ) : null}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    padding: SPACING.md,
    borderRadius: 16,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderSoft,
    gap: SPACING.sm,
  },
  title: {
    color: COLORS.text,
    fontFamily: FONT_FAMILY.displayBold,
    fontSize: FONT_SIZE.subHeading,
  },
  body: {
    color: COLORS.subtitle,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.caption,
    lineHeight: 20,
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: SPACING.xs + 2,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: TOUCH_TARGET,
    paddingHorizontal: SPACING.sm + 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.background,
  },
  chipOn: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  chipText: {
    color: COLORS.text,
    fontFamily: FONT_FAMILY.sansSemiBold,
    fontSize: FONT_SIZE.caption,
  },
  chipTextOn: {
    color: COLORS.background,
  },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.sm,
  },
  errorBox: {
    gap: SPACING.sm,
  },
  errorText: {
    color: COLORS.warning,
    fontFamily: FONT_FAMILY.sansMedium,
    fontSize: FONT_SIZE.caption,
  },
  secondaryBtn: {
    minHeight: TOUCH_TARGET,
    paddingHorizontal: SPACING.md,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    justifyContent: "center",
  },
  secondaryText: {
    color: COLORS.text,
    fontFamily: FONT_FAMILY.sansSemiBold,
    fontSize: FONT_SIZE.caption,
  },
  results: {
    gap: SPACING.xs + 2,
  },
  meta: {
    color: COLORS.subtitle,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.small,
  },
  itemRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: SPACING.sm,
    paddingVertical: SPACING.xs + 2,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderSoft,
  },
  itemCopy: {
    flex: 1,
    gap: 2,
  },
  itemName: {
    color: COLORS.text,
    fontFamily: FONT_FAMILY.sansSemiBold,
    fontSize: FONT_SIZE.caption,
  },
  dirBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    minHeight: TOUCH_TARGET,
    paddingHorizontal: SPACING.sm,
  },
  dirText: {
    color: COLORS.primary,
    fontFamily: FONT_FAMILY.sansSemiBold,
    fontSize: FONT_SIZE.caption,
  },
});
