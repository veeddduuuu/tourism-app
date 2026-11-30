import React from 'react';
import { ImageBackground, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import JourneyScreen, { Action, journeyStyles as s } from '../components/common/JourneyScreen';
import { CURATED_MEDIA } from '../constants/curatedMedia';

const stops = [
 {time:'00:00 · 45 SEC',title:'Find your India',copy:'Start with Home and Explore. Open the Taj Mahal and save it on this browser. The device wishlist survives a browser restart.',route:'/explore',action:'Open Explore',status:'BROWSER VERIFIED'},
 {time:'00:45 · 45 SEC',title:'A taste of the region',copy:'Open Pav Bhaji, double the ingredients and try step-by-step cooking. Twenty food records currently have ingredients and steps; the wider recipe collection is growing.',route:'/food/27c9995d-4e17-4861-a1a6-de09ddf90c46',action:'Explore the recipe',status:'BROWSER VERIFIED'},
 {time:'01:30 · 90 SEC',title:'An itinerary with a story',copy:'Show the dated Jaipur example first, then optionally create a live plan. Live generation varies with the provider. Catalog links and estimates are inspectable; travel prices need checking.',route:'/example-trip',action:'Open the dated Jaipur example',status:'PREVIOUSLY GENERATED EXAMPLE'},
 {time:'03:00 · 45 SEC',title:'A journey worth keeping',copy:'Write a dated Jaipur memory, save it on this browser and reload. Search or edit the memory, then share your own words. Account sync and AI photo narratives remain on the roadmap.',route:'/feature/safarnama',action:'Keep a travel memory',status:'BROWSER-LOCAL JOURNAL'},
 {time:'03:45 · 45 SEC',title:'Threads of India',copy:'Change the garment, colour, decorative pattern and concept size. This is an interactive illustration; camera fitting and 3D remain in development.',route:'/feature/wardrobe',action:'Try the clothing preview',status:'PREVIEW AVAILABLE'},
 {time:'04:30 · 45 SEC',title:'A monument across time',copy:'Move between genuine historic and contemporary photographs of the Taj Mahal, then open a linked historical event. The images have different viewpoints.',route:'/monument-time',action:'Compare then and now',status:'PHOTO COMPARISON PREVIEW'},
 {time:'05:15 · 45 SEC',title:'A moment of stillness',copy:'Play and pause movement over documented photographs, change the destination, and inspect its source credits. AI-generated film remains on the roadmap.',route:'/cinema',action:'Open the motion gallery',status:'LICENSED STILL-PHOTO PREVIEW'},
 {time:'06:00 · 60 SEC',title:'Useful beyond the presentation',copy:'Finish with a dated weather forecast or a regional text snapshot, then show the transparent feature roadmap. Keep the total around seven minutes.',route:'/weather',action:'Check the weather',status:'LIVE PROVIDER'},
];
export default function DemoScreen(){
 return <JourneyScreen title="Seven minutes. Many Indias." intro="A guided presentation through working journeys and interactive previews. Choose a stop below, then use Back to return to the tour.">
  <ImageBackground source={CURATED_MEDIA[2].image} imageStyle={{width:'100%',height:'100%',borderRadius:22}} resizeMode="cover" style={{minHeight:260,borderRadius:22,overflow:'hidden',justifyContent:'flex-end'}}>
   <LinearGradient colors={['#080F1500','#080F15EB']} style={{position:'absolute',top:0,bottom:0,left:0,right:0}}/>
   <View style={{padding:24,gap:8}}><Text style={s.tag}>AAROH / PROFESSOR DEMONSTRATION</Text><Text style={[s.heading,{fontSize:28}]}>Culture to discover. A journey to keep.</Text><Text style={{color:'#E5D7C4',fontSize:12}}>Photo: Vyacheslav Argenberg · CC BY 4.0 · Source in Photo credits</Text></View>
  </ImageBackground>
  <View style={s.row}>{stops.map((stop,i)=><View key={stop.route} style={[s.panel,{flexBasis:310,flexGrow:1}]}><Text style={s.tag}>{String(i+1).padStart(2,'0')} / {stop.time}</Text><Text style={s.heading}>{stop.title}</Text><Text style={s.muted}>{stop.copy}</Text><Text style={{color:'#E3BC85',fontSize:11,letterSpacing:1}}>{stop.status}</Text><Action title={stop.action} onPress={()=>router.push(stop.route as never)}/></View>)}</View>
  <View style={s.panel}><Text style={s.heading}>Keep the demonstration clear</Text><Text style={s.muted}>Guest browsing does not require sign-in. Account trips and GPS check-ins require a real account and permissions. AR, 3D, generated film, bookings and payments are not available integrations. A live provider failure has a retry state; the dated itinerary example stays separate from live generation.</Text><View style={s.row}><Action title="Live trip planner" onPress={()=>router.push('/trip-preferences')}/><Action title="AI story · voice depends on device" onPress={()=>router.push('/story?state=Rajasthan' as never)}/><Action title="Travel journal" onPress={()=>router.push('/feature/safarnama' as never)}/><Action title="Offline snapshots" onPress={()=>router.push('/offline')}/><Action title="Ask Bharat · sources & honest unknowns" onPress={()=>router.push('/ask-bharat' as never)}/><Action title="Full feature roadmap" onPress={()=>router.push('/showcase')}/><Action title="Photo sources" onPress={()=>router.push('/credits')}/></View></View>
 </JourneyScreen>;
}
