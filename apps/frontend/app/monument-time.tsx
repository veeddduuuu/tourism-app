import { useState } from "react";
import { Image, Platform, View, type GestureResponderEvent } from "react-native";
import { router } from "expo-router";
import JourneyScreen, { Action, QueryFeedback, guideStyles as s } from "../components/common/JourneyScreen";
import Text from "../components/common/ReadableText";
import HistoryTimeline from "../components/discovery/HistoryTimeline";
import { GUIDE as G } from "../constants/colors";
import { CURATED_MEDIA, HISTORIC_TAJ } from "../constants/curatedMedia";
import { useApiQuery } from "../hooks/useApiQuery";
import { getHistory } from "../services/endpoints/history";

const today = CURATED_MEDIA[0];
export default function MonumentTimeScreen() {
  const [percent, setPercent] = useState(50);
  const [width, setWidth] = useState(320);
  const [failed, setFailed] = useState(false);
  const history = useApiQuery(signal => getHistory({ placeId: today.id, limit: 20 }, signal));
  const adjust = (value: number) => setPercent(Math.max(0, Math.min(100, Math.round(value))));
  const move = (e: GestureResponderEvent) => adjust(e.nativeEvent.locationX / width * 100);
  const label = "Historic photo visible";
  return <JourneyScreen light parent="/history" title="Taj Mahal · Then & now">
    <View style={s.group}>
      <View style={[s.row, { justifyContent: "space-between" }]}>
        <Text style={s.secondary}>Then · c. 1890–1900</Text>
        <Text style={s.secondary}>Now · 2016</Text>
      </View>
      {failed ? <>
        <Text accessibilityRole="alert" style={s.body}>The comparison photos couldn’t load.</Text>
        <Action title="Try again" onPress={() => setFailed(false)}/>
      </> : <>
        <View onLayout={e => setWidth(e.nativeEvent.layout.width)}
          onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true}
          onResponderGrant={move} onResponderMove={move}
          style={{ height: Math.max(218, width * 0.65), overflow: "hidden", borderRadius: 16, backgroundColor: G.subtle }}>
          <View pointerEvents="none" style={{ flex: 1 }}>
            <Image source={today.image} onError={() => setFailed(true)}
              style={{ width: "100%", height: "100%" }} accessibilityLabel="Taj Mahal in 2016"/>
          </View>
          <View pointerEvents="none" style={{ position: "absolute", height: "100%", width: percent * width / 100, overflow: "hidden" }}>
            <Image source={HISTORIC_TAJ.image} onError={() => setFailed(true)}
              style={{ width, height: "100%" }} accessibilityLabel="Taj Mahal photochrom around 1890–1900"/>
          </View>
          <View pointerEvents="none" style={{ position: "absolute", left: `${percent}%`, height: "100%", width: 3, backgroundColor: G.inverse }}/>
        </View>
        {Platform.OS === "web" ? (
          <input aria-label={label} type="range" min={0} max={100} value={percent}
            aria-valuetext={percent + "%"} onChange={e => adjust(e.target.valueAsNumber)}
            style={{ accentColor: G.action, height: 48, margin: 0, width: "100%" }}/>
        ) : (
          <View accessible accessibilityRole="adjustable" accessibilityLabel={label}
            accessibilityValue={{ min: 0, max: 100, now: percent }}
            accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
            onAccessibilityAction={e => adjust(percent + (e.nativeEvent.actionName === "increment" ? 5 : -5))}>
            <Text style={s.secondary}>Drag across the photos · {percent}% historic view</Text>
          </View>
        )}
        <View style={s.row}>
          <Action title="Show more of then" onPress={() => adjust(75)}/>
          <Action title="Half & half" onPress={() => adjust(50)}/>
          <Action title="Show more of now" onPress={() => adjust(25)}/>
        </View>
      </>}
      <Text style={s.body}>The two photographers captured the Taj Mahal from slightly different angles.</Text>
      <Text style={s.secondary}>Then · {HISTORIC_TAJ.author} · {HISTORIC_TAJ.license}</Text>
      <Text style={s.secondary}>Now · {today.author} · {today.license}</Text>
      <Action title="Photo sources and licenses" onPress={() => router.push("/credits")}/>
    </View>
    <Text style={s.heading}>Stories behind the marble</Text>
    <QueryFeedback loading={history.loading} error={history.error} retry={history.refetch}
      empty={!history.data?.items.length ? "No stories are available for this monument yet." : undefined}/>
    {!!history.data && <HistoryTimeline entries={history.data.items}/>}
  </JourneyScreen>;
}
