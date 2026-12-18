import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { router } from "expo-router";
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from "react-native-svg";
import { CheckCircle2, Circle as CircleIcon, Compass, GitBranch, Layers } from "lucide-react-native";
import { Action, guideStyles as s } from "../common/JourneyScreen";
import PressableScale from "../common/PressableScale";
import Text from "../common/ReadableText";
import { GUIDE as G_COLORS } from "../../constants/colors";
import {
  MUGHAL_FAMILY_TREE,
  RELATED_WORKS,
  TAJ_MAP_LAYERS,
  TAJ_SPOTTING,
  type MapOverlayLayer,
} from "../../constants/historyEnrichment";
import { CURATED_MEDIA } from "../../constants/curatedMedia";
import { typeStyles } from "../../constants/typography";

export function HistoricalMapOverlay() {
  const [layerId, setLayerId] = useState<MapOverlayLayer["id"]>("1648");
  const layer = TAJ_MAP_LAYERS.find((item) => item.id === layerId) ?? TAJ_MAP_LAYERS[0];
  const [selectedLandmarkId, setSelectedLandmarkId] = useState(layer.landmarks[2]?.id ?? layer.landmarks[0].id);

  const selected =
    layer.landmarks.find((item) => item.id === selectedLandmarkId) ?? layer.landmarks[0];

  const selectLayer = (next: MapOverlayLayer) => {
    setLayerId(next.id);
    setSelectedLandmarkId(next.landmarks[0].id);
  };

  const markerColor = (kind: MapOverlayLayer["landmarks"][number]["kind"]) => {
    switch (kind) {
      case "river":
        return "#2563EB";
      case "monument":
        return G_COLORS.emphasis;
      case "garden":
        return G_COLORS.action;
      case "gate":
        return G_COLORS.warning;
      case "bazaar":
        return G_COLORS.secondary;
    }
  };

  return (
    <View style={styles.card}>
      <View style={[s.row, { alignItems: "center", gap: 8 }]}>
        <Layers color={G_COLORS.action} size={20} />
        <Text accessibilityRole="header" style={s.heading}>
          Historical map overlays
        </Text>
      </View>

      <Text style={styles.reconstructionBanner}>{layer.reconstructionNotice}</Text>

      <View style={s.row}>
        {TAJ_MAP_LAYERS.map((item) => {
          const active = item.id === layer.id;
          return (
            <PressableScale
              key={item.id}
              accessibilityRole="button"
              accessibilityLabel={`Map overlay: ${item.label}`}
              accessibilityState={{ selected: active }}
              onPress={() => selectLayer(item)}
              style={[styles.pill, active && styles.pillActive]}
            >
              <Text style={[styles.pillText, active && styles.pillTextActive]}>{item.label}</Text>
            </PressableScale>
          );
        })}
      </View>

      <Text style={styles.eraTag}>{layer.eraLabel}</Text>
      <Text style={s.body}>{layer.summary}</Text>

      {/* Schematic site geometry diagram */}
      <View style={styles.svgWrap} accessible accessibilityLabel={`Schematic map for ${layer.eraLabel}`}>
        <Svg viewBox="0 0 240 240" width="100%" height={220}>
          <Rect x={0} y={0} width={240} height={240} rx={14} fill="#F4EFE4" />
          {/* Yamuna river band */}
          <Path d="M 0 24 Q 120 34 240 24 L 240 46 Q 120 56 0 46 Z" fill="#D4E6F1" />
          <SvgText x={10} y={39} fontSize={8.5} fill="#1E4E79" fontWeight="bold">
            Yamuna River
          </SvgText>

          {/* Mausoleum terrace */}
          <Rect x={62} y={54} width={116} height={34} rx={4} fill="#FFFFFF" stroke="#994323" strokeWidth={1.5} />
          {/* Mosque & Jawab wings */}
          <Rect x={68} y={62} width={16} height={18} rx={2} fill="#D9A794" />
          <Rect x={156} y={62} width={16} height={18} rx={2} fill="#D9A794" />
          <Circle cx={120} cy={71} r={10} fill="#F8F5EE" stroke="#994323" strokeWidth={1.5} />

          {/* Charbagh garden quadrants */}
          <Rect x={62} y={96} width={116} height={70} rx={4} fill="#E7F0EB" stroke="#075B53" strokeWidth={1} />
          <Line x1={120} y1={96} x2={120} y2={166} stroke="#4A8B82" strokeWidth={2} />
          <Line x1={62} y1={131} x2={178} y2={131} stroke="#4A8B82" strokeWidth={2} />
          <Circle cx={120} cy={131} r={6} fill="#FFFFFF" stroke="#075B53" strokeWidth={1.2} />

          {/* Forecourt & Great Gate */}
          <Rect x={76} y={172} width={88} height={24} rx={3} fill="#EFE6D5" stroke="#71817D" strokeWidth={1} />
          <Rect x={106} y={168} width={28} height={10} rx={2} fill="#994323" />

          {/* Taj Ganj / Mumtazabad zone */}
          {layer.id === "1648" && (
            <Rect x={62} y={202} width={116} height={26} rx={3} fill="#E8DEC8" stroke="#71817D" strokeDasharray="4,3" />
          )}

          {/* Landmark markers */}
          {layer.landmarks.map((lm) => {
            const cx = (lm.x / 100) * 200 + 20;
            const cy = (lm.y / 100) * 216 + 10;
            const active = lm.id === selected.id;
            return (
              <G key={lm.id}>
                <Circle
                  cx={cx}
                  cy={cy}
                  r={active ? 8 : 5.5}
                  fill={markerColor(lm.kind)}
                  stroke="#FFFFFF"
                  strokeWidth={2}
                />
              </G>
            );
          })}
        </Svg>
      </View>

      {/* Accessible buttons for every schematic zone */}
      <View style={s.row}>
        {layer.landmarks.map((lm) => {
          const active = lm.id === selected.id;
          return (
            <PressableScale
              key={lm.id}
              accessibilityRole="button"
              accessibilityLabel={`Zone: ${lm.name}`}
              accessibilityState={{ selected: active }}
              onPress={() => setSelectedLandmarkId(lm.id)}
              style={[styles.zoneChip, active && styles.zoneChipActive]}
            >
              <Text style={[styles.zoneChipText, active && styles.zoneChipTextActive]}>
                {lm.name}
              </Text>
            </PressableScale>
          );
        })}
      </View>

      <View style={styles.detailBox} accessibilityLiveRegion="polite">
        <Text style={styles.detailTitle}>{selected.name}</Text>
        <Text style={s.body}>{selected.detail}</Text>
        <Text style={s.secondary}>Source: {layer.source}</Text>
      </View>
    </View>
  );
}

