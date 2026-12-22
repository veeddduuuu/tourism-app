import { useEffect, useRef, useState } from 'react';
import type { GeoJSONSource, Map as StreetMap, MapSourceDataEvent } from 'maplibre-gl';
import { localizedLabelFields, mapViewport, markerData, STREET_STYLE, type TripMapProps } from './tripMapModel';

export default function TripMapCanvas({ markers, focus, zoom, onStatus, onSelect, language }: TripMapProps) {
  const selection = useRef(onSelect);
  selection.current = onSelect;
  const host = useRef<HTMLDivElement>(null);
  const streetMap = useRef<StreetMap | null>(null);
  const initialMarkers = useRef(markers);
  const lastFocus = useRef<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    let stopped = false;
    const load = async () => {
      const { Map, setWorkerCount } = await import('maplibre-gl');
      if (stopped || !host.current) return;
      setWorkerCount(1);
      const bounds = mapViewport(initialMarkers.current);
      const map = new Map({
        container: host.current, style: STREET_STYLE, center: [78.9, 22.4], zoom: 4,
        ...(bounds ? { bounds, fitBoundsOptions: { padding: 42, maxZoom: 15 } } : {}),
        attributionControl: false, maxZoom: 18, keyboard: false, scrollZoom: false,
      });
      streetMap.current = map;
      const showStreetMap = ({ source, tile }: MapSourceDataEvent) => {
        // A slow tile or glyph elsewhere in the viewport can hold up the map's load event.
        if (stopped || source?.type !== 'vector' || tile?.state !== 'loaded') return;
        map.off('sourcedata', showStreetMap);
        const fields = localizedLabelFields(language);
        if (fields.length) {
          for (const layer of map.getStyle().layers) {
            if (layer.type !== 'symbol') continue;
            const label = map.getLayoutProperty(layer.id, 'text-field');
            if (Array.isArray(label) && JSON.stringify(label).includes('"name"')) {
              map.setLayoutProperty(layer.id, 'text-field', ['coalesce', ...fields.map(field => ['get', field] as const), label]);
            }
          }
        }
        map.addSource('trip-pins', { type: 'geojson', data: markerData([]) });
        map.addLayer({
          id: 'trip-pins', type: 'circle', source: 'trip-pins',
          paint: { 'circle-radius': 12, 'circle-color': ['get', 'color'], 'circle-stroke-color': '#fff7e9', 'circle-stroke-width': 3 },
        });
        map.addLayer({
          id: 'trip-pin-labels', type: 'symbol', source: 'trip-pins',
          layout: { 'text-field': ['get', 'label'], 'text-size': 12, 'text-allow-overlap': true },
          paint: { 'text-color': '#ffffff' },
        });
        map.on('click', 'trip-pins', event => {
          const id = event.features?.[0]?.id;
          if (typeof id === 'string') selection.current?.(id);
        });
        map.getCanvas().tabIndex = -1;
        if (!stopped) { setLoaded(true); onStatus('ready'); }
      };
      map.on('sourcedata', showStreetMap);
    };
    void load().catch(() => { if (!stopped) onStatus('unavailable'); });
    return () => {
      stopped = true;
      streetMap.current?.remove();
      streetMap.current = null;
    };
  }, [language, onStatus]);
  useEffect(() => {
    const map = streetMap.current;
    if (!loaded || !map) return;
    map.getSource<GeoJSONSource>('trip-pins')?.setData(markerData(markers));
    if (lastFocus.current === focus) return;
    lastFocus.current = focus;
    const bounds = mapViewport(markers);
    if (bounds) map.fitBounds(bounds, { padding: 42, maxZoom: 15, duration: 0 });
  }, [loaded, markers, focus]);
  useEffect(() => {
    const map = streetMap.current;
    if (loaded && map && zoom.step) map.setZoom(map.getZoom() + zoom.delta);
  }, [loaded, zoom]);
  return <>
    <style>{`
      .aaroh-street-map .maplibregl-canvas { position: absolute; top: 0; left: 0; }
      .aaroh-street-map .maplibregl-canvas-container { cursor: grab; touch-action: none; }
      .aaroh-street-map .maplibregl-canvas-container:active { cursor: grabbing; }
      .aaroh-street-map .maplibregl-canvas:focus { outline: none; }
    `}</style>
    <div ref={host} className="aaroh-street-map" aria-hidden="true"
      style={{ width: '100%', height: '100%', overflow: 'hidden', position: 'relative' }} />
  </>;
}
