import { useAppLanguage } from "../../providers/AppLanguageProvider";
import { Text, View, StyleSheet } from 'react-native';
import { WebView } from 'react-native-webview';
import { useEffect, useMemo, useRef, useState } from 'react';
import { E, localizedLabelFields, mapViewport, markerData, STREET_STYLE, type TripMapProps } from './tripMapModel';

const LIBRARY = 'https://cdn.jsdelivr.net/npm/maplibre-gl@5.24.0/dist';
const mapHtml = (language: string) => `<!DOCTYPE html><html><head>
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<link href="${LIBRARY}/maplibre-gl.css" rel="stylesheet">
<style>html,body,#map{width:100%;height:100%;margin:0;background:#f4e6c7}canvas{outline:0}</style>
</head><body><div id="map"></div><script src="${LIBRARY}/maplibre-gl.js"></script>
<script>
function send(message){window.ReactNativeWebView.postMessage(message)}
try {
  const map = new maplibregl.Map({container:'map',style:'${STREET_STYLE}',center:[78.9,22.4],zoom:4,maxZoom:18,attributionControl:false});
  map.on('load', function() {
    const fields = ${JSON.stringify(localizedLabelFields(language))};
    if (fields.length) {
      for (const layer of map.getStyle().layers) {
        if (layer.type !== 'symbol') continue;
        const label = map.getLayoutProperty(layer.id, 'text-field');
        if (Array.isArray(label) && JSON.stringify(label).includes('"name"')) {
          map.setLayoutProperty(layer.id, 'text-field', ['coalesce', ...fields.map(field => ['get', field]), label]);
        }
      }
    }
    map.addSource('trip-pins',{type:'geojson',data:{type:'FeatureCollection',features:[]}});
    map.addLayer({id:'trip-pins',type:'circle',source:'trip-pins',paint:{'circle-radius':12,'circle-color':['get','color'],'circle-stroke-color':'#fff7e9','circle-stroke-width':3}});
    map.addLayer({id:'trip-pin-labels',type:'symbol',source:'trip-pins',layout:{'text-field':['get','label'],'text-size':12,'text-allow-overlap':true},paint:{'text-color':'#ffffff'}});
    map.on('click','trip-pins',function(event){
      const id = event.features && event.features[0] && event.features[0].id;
      if(typeof id === 'string') send('pin:' + id);
    });
    window.updateAarohMap = function(data,bounds,fit){
      map.getSource('trip-pins').setData(data);
      if(fit && bounds) map.fitBounds(bounds,{padding:42,maxZoom:15,duration:0});
    };
    window.zoomAarohMap = function(delta){map.zoomTo(map.getZoom()+delta,{duration:0})};
    send('ready');
  });
} catch {send('failed')}
</script></body></html>`;

export default function TripMapCanvas({ markers, focus, zoom, onStatus, onSelect, language }: TripMapProps) {
  const { t } = useAppLanguage();
  const source = useMemo(() => ({ html: mapHtml(language) }), [language]);
  const ref = useRef<WebView>(null);
  const [loaded, setLoaded] = useState(false);
  const lastFocus = useRef<string | null>(null);
  useEffect(() => {
    if (!loaded) return;
    const fit = lastFocus.current !== focus;
    lastFocus.current = focus;
    ref.current?.injectJavaScript(`window.updateAarohMap(${JSON.stringify(markerData(markers))},${JSON.stringify(mapViewport(markers))},${fit});true;`);
  }, [loaded, markers, focus]);
  useEffect(() => {
    if (loaded && zoom.step) ref.current?.injectJavaScript(`window.zoomAarohMap(${zoom.delta});true;`);
  }, [loaded, zoom]);
  return <View style={styles.map} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    <WebView ref={ref} source={source} originWhitelist={['*']} incognito
      onShouldStartLoadWithRequest={(request) => request.url === 'about:blank'}
      onMessage={({ nativeEvent }) => {
        if (nativeEvent.data === 'ready') { setLoaded(true); onStatus('ready'); }
        if (nativeEvent.data.startsWith('pin:')) onSelect?.(nativeEvent.data.slice(4));
        if (nativeEvent.data === 'failed') onStatus('unavailable');
      }}
      onError={() => onStatus('unavailable')}
      renderError={() => <Text style={styles.error}>{t("mapStreetUnavailable")}</Text>}
      style={styles.map} />
  </View>;
}

const styles = StyleSheet.create({
  map: { flex: 1, backgroundColor: E.paper },
  error: { color: E.ink, padding: 16 },
});
