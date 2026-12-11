import React from 'react';
import { ImageBackground, Text, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import PressableScale from '../common/PressableScale';
import { CURATED_MEDIA } from '../../constants/curatedMedia';
import { FONT_FAMILY } from '../../constants/typography';

const moments=[
 {media:CURATED_MEDIA[0],eyebrow:'ICONIC INDIA',detail:'A story written in marble',route:'/destination/'+CURATED_MEDIA[0].id},
 {media:CURATED_MEDIA[1],eyebrow:'CITY OF PALACES',detail:'Walk through Jaipur',route:'/state?name=Rajasthan'},
 {media:CURATED_MEDIA[4],eyebrow:'SLOW TRAVEL',detail:'Find Kerala’s waterways',route:'/state?name=Kerala'},
];
export default function ExploreEditorial(){
 const {width}=useWindowDimensions();const wide=width>=800;
 return <View style={{gap:14,marginTop:22}}>
   <View><Text style={{color:'#EFC791',fontFamily:FONT_FAMILY.sansBold,fontSize:12,letterSpacing:2}}>EDITORIAL JOURNEYS</Text><Text style={{color:'#FAF7F2',fontFamily:FONT_FAMILY.displayBold,fontSize:27,marginTop:4}}>Start somewhere unforgettable.</Text></View>
   <View style={{flexDirection:wide?'row':'column',gap:14}}>
    {moments.map((moment,i)=><PressableScale key={moment.media.id} accessibilityRole="button" accessibilityLabel={`Explore ${moment.media.place}`} onPress={()=>router.push(moment.route as never)} style={{flex:wide?(i===0?1.65:1):undefined,height:wide?300:i===0?280:180,overflow:'hidden',borderRadius:22,backgroundColor:'#1C1C21'}}>
      <ImageBackground source={moment.media.image} resizeMode="cover" imageStyle={{width:'100%',height:'100%'}} style={{flex:1,justifyContent:'flex-end'}}>
       <LinearGradient colors={['#09090B00','#09090B30','#09090BEB']} style={{position:'absolute',top:0,bottom:0,left:0,right:0}}/>
       <View style={{padding:20,gap:5}}><Text style={{color:'#EFC791',fontFamily:FONT_FAMILY.sansBold,fontSize:11,letterSpacing:1.5}}>{moment.eyebrow}</Text><Text style={{color:'#FFF8EF',fontFamily:FONT_FAMILY.displayBold,fontSize:i===0?28:23}}>{moment.media.place}</Text><Text style={{color:'#E3D9CA',fontFamily:FONT_FAMILY.sans,fontSize:14}}>{moment.detail} →</Text><Text style={{color:'#D9D0C3',fontSize:10}}>Photo: {moment.media.author} · {moment.media.license}</Text></View>
      </ImageBackground>
    </PressableScale>)}
   </View>
   <PressableScale accessibilityRole="link" onPress={() => router.push('/credits')} style={{ alignSelf: 'flex-start', justifyContent: 'center' }}>
     <Text style={{color:'#FFC84D',fontSize:13,textDecorationLine:'underline'}}>Photo credits and licenses</Text>
   </PressableScale>
  </View>;
}
