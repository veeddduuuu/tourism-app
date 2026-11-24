import React from 'react';
import {Text,View} from 'react-native';
import {router} from 'expo-router';
import {LinearGradient} from 'expo-linear-gradient';
import {Action,journeyStyles as s} from '../common/JourneyScreen';
export default function ShowcaseBanner(){return <LinearGradient colors={['#3C251C','#17242B','#14141D']} style={{margin:20,padding:24,borderRadius:22,borderWidth:1,borderColor:'#C8922A44',gap:14}}><Text style={s.tag}>YOUR CULTURAL COMPANION</Text><Text style={s.heading}>From timeless places to tomorrow&apos;s possibilities.</Text><Text style={s.muted}>Browse regional discoveries, check the skies, and explore every feature with clear preview and integration labels.</Text><View style={s.row}><Action title="Seven-minute demo" onPress={()=>router.push('/demo' as never)}/><Action title="Feature Showcase →" onPress={()=>router.push('/showcase' as never)}/><Action title="Browse states" onPress={()=>router.push('/states' as never)}/></View></LinearGradient>;}