export function MughalFamilyTree() {
  const [selectedId, setSelectedId] = useState("shah-jahan");
  const active =
    MUGHAL_FAMILY_TREE.find((m) => m.id === selectedId) ?? MUGHAL_FAMILY_TREE[4];

  return (
    <View style={styles.card}>
      <View style={[s.row, { alignItems: "center", gap: 8 }]}>
        <GitBranch color={G_COLORS.action} size={20} />
        <Text accessibilityRole="header" style={s.heading}>
          Mughal architectural lineage
        </Text>
      </View>
      <Text style={s.secondary}>
        Select any generation to trace how garden-tomb and marble-inlay traditions evolved toward the Taj Mahal.
      </Text>

      <View style={styles.treeList}>
        {MUGHAL_FAMILY_TREE.map((member) => {
          const isSelected = member.id === active.id;
          return (
            <PressableScale
              key={member.id}
              accessibilityRole="button"
              accessibilityLabel={`Generation ${member.generation}: ${member.name}`}
              accessibilityState={{ selected: isSelected }}
              onPress={() => setSelectedId(member.id)}
              style={[styles.treeNode, isSelected && styles.treeNodeActive]}
            >
              <Text style={[styles.treeGen, isSelected && { color: G_COLORS.inverse }]}>
                Gen {member.generation} · {member.years}
              </Text>
              <Text style={[styles.treeName, isSelected && { color: G_COLORS.inverse }]}>
                {member.name}
              </Text>
            </PressableScale>
          );
        })}
      </View>

      <View style={styles.detailBox} accessibilityLiveRegion="polite">
        <Text style={styles.eraTag}>{active.role}</Text>
        <Text style={s.heading}>{active.name}</Text>
        <Text style={s.secondary}>{active.relationToTaj}</Text>
        <Text style={s.body}>{active.architecturalLegacy}</Text>
        <Text style={s.secondary}>Source: {active.source}</Text>
      </View>
    </View>
  );
}

