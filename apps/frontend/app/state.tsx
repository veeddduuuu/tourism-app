import React, { useState } from 'react';
import { Image, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import JourneyScreen, { Action, QueryFeedback, journeyStyles as s } from '../components/common/JourneyScreen';
import PressableScale from '../components/common/PressableScale';
import { useApiQuery } from '../hooks/useApiQuery';
import { getPlaces } from '../services/endpoints/places';
import { getCatalogStates } from '../services/endpoints/catalog';
import { useAppStore } from '../stores/appStore';

export default function StateScreen() {
  const params=useLocalSearchParams<{name?:string}>();
  const name=typeof params.name === 'string' ? params.name : '';
  const [page,setPage]=useState(1);
  const setDestinationState=useAppStore(store => store.setDestinationState);
  const states=useApiQuery(getCatalogStates);
  const region=states.data?.find(state => state.name===name);
  const result=useApiQuery(signal => name ? getPlaces({state:name,page,limit:20},signal) : Promise.resolve(null),[name,page]);
  return <JourneyScreen title={name || 'Choose a region'} intro={region?.description ?? 'Discover landmarks, local flavours and stories from this region.'}>
    {!name ? <Action title="Browse states" onPress={()=>router.replace('/states' as never)} /> : <>
      <View style={s.panel}><Text style={s.tag}>{region?.capital ? `CAPITAL: ${region.capital}` : 'REGIONAL GUIDE'}</Text><Text style={s.muted}>{[region?.bestSeason && `Best season: ${region.bestSeason}`,region?.language && `Languages: ${region.language}`].filter(Boolean).join(' · ') || 'Season and language details are expanding soon.'}</Text><Action title={`Plan a trip to ${name}`} onPress={()=>{setDestinationState(name);router.push('/trip-preferences');}} /><Action title={`Hear the story of ${name}`} onPress={()=>router.push({pathname:'/story',params:{state:name}} as never)} /><View style={s.row}><Action title="Regional food" onPress={()=>{setDestinationState(name);router.push('/(tabs)/food');}} /><Action title="Festivals" onPress={()=>{router.push({pathname:'/(tabs)/festivals',params:{state:name}} as never);}} /></View></View>
      <Action title={`Watch videos from ${name}`} onPress={() => router.push({ pathname: '/videos', params: { state: name } })} />
      <Text style={s.heading}>{result.data?.total ?? '…'} places in the catalog</Text><QueryFeedback loading={result.loading} error={result.error} retry={result.refetch} empty={!result.data?.items.length ? 'Place coverage for this region is expanding soon. Explore another state or plan your route.' : undefined} />
      {!result.loading && !result.error && <View style={s.row}>{result.data?.items.map(place=><View key={place.id} style={{flexBasis:300,flexGrow:1,maxWidth:520}}><PressableScale accessibilityRole="button" onPress={()=>router.push(`/destination/${place.id}`)} style={s.panel}>{place.images[0] ? <Image source={{uri:place.images[0]}} style={{height:170,width:'100%',borderRadius:14}} /> : null}<Text style={s.tag}>{place.category?.toUpperCase()} · {place.cityName}</Text><Text style={s.heading}>{place.name}</Text><Text numberOfLines={3} style={s.muted}>{place.historyBrief ?? 'Open this place to explore available details.'}</Text><Text style={s.tag}>VIEW PLACE →</Text></PressableScale></View>)}</View>}
      <View style={s.row}>{page>1 ? <Action title="Previous places" onPress={()=>setPage(p=>p-1)} /> : null}{result.data && page*20<result.data.total ? <Action title="Next places" onPress={()=>setPage(p=>p+1)} /> : null}</View>
    </>}
  </JourneyScreen>;
}
