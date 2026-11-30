import React, { useEffect, useRef, useState } from 'react';
import { Animated, Image, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useReducedMotion } from 'react-native-reanimated';
import JourneyScreen, { Action, journeyStyles as s } from '../components/common/JourneyScreen';
import PressableScale from '../components/common/PressableScale';
import { CURATED_MEDIA } from '../constants/curatedMedia';

const FRAMES = [CURATED_MEDIA[0],CURATED_MEDIA[1],CURATED_MEDIA[2],CURATED_MEDIA[3],CURATED_MEDIA[4]];
export default function CinemaScreen(){
 const [index,setIndex]=useState(0);const [playing,setPlaying]=useState(false);
 const reduceMotion=useReducedMotion();const scale=useRef(new Animated.Value(1)).current;
 useEffect(()=>{
  scale.setValue(1);
  if(!playing||reduceMotion)return;
  const motion=Animated.loop(Animated.sequence([
   Animated.timing(scale,{toValue:1.085,duration:9500,useNativeDriver:true}),
   Animated.timing(scale,{toValue:1,duration:9500,useNativeDriver:true}),
  ]));motion.start();return()=>motion.stop();
 },[index,playing,reduceMotion,scale]);
 const frame=FRAMES[index];
 return <JourneyScreen title="India in still moments" intro="A photographic motion gallery made from documented Commons images. Play and pause a slow camera-like movement, or choose another place. These are photographs, not video footage or AI-generated films.">
  <View style={[s.panel,{padding:0,overflow:'hidden'}]}>
   <View style={{height:440,backgroundColor:'#161923',overflow:'hidden'}}>
    <Animated.Image source={frame.image} resizeMode="cover" style={{width:'100%',height:'100%',transform:[{scale}]}} accessibilityLabel={`${frame.place} still photograph`}/>
    <LinearGradient colors={['#12151B00','#12151B45','#09090BEE']} style={{position:'absolute',top:0,bottom:0,left:0,right:0}}/>
    <View style={{position:'absolute',left:24,right:24,bottom:24,gap:6}}>
     <Text style={s.tag}>PHOTO MOTION PREVIEW · {String(index+1).padStart(2,'0')} / {FRAMES.length}</Text>
     <Text style={[s.heading,{fontSize:32}]}>{frame.place}</Text><Text style={s.muted}>{frame.state} · Photograph by {frame.author} · {frame.license}</Text>
    </View>
   </View>
   <View style={[s.row,{padding:18}]}><Action title={playing?'Pause motion':'Play motion'} onPress={()=>setPlaying(v=>!v)}/><Action title="Previous" onPress={()=>setIndex(i=>(i+FRAMES.length-1)%FRAMES.length)}/><Action title="Next" onPress={()=>setIndex(i=>(i+1)%FRAMES.length)}/><Action title="Open this place" onPress={()=>router.push(`/destination/${frame.id}` as never)}/></View>
  </View>
  {reduceMotion?<Text style={s.muted}>Reduced motion is enabled on this device. The gallery shows still images without animation.</Text>:null}
  <View style={s.row}>{FRAMES.map((item,i)=><PressableScale key={item.id} accessibilityRole="button" accessibilityLabel={`Show ${item.place}`} onPress={()=>setIndex(i)} style={[s.panel,{flexBasis:170,flexGrow:1,padding:9,borderColor:i===index?'#E2AA69':'#FFFFFF18'}]}><Image source={item.image} style={{height:100,width:'100%',borderRadius:10}}/><Text style={s.heading} numberOfLines={1}>{item.place}</Text><Text style={s.muted}>{item.state}</Text></PressableScale>)}</View>
  <View style={s.panel}><Text style={s.tag}>AI CINEMATIC VIDEO · COMING SOON</Text><Text style={s.muted}>Motion here is applied to still photographs only. No film, generated video, narration, soundtrack, streaming service or licensed existing MP4 is being represented as available.</Text><View style={s.row}><Action title="Photo credits and licenses" onPress={()=>router.push('/credits' as never)}/><Action title="Curated video catalog status" onPress={()=>router.push('/videos' as never)}/></View></View>
 </JourneyScreen>;
}
