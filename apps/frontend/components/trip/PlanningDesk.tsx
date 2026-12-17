import React from 'react'
import {View,Text,Image,ScrollView,StyleSheet,useWindowDimensions} from 'react-native'
import {SafeAreaView} from 'react-native-safe-area-context'
import {router} from 'expo-router'
import {ArrowLeft,ArrowRight} from 'lucide-react-native'
import {Pressable} from '../common/EditorialControls'
import {useAppStore,type TripPrefs} from '../../stores/appStore'
export function usePlannerDraft(){
 const setPrefs=useAppStore(s=>s.setTripPrefs)
 const setState=useAppStore(s=>s.setDestinationState)
 const relaxed=useAppStore(s=>s.tripPrefs?.pace)
 return (data:Partial<TripPrefs>,review=false,state?:string)=>{
 const today=new Date(Date.now()+19800000+7*86400000).toISOString().slice(0,10)
 const startDate=data.startDate||today
 const endDate=data.endDate&&data.endDate>=startDate?data.endDate:new Date(Date.parse(startDate)+3*86400000).toISOString().slice(0,10)
 setState(state??null)
 setPrefs({origin:"",destination:"",budget:40000,travelers:2,pace:relaxed??'moderate',transportMode:'any',stayType:'budget',interests:[],...data,startDate,endDate,currency:'INR'})
 router.push({pathname:'/trip-preferences',params:{resume:'1',review:review?'1':'0'}})
 }
}
export function DeskButton({title,onPress,disabled=false,quiet=false}:{title:string;onPress:()=>void;disabled?:boolean;quiet?:boolean}){
 return <Pressable accessibilityLabel={title} style={[desk.button,quiet&&{backgroundColor:'transparent',paddingHorizontal:4}]} disabled={disabled} onPress={onPress}><Text style={[desk.label,{flexShrink:1,color:quiet?'#12665b':'#17264a'}]}>{title}</Text>{!quiet&&<ArrowRight size={18} color="#17264a"/>}</Pressable>
}
export function PlanningDesk({title,children,summary}:{title:string;children:React.ReactNode;summary:React.ReactNode}){
 const wide=useWindowDimensions().width>=880
 return <SafeAreaView style={{flex:1,backgroundColor:'#faf5e9'}}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{width:'100%',maxWidth:1100,alignSelf:'center',padding:wide?40:18,paddingBottom:80,gap:24}}>
 <Pressable style={[desk.row,{alignSelf:'flex-start'}]} onPress={()=>router.canGoBack()?router.back():router.replace('/state-selector')}><ArrowLeft color="#17264a" size={18}/><Text style={desk.label}>Back</Text></Pressable>
 <View style={{flexDirection:wide?'row':'column',gap:wide?54:24,alignItems:'flex-start'}}>
 <View style={{gap:20,minWidth:0,...(wide?{flex:1.6}:{width:'100%'})}}>
 <Text accessibilityRole="header" style={[desk.title,{fontSize:wide?45:33}]}>{title}</Text>{children}</View>
 <View style={{backgroundColor:'#17264a',borderRadius:20,overflow:'hidden',...(wide?{flex:1}:{width:'100%'})}}>
 {wide&&<Image source={require('../../assets/images/aaroh-travel-poster.jpg')} style={{width:'100%',aspectRatio:1.78}}/>}
 <View style={{padding:22,gap:12}}>{summary}</View></View></View>
 </ScrollView></SafeAreaView>
}
export const desk=StyleSheet.create({
title:{fontFamily:'PlayfairDisplay_700Bold',color:'#17264a',fontSize:26},
label:{fontFamily:'PlusJakartaSans_700Bold',fontSize:15,color:'#17264a'},
text:{fontFamily:'PlusJakartaSans_500Medium',fontSize:16,lineHeight:25,color:'#485469'},
light:{fontFamily:'PlusJakartaSans_500Medium',fontSize:16,lineHeight:24,color:'#fffdf7'},
input:{backgroundColor:'#fffdf7',borderColor:'#777365',fontFamily:'PlusJakartaSans_500Medium',fontSize:16,color:'#17264a',padding:14,minWidth:0},
button:{alignItems:'center',justifyContent:'center',minHeight:48,borderRadius:12,paddingHorizontal:18,backgroundColor:'#f5b82e',flexDirection:'row',gap:8,maxWidth:'100%'},
row:{flexDirection:'row',alignItems:'center',gap:12,flexWrap:'wrap'},
})
