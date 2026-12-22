import type { Coordinates } from '@aaroh/shared';
import type { FeatureCollection, Point } from 'geojson';
export { EDITORIAL as E } from '../../constants/colors';

export const STREET_STYLE = 'https://tiles.openfreemap.org/styles/liberty';
/** Prefer translated tile names when present, with the provider’s label as fallback. */
export function localizedLabelFields(language: string) {
  return language === 'en' ? [] : [`name:${language}`, `name_${language}`];
}

export type MapMarker = Coordinates & { id: string; label: string; color: string; kind: 'current' | 'stop' | 'service' | 'origin' };
export type MapStatus = 'loading' | 'ready' | 'unavailable';
export type TripMapProps = {
  markers: MapMarker[];
  language: string;
  focus: string;
  zoom: { step: number; delta: number };
  onSelect?: (id: string) => void;
  onStatus: (status: MapStatus) => void;
};

export function fitViewport(markers: MapMarker[]): [[number, number], [number, number]] | null {
  if (!markers.length) return null;
  const latitudes = markers.map(({ lat }) => lat);
  const longitudes = markers.map(({ lng }) => lng);
  return [[Math.min(...longitudes) - 0.002, Math.min(...latitudes) - 0.002],
    [Math.max(...longitudes) + 0.002, Math.max(...latitudes) + 0.002]];
}

export function mapViewport(markers: MapMarker[]) {
  // Zoom to the traveler and nearby facilities after a search. Keep planned
  // pins on the map even when they fall outside that viewport.
  const focus = markers.some(({ kind }) => kind === 'service')
    ? markers.filter(({ kind }) => kind !== 'stop')
    : markers;
  return fitViewport(focus);
}

export function markerData(markers: MapMarker[]): FeatureCollection<Point> {
  return {
    type: 'FeatureCollection',
    features: markers.map(({ lat, lng, id, label, color }) => ({
      type: 'Feature', id, geometry: { type: 'Point', coordinates: [lng, lat] }, properties: { label, color },
    })),
  };
}
