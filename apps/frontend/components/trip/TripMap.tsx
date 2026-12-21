import { useEffect, useState } from 'react';
import { LocateFixed, Minus, Plus } from 'lucide-react-native';
import { Linking, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { FONT_FAMILY as F } from '../../constants/typography';
import PressableScale from '../common/PressableScale';
import TripMapCanvas from './TripMapCanvas';
import { E, fitViewport, type MapMarker, type MapStatus } from './tripMapModel';

export function TripMap({ markers, focus, onSelect }: { markers: MapMarker[]; focus: string; onSelect?: (id: string) => void }) {
  const [status, setStatus] = useState<MapStatus>('loading');
  const [retry, setRetry] = useState(0);
  const [slow, setSlow] = useState(false);
  const [center, setCenter] = useState(0);
  const [zoom, setZoom] = useState({ step: 0, delta: 0 });
  const [creditError, setCreditError] = useState(false);
  useEffect(() => {
    if (status !== 'loading') return;
    const timeout = setTimeout(() => setSlow(true), 32_000);
    return () => clearTimeout(timeout);
  }, [status, retry]);
  const zoomBy = (delta: number) => setZoom((value) => ({ step: value.step + 1, delta }));

  return <View style={styles.frame}>
    {!onSelect && <View style={styles.frameHeader}>
      <Text accessibilityRole="header" style={styles.mapTitle}>Route map</Text>
      <Text style={styles.kicker}>{status === 'ready' ? 'Street map' : 'Stop overview'}</Text>
    </View>}
    <View style={styles.stage}>
      <Schematic markers={markers} onSelect={onSelect} />
      {status !== 'unavailable' && <View style={[StyleSheet.absoluteFill, status === 'loading' && styles.invisible]}>
        <TripMapCanvas key={retry} markers={markers} focus={`${focus}:${center}`} zoom={zoom} onStatus={setStatus} onSelect={onSelect} />
      </View>}
      {status === 'ready' && <View style={styles.controls}>
        <PressableScale accessibilityLabel="Recenter map" style={styles.mapControl} onPress={() => setCenter((value) => value + 1)}><LocateFixed size={20} color={E.ink} /></PressableScale>
        <PressableScale accessibilityLabel="Zoom in" style={styles.mapControl} onPress={() => zoomBy(1)}><Plus size={20} color={E.ink} /></PressableScale>
        <PressableScale accessibilityLabel="Zoom out" style={styles.mapControl} onPress={() => zoomBy(-1)}><Minus size={20} color={E.ink} /></PressableScale>
      </View>}
    </View>
    {!onSelect && <View style={styles.legend}>
      {markers.some(m => m.kind === "current") && <Legend tint="#087061" title="You" />}
      <Legend tint="#26376C" title="Trip stop" />
      {markers.some(m => m.kind === "service") && <Legend tint="#A33B32" title="Nearby service" />}
    </View>}
    {status === 'loading' && !slow && <Text accessibilityLiveRegion="polite" style={styles.note}>Loading streets…</Text>}
    {(status === 'unavailable' || (status === 'loading' && slow)) && <PressableScale style={styles.attribution} onPress={() => {
      setStatus('loading');
      setSlow(false);
      setRetry((value) => value + 1);
    }}><Text style={styles.note}>{status === 'unavailable' ? 'Street map unavailable · Retry' : 'Street map is taking longer than usual · Retry'}</Text></PressableScale>}
    {status === 'ready' && <PressableScale accessibilityRole="link" style={styles.attribution} onPress={() => {
      void Linking.openURL('https://openfreemap.org/').catch(() => setCreditError(true));
    }}><Text style={styles.note}>OpenFreeMap · © OpenMapTiles · © OpenStreetMap contributors</Text></PressableScale>}
    {creditError && <Text accessibilityRole="alert" style={styles.note}>The map credits link could not be opened.</Text>}
  </View>;
}

function Legend({ tint, title }: { tint: string; title: string }) {
  return <View style={styles.legendItem}><View style={[styles.dot, { backgroundColor: tint }]} /><Text style={styles.note}>{title}</Text></View>;
}

function Schematic({ markers, onSelect }: { markers: MapMarker[]; onSelect?: (id: string) => void }) {
  const bounds = fitViewport(markers);
  return <Svg aria-hidden width="100%" height="100%" viewBox="0 0 360 230" preserveAspectRatio="xMidYMid meet">
    <Rect x="0" y="0" width="360" height="230" fill={E.paper} />
    {[20, 60, 100, 140, 180, 220, 260, 300, 340].map((x) => <Line key={x} x1={x} y1="0" x2={x} y2="230" stroke="#D7C29A" strokeDasharray="2,4" />)}
    {[20, 60, 100, 140, 180, 220].map((y) => <Line key={y} x1="0" y1={y} x2="360" y2={y} stroke="#D7C29A" strokeDasharray="2,4" />)}
    <SvgText x={328} y={25} fill={E.ink} fontSize={13} fontWeight="bold">N</SvgText>
    {!bounds && <SvgText x={180} y={118} textAnchor="middle" fill={E.ink} fontSize={13}>Map pins appear for located stops</SvgText>}
    {bounds && markers.map(({ id, color, label, lat, lng }) => {
      const [[west, south], [east, north]] = bounds;
      const x = 30 + 300 * (lng - west) / (east - west);
      const y = 28 + 174 * (north - lat) / (north - south);
      return <G key={id} onPress={onSelect ? () => onSelect(id) : undefined}><Circle cx={x} cy={y} r={12} fill={color} stroke={E.card} strokeWidth={2} />
        <SvgText x={x} y={y + 4} fontSize={11} fontWeight="bold" textAnchor="middle" fill="#fff">{label}</SvgText></G>;
    })}
  </Svg>;
}

const styles = StyleSheet.create({
  frame: { borderRadius: 20, overflow: 'hidden', backgroundColor: E.card, borderWidth: 1, borderColor: E.border },
  frameHeader: { padding: 14, gap: 8, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' },
  mapTitle: { fontFamily: F.displayBold, fontSize: 26, color: E.ink },
  kicker: { color: '#6C3655', fontFamily: F.sansBold, fontSize: 13 },
  stage: { height: 285, backgroundColor: E.paper },
  controls: { position: 'absolute', right: 10, top: 10, gap: 5 },
  mapControl: { alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: E.card, borderWidth: 1, borderColor: E.border },
  invisible: { opacity: 0 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 8 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  dot: { width: 9, height: 9, borderRadius: 5 },
  note: { color: '#56445D', fontFamily: F.sansBold, fontSize: 12, paddingVertical: 5, paddingHorizontal: 2 },
  attribution: { justifyContent: 'center', paddingHorizontal: 12 },
});
