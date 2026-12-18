import { router } from "expo-router";
import { Image, View } from "react-native";
import { useState } from "react";
import { CURATED_BY_ID } from "../../constants/curatedMedia";
import { GUIDE as G } from "../../constants/colors";
import type { HistoryEntry } from "../../services/endpoints";
import { Action, guideStyles as s } from "../common/JourneyScreen";
import PressableScale from "../common/PressableScale";
import Text from "../common/ReadableText";

export function eventDate({ year, era }: HistoryEntry) {
  const date = year == null ? null : year < 0 ? `${-year} BCE` : String(year);
  const period = era && `${era[0].toUpperCase()}${era.slice(1)} era`;
  return [date, period].filter(Boolean).join(" · ");
}

export default function HistoryTimeline({ entries }: { entries: HistoryEntry[] }) {
  const [index, setIndex] = useState(0);
  const current = Math.min(index, entries.length - 1);
  const entry = entries[current];
  if (!entry) return null;
  const photo = entry.placeId ? CURATED_BY_ID.get(entry.placeId) : undefined;
  return <View style={{ backgroundColor:G.surface, borderRadius:20, padding:16, gap:12 }}>
    <PressableScale key={entry.id} onPress={()=>router.push(`/history/${entry.id}`)} style={{gap:10}}>
      {photo && <Image source={photo.image} accessibilityLabel={photo.place}
        style={{width:"100%",height:190,borderRadius:14}}/>}
      <View style={{backgroundColor:G.subtle,borderRadius:14,padding:16,gap:8}}>
        <Text style={[s.heading,{color:G.emphasis}]}>{eventDate(entry) || entry.placeName}</Text>
        <View style={{height:4,backgroundColor:G.line}}>
          <View style={{height:4,backgroundColor:G.action,width:`${100*(current+1)/entries.length}%`}}/>
        </View>
      </View>
      <Text accessibilityLiveRegion="polite" style={s.heading}>{entry.eventTitle}</Text>
      {!!entry.description && <Text numberOfLines={3} style={s.body}>{entry.description}</Text>}
      <Text style={[s.body,{color:G.action}]}>Read the story →</Text>
    </PressableScale>
    {photo && <Action title={`Photo · ${photo.author} · ${photo.license}`} onPress={()=>router.push("/credits")}/>}
    <View style={[s.row,{alignItems:"center",justifyContent:"space-between"}]}>
      <Action title="Previous" disabled={!current} onPress={()=>setIndex(current-1)}/>
      <Text style={s.secondary}>{current+1} / {entries.length}</Text>
      <Action title="Next" disabled={current===entries.length-1} onPress={()=>setIndex(current+1)}/>
    </View>
  </View>;
}
