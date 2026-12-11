import { EDITORIAL } from "../constants/colors";
import React, { useState } from 'react';
import { Linking, Text, View } from 'react-native';
import { TextInput } from "../components/common/EditorialControls";
import { router } from 'expo-router';
import JourneyScreen, { Action, QueryFeedback, journeyStyles as s } from '../components/common/JourneyScreen';
import { useApiQuery } from '../hooks/useApiQuery';
import { apiGet } from '../services/http';
import { getCities } from '../services/endpoints/places';
interface Forecast { source:string;fetchedAt:string;cached:boolean;days:{date:string;highC:number|null;lowC:number|null;rainChance:number|null;cloudCover:number|null;level:string;title:string;advice:string}[] }
const format=(n:number|null,unit:string)=>n===null?'Unavailable':`${n}${unit}`;
export default function WeatherScreen(){
  const cities=useApiQuery(signal=>getCities(undefined,signal));
  const available=(cities.data??[]).filter(city=>city.lat!==null && city.lng!==null);
  const [chosen,setChosen]=useState<string|null>(null);
  const [query,setQuery]=useState('');
  const matches=available.filter(item=>`${item.name} ${item.stateName}`.toLowerCase().includes(query.trim().toLowerCase()));
  const city=available.find(item=>item.id===chosen)??available[0];
  const weather=useApiQuery(signal=>city?apiGet<Forecast>('/weather',{lat:city.lat,lng:city.lng},{signal,timeoutMs:16000}):Promise.resolve(null),[city?.id]);
  return <JourneyScreen title="Let the skies guide you" intro="Seven-day forecasts for catalog cities, with cloud cover and rain probability. Forecasts help you prepare; they cannot guarantee safe travel.">
    <QueryFeedback loading={cities.loading} error={cities.error} retry={cities.refetch} empty={!available.length?'No catalog cities have coordinates yet. Forecast coverage is expanding soon.':undefined}/>
    <TextInput value={query} onChangeText={setQuery} accessibilityLabel="Find a forecast city" placeholder="Find a city or state" placeholderTextColor={EDITORIAL.muted} style={s.input}/>
    {query && !matches.length?<Text style={s.muted}>No catalog cities match. Try another city or state.</Text>:null}
    <Text style={s.muted}>{matches.length} cities match · Showing up to 24; refine your search for more.</Text>
    <View style={s.row}>{matches.slice(0,24).map(item=><Action key={item.id} title={`${item.id===city?.id?'✓ ':''}${item.name}`} onPress={()=>setChosen(item.id)}/>)}</View>
    {city?<><Text style={s.heading}>{city.name} · {city.stateName}</Text><QueryFeedback loading={weather.loading} error={weather.error} retry={weather.refetch}/>
      {!weather.loading && !weather.error && weather.data ? <>
        <Text style={s.muted}>Open-Meteo · {weather.data.cached?'Cached forecast':'Fetched forecast'} · {new Date(weather.data.fetchedAt).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})} · India time</Text>
        <View style={s.row}>{weather.data.days.map(day=><View key={day.date} style={[s.panel,{flexBasis:270,flexGrow:1,borderColor:day.level==='caution'?'#D89653':'#FFFFFF15'}]}><Text style={s.tag}>{new Date(`${day.date}T12:00:00+05:30`).toLocaleDateString('en-IN',{weekday:'long',month:'short',day:'numeric',timeZone:'Asia/Kolkata'})}</Text><Text style={s.heading}>{format(day.highC,'°')} / {format(day.lowC,'°C')}</Text><Text style={s.muted}>Rain chance: {format(day.rainChance,'%')} · Mean cloud: {format(day.cloudCover,'%')}</Text><Text style={s.heading}>{day.title}</Text><Text style={s.muted}>{day.advice}</Text></View>)}</View>
        <Action title="Refresh forecast" onPress={weather.refetch}/>
      </>:null}</>:null}
    <View style={s.panel}><Text style={s.tag}>WEATHER REROUTING · INTEGRATION PENDING</Text><Text style={s.muted}>This page displays provider forecasts. It does not change your trip. The itinerary rain-plan workflow requires a real generated itinerary and its AI provider.</Text><Action title="Open trip planner" onPress={()=>router.push('/trip-preferences')}/></View>
    <Action title="Weather data by Open-Meteo ↗" onPress={()=>{void Linking.openURL('https://open-meteo.com/');}}/>
  </JourneyScreen>;
}
