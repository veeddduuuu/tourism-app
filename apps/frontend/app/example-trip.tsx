import React from 'react';
import { ImageBackground, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import JourneyScreen, { Action, journeyStyles as s } from '../components/common/JourneyScreen';
import { CURATED_MEDIA } from '../constants/curatedMedia';
import type { TripPlan } from '../services/contracts';

// A saved response from a real guest provider run on 2026-11-05, never regenerated here.
const example = require('../assets/demo/jaipur-trip-2026-11-05.json') as TripPlan;
const money=(n:number)=>`₹${Math.round(n).toLocaleString('en-IN')}`;
export default function ExampleTripScreen(){
 const generated=example.meta?.generated_at ? new Date(example.meta.generated_at).toLocaleDateString('en-IN',{day:'numeric',month:'long',year:'numeric'}) : '5 November 2026';
 return <JourneyScreen title="A journey already imagined" intro="A previously generated Jaipur itinerary from a real Aaroh AI request. This fixed example is available instantly for presentations and has not been refreshed for your dates, weather or prices.">
  <View style={[s.panel,{padding:0,overflow:'hidden'}]}>
   <ImageBackground source={CURATED_MEDIA[1].image} imageStyle={{width:'100%',height:'100%'}} style={{height:290,justifyContent:'flex-end'}} resizeMode="cover"><LinearGradient colors={['#09090B00','#09090BEE']} style={{position:'absolute',top:0,bottom:0,left:0,right:0}}/><View style={{padding:22,gap:6}}><Text style={s.tag}>PREVIOUSLY GENERATED EXAMPLE · {generated.toUpperCase()}</Text><Text style={[s.heading,{fontSize:33}]}>Three days in Jaipur</Text><Text style={s.muted}>Delhi origin · two travellers · heritage and food · {money(example.budget.total)} AI-estimated total</Text><Text style={{color:'#DCC7B1',fontSize:11}}>Photo: Donvikro · CC BY-SA 4.0 · source in Photo credits</Text></View></ImageBackground>
  </View>
  <View style={s.panel}><Text style={s.tag}>EXAMPLE, NOT A LIVE PLAN</Text><Text style={s.muted}>Generated on {generated} for {example.start_date} to {example.end_date}. The request returned {example.meta.grounding?.catalog_stops}/{example.meta.grounding?.named_stops} named catalog stops. Accommodation, travel costs, opening hours, safety and weather are AI estimates or may now be outdated. No booking, ticket or saved account trip was created.</Text><View style={s.row}><Action title="Create my own live plan" onPress={()=>router.push('/trip-preferences' as never)}/><Action title="Photo credits" onPress={()=>router.push('/credits' as never)}/></View></View>
  <View style={s.row}>{example.itinerary.days.map((day,index)=><View key={day.date} style={[s.panel,{flexBasis:300,flexGrow:1}]}><Text style={s.tag}>DAY {index+1} · {day.date}</Text><Text style={s.heading}>{day.theme}</Text><Text style={s.muted}>{day.city} · {money(day.estimated_cost)} estimated for the group</Text><Text style={s.muted}>Morning · {day.morning}</Text><Text style={s.muted}>Afternoon · {day.afternoon}</Text><Text style={s.muted}>Evening · {day.evening}</Text><Text style={s.tag}>CATALOG PLACES</Text>{(day.stops ?? []).filter(stop=>stop.place_id).map(stop=><Action key={stop.place_id!} title={`${stop.name} →`} onPress={()=>router.push(`/destination/${stop.place_id}` as never)}/>)}</View>)}</View>
  <View style={s.panel}><Text style={s.heading}>How the estimate was divided</Text><Text style={s.muted}>Travel {money(example.budget.travel)} · Stay {money(example.budget.lodging)} · Food {money(example.budget.food)} · Activities {money(example.budget.activities)}</Text><Text style={s.muted}>This is an earlier model estimate. Please verify real quotes, local conditions and official advisories before making travel decisions.</Text></View>
 </JourneyScreen>;
}