export function ArchitecturalSpotting() {
  const [spotted, setSpotted] = useState<string[]>([]);
  const toggle = (id: string) => {
    setSpotted((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <View style={styles.card}>
      <View style={[s.row, { justifyContent: "space-between", alignItems: "center" }]}>
        <View style={[s.row, { alignItems: "center", gap: 8 }]}>
          <Compass color={G_COLORS.action} size={20} />
          <Text accessibilityRole="header" style={s.heading}>
            Architectural spotting
          </Text>
        </View>
        <Text style={s.secondary}>
          {spotted.length} / {TAJ_SPOTTING.length} spotted
        </Text>
      </View>
      <Text style={s.secondary}>
        Look for these verified structural and decorative details during a visit or study.
      </Text>

      {TAJ_SPOTTING.map((item) => {
        const done = spotted.includes(item.id);
        return (
          <View key={item.id} style={styles.spotCard}>
            <View style={[s.row, { justifyContent: "space-between", alignItems: "center" }]}>
              <Text style={styles.detailTitle}>{item.title}</Text>
              <PressableScale
                accessibilityRole="button"
                accessibilityLabel={done ? `Unmark ${item.title}` : `Mark ${item.title} spotted`}
                accessibilityState={{ checked: done }}
                onPress={() => toggle(item.id)}
                style={[styles.spotToggle, done && styles.spotToggleDone]}
              >
                {done ? (
                  <CheckCircle2 color={G_COLORS.inverse} size={16} />
                ) : (
                  <CircleIcon color={G_COLORS.action} size={16} />
                )}
                <Text style={[styles.spotToggleText, done && { color: G_COLORS.inverse }]}>
                  {done ? "Spotted" : "Spot detail"}
                </Text>
              </PressableScale>
            </View>
            <Text style={s.secondary}>Where to look: {item.whereToLook}</Text>
            <Text style={s.body}>{item.explanation}</Text>
            <Text style={styles.reconstructionBanner}>
              Schematic architectural note: {item.diagramNote}
            </Text>
            <Text style={s.secondary}>Source: {item.source}</Text>
          </View>
        );
      })}
    </View>
  );
}

export function RelatedFilmsAndLiterature({ placeId }: { placeId?: string }) {
  return (
    <View style={styles.card}>
      <Text accessibilityRole="header" style={s.heading}>
        Related films & literature
      </Text>
      <Text style={s.secondary}>
        Primary chronicles, architectural scholarship, and curated media links.
      </Text>
      {RELATED_WORKS.map((work) => (
        <View key={work.id} style={styles.spotCard}>
          <Text style={styles.eraTag}>
            {work.kind === "chronicle"
              ? "Primary chronicle"
              : work.kind === "literature"
                ? "Architectural literature"
                : "Visual & film archive"}
          </Text>
          <Text style={styles.detailTitle}>{work.title}</Text>
          <Text style={s.secondary}>
            {work.creatorOrOrigin} · {work.period}
          </Text>
          <Text style={s.body}>{work.summary}</Text>
          <Text style={s.secondary}>Source: {work.sourceNote}</Text>
          {work.route === "/videos" && (
            <Action
              title="Open Landmark films"
              onPress={() =>
                router.push(
                  placeId
                    ? {
                        pathname: "/videos",
                        params: { placeId, placeName: CURATED_MEDIA[0].place },
                      }
                    : "/videos"
                )
              }
            />
          )}
          {work.route === "/cinema" && (
            <Action title="Open still photo gallery" onPress={() => router.push("/cinema")} />
          )}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: G_COLORS.surface,
    borderRadius: 20,
    padding: 16,
    gap: 12,
    borderWidth: 1,
    borderColor: G_COLORS.line,
  },
  reconstructionBanner: {
    ...typeStyles.secondary,
    color: G_COLORS.emphasis,
    backgroundColor: G_COLORS.canvas,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    fontStyle: "italic",
  },
  pill: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: G_COLORS.edge,
    backgroundColor: G_COLORS.canvas,
  },
  pillActive: { backgroundColor: G_COLORS.action, borderColor: G_COLORS.action },
  pillText: { ...typeStyles.secondary, color: G_COLORS.action, fontWeight: "700" },
  pillTextActive: { color: G_COLORS.inverse },
  eraTag: {
    ...typeStyles.secondary,
    color: G_COLORS.emphasis,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  svgWrap: {
    borderRadius: 14,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: G_COLORS.line,
  },
  zoneChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: G_COLORS.line,
    backgroundColor: G_COLORS.canvas,
  },
  zoneChipActive: { backgroundColor: G_COLORS.subtle, borderColor: G_COLORS.action },
  zoneChipText: { ...typeStyles.secondary, color: G_COLORS.text },
  zoneChipTextActive: { color: G_COLORS.action, fontWeight: "700" },
  detailBox: {
    backgroundColor: G_COLORS.canvas,
    borderRadius: 14,
    padding: 12,
    gap: 6,
  },
  detailTitle: { ...typeStyles.body, fontWeight: "700", color: G_COLORS.text, flexShrink: 1 },
  treeList: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  treeNode: {
    flexGrow: 1,
    flexBasis: 145,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: G_COLORS.line,
    backgroundColor: G_COLORS.canvas,
    gap: 4,
  },
  treeNodeActive: { backgroundColor: G_COLORS.action, borderColor: G_COLORS.action },
  treeGen: { ...typeStyles.secondary, color: G_COLORS.emphasis, fontSize: 12 },
  treeName: { ...typeStyles.body, color: G_COLORS.text, fontWeight: "700" },
  spotCard: {
    backgroundColor: G_COLORS.canvas,
    borderRadius: 14,
    padding: 12,
    gap: 6,
  },
  spotToggle: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: G_COLORS.action,
    backgroundColor: G_COLORS.surface,
  },
  spotToggleDone: {
    backgroundColor: G_COLORS.action,
  },
  spotToggleText: { ...typeStyles.secondary, color: G_COLORS.action, fontWeight: "700" },
});
