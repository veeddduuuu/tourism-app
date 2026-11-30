import React, { useState } from 'react';
import { Image, Text, View, type LayoutChangeEvent, type GestureResponderEvent } from 'react-native';
import { router } from 'expo-router';
import JourneyScreen, { Action, QueryFeedback, journeyStyles as s } from '../components/common/JourneyScreen';
import { CURATED_MEDIA, HISTORIC_TAJ } from '../constants/curatedMedia';
import { useApiQuery } from '../hooks/useApiQuery';
import { getHistory } from '../services/endpoints/history';

const TAJ_ID = CURATED_MEDIA[0].id;
const TODAY = CURATED_MEDIA[0];
export default function MonumentTimeScreen() {
  const [percent,setPercent] = useState(50);
  const [width,setWidth] = useState(720);
  const history = useApiQuery(signal => getHistory({placeId:TAJ_ID,limit:20},signal));
  const move = (e:GestureResponderEvent) => setPercent(Math.max(0,Math.min(100,Math.round(e.nativeEvent.locationX / width * 100))));
  const measure = (e:LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);
  return <JourneyScreen title="A monument across time" intro="Move between a historical photochrom from around 1890–1900 and a modern photograph of the Taj Mahal. The viewpoints differ; this is a photographic comparison, not an AR reconstruction.">
    <View style={[s.panel,{padding:12}]}>
      <View onLayout={measure} onStartShouldSetResponder={()=>true} onMoveShouldSetResponder={()=>true} onResponderGrant={move} onResponderMove={move} accessibilityLabel="Then and now photo comparison" style={{height:Math.min(width*0.62,470),minHeight:240,overflow:'hidden',borderRadius:16,backgroundColor:'#171B22'}}>
        <Image source={TODAY.image} style={{width:'100%',height:'100%',position:'absolute'}} resizeMode="cover" accessibilityLabel="Taj Mahal contemporary photograph"/>
        <View style={{position:'absolute',top:0,bottom:0,left:0,width:`${percent}%`,overflow:'hidden'}}><Image source={HISTORIC_TAJ.image} style={{width,height:'100%'}} resizeMode="cover" accessibilityLabel="Taj Mahal photochrom circa 1890 to 1900"/></View>
        <View style={{position:'absolute',left:`${percent}%`,top:0,bottom:0,width:3,backgroundColor:'#F5D090'}}/>
        <View style={{position:'absolute',left:12,top:12,backgroundColor:'#171B22CC',padding:9,borderRadius:9}}><Text style={s.tag}>THEN · c. 1890–1900</Text></View>
        <View style={{position:'absolute',right:12,top:12,backgroundColor:'#171B22CC',padding:9,borderRadius:9}}><Text style={s.tag}>NOW · 2016</Text></View>
      </View>
      <View style={s.row}><Action title="Show more of then" onPress={()=>setPercent(75)}/><Action title="Half & half" onPress={()=>setPercent(50)}/><Action title="Show more of now" onPress={()=>setPercent(25)}/></View>
      <Text style={s.muted}>Photographs: {HISTORIC_TAJ.author} ({HISTORIC_TAJ.license}) and {TODAY.author} ({TODAY.license}). Different dates, lighting and camera positions prevent pixel-level alignment.</Text>
      <Action title="Photo sources and licenses" onPress={()=>router.push('/credits' as never)}/>
    </View>
    <View style={s.panel}><Text style={s.tag}>CATALOG HISTORY · LIVE READ</Text><Text style={s.heading}>Stories behind the marble</Text>
      <QueryFeedback loading={history.loading} error={history.error} retry={history.refetch} empty={!history.data?.items.length?'No linked catalog events are available for this monument yet.':undefined}/>
      {!history.loading&&!history.error&&history.data?.items.map(entry=><View key={entry.id} style={{paddingVertical:10,borderTopColor:'#FFFFFF22',borderTopWidth:1}}><Text style={s.tag}>{entry.year??'UNDATED'}</Text><Text style={s.heading}>{entry.eventTitle}</Text><Text style={s.muted}>{entry.description??'Open the event for available context.'}</Text><Action title="Read catalog event" onPress={()=>router.push(`/history/${entry.id}` as never)}/></View>)}
    </View>
    <View style={s.panel}><Text style={s.tag}>CAMERA AR · IN DEVELOPMENT</Text><Text style={s.muted}>This experience compares two documented images and live catalog events. It does not reconstruct the past, align a camera view, or claim archaeological validation.</Text></View>
  </JourneyScreen>;
}
