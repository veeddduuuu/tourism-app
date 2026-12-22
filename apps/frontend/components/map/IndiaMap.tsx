import React from "react";
import { View, useWindowDimensions } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { EDITORIAL } from "../../constants/colors";

import {
  INDIA_STATES,
  INDIA_WIDTH,
  INDIA_HEIGHT,
  projectLatLng,
} from "../../constants/indiaMap";

export interface MapMarker {
  id: string;
  name: string;
  lat: number;
  lng: number;
}

interface Props {
  selected?: string | null;
  onSelect: (name: string) => void;
  /** Catalog places drawn at their real coordinates. */
  markers?: MapMarker[];
  activeMarker?: string | null;
  onMarkerPress?: (marker: MapMarker) => void;
  /** Zoom the viewBox to the selected state's outline. */
  zoomToSelected?: boolean;
  regionLabel?: (name: string) => string;
}

/**
 * Real, tappable map of India built from per-state SVG paths (generated from
 * assets/map/india.geojson). Each state is an individual <Path> — tapping it
 * reports the state name to the parent, and the selected state is highlighted.
 * Markers use the same equirectangular projection, so catalog places land at
 * their real lat/lng.
 */
export default function IndiaMap({
  selected,
  onSelect,
  markers = [],
  activeMarker,
  onMarkerPress,
  zoomToSelected = false,
  regionLabel,
}: Props) {
  const { width } = useWindowDimensions();
  const mapWidth = Math.max(1, Math.min(width - 48, 440));
  const mapHeight = (mapWidth * INDIA_HEIGHT) / INDIA_WIDTH;

  // Draw the selected state last so its highlight/stroke sits on top of neighbours.
  const ordered = selected
    ? [
        ...INDIA_STATES.filter((s) => s.name !== selected),
        ...INDIA_STATES.filter((s) => s.name === selected),
      ]
    : INDIA_STATES;

  const focus = zoomToSelected ? INDIA_STATES.find((s) => s.name === selected) : undefined;
  let viewBox = `0 0 ${INDIA_WIDTH} ${INDIA_HEIGHT}`;
  let span = INDIA_WIDTH;
  if (focus) {
    const [x, y, w, h] = focus.bbox;
    // Pad and keep the map's aspect ratio so the state fills the frame.
    const pad = Math.max(w, h) * 0.12 + 6;
    let vw = w + pad * 2;
    let vh = h + pad * 2;
    const aspect = INDIA_WIDTH / INDIA_HEIGHT;
    if (vw / vh > aspect) vh = vw / aspect;
    else vw = vh * aspect;
    viewBox = `${x + w / 2 - vw / 2} ${y + h / 2 - vh / 2} ${vw} ${vh}`;
    span = vw;
  }
  const scale = span / INDIA_WIDTH; // keeps strokes and dots the same on-screen size
  const dot = Math.max(1.2, 7 * scale);

  return (
    <View style={{ width: mapWidth, height: mapHeight }}>
      <Svg width={mapWidth} height={mapHeight} viewBox={viewBox}>
        {ordered.map((s) => {
          const isSel = selected === s.name;
          return (
            <Path
              key={s.id}
              d={s.d}
              fill={isSel ? EDITORIAL.marigold : "#31516A"}
              stroke={isSel ? EDITORIAL.paper : EDITORIAL.teal}
              strokeWidth={(isSel ? 2.5 : 0.8) * scale}
              strokeLinejoin="round"
              accessibilityLabel={regionLabel?.(s.name) ?? `Select ${s.name}`}
              onPress={() => onSelect(s.name)}
            />
          );
        })}
        {markers.map((m) => {
          const [cx, cy] = projectLatLng(m.lat, m.lng);
          const isActive = activeMarker === m.id;
          return (
            <Circle
              key={m.id}
              cx={cx}
              cy={cy}
              r={isActive ? dot * 1.6 : dot}
              fill={isActive ? EDITORIAL.coral : EDITORIAL.paper}
              stroke={EDITORIAL.deep}
              strokeWidth={dot * 0.35}
              onPress={() => onMarkerPress?.(m)}
              accessibilityLabel={m.name}
            />
          );
        })}
      </Svg>
    </View>
  );
}
