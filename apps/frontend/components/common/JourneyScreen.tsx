import React, { useMemo } from 'react';
import { useSuvidha } from '../../stores/suvidhaStore';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import COLORS from '../../constants/colors';
import { FONT_FAMILY } from '../../constants/typography';
import PressableScale from './PressableScale';

export function Action({ title, onPress, disabled = false }: { title: string; onPress: () => void; disabled?: boolean }) {
  const journeyStyles = useJourneyStyles();
  return <PressableScale accessibilityRole="button" accessibilityState={{disabled}} disabled={disabled} onPress={onPress} style={[journeyStyles.action, disabled && {opacity:0.5}]}><Text style={journeyStyles.actionText}>{title}</Text></PressableScale>;
}
export function QueryFeedback({ loading, error, retry, empty }: { loading: boolean; error: unknown; retry: () => void; empty?: string }) {
  if (loading) return <View style={journeyStyles.panel}><ActivityIndicator color={COLORS.secondary} accessibilityLabel="Loading" /><Text style={journeyStyles.muted}>Finding your next discovery…</Text></View>;
  if (error) return <View style={journeyStyles.panel} accessibilityLiveRegion="polite"><Text style={journeyStyles.heading}>Unable to load right now</Text><Text style={journeyStyles.muted}>Check your connection and try again. Your selections are kept.</Text><Action title="Try again" onPress={retry} /></View>;
  return empty ? <View style={journeyStyles.panel}><Text style={journeyStyles.muted}>{empty}</Text></View> : null;
}
export default function JourneyScreen({ title, intro, children }: { title: string; intro: string; children: React.ReactNode }) {
  const journeyStyles = useJourneyStyles();
  return <SafeAreaView style={journeyStyles.screen}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={journeyStyles.content}>
    <View style={journeyStyles.nav}><Action title="← Back" onPress={() => router.canGoBack() ? router.back() : router.replace('/(tabs)')} /><Action title="Explore" onPress={() => router.push('/(tabs)/explore')} /></View>
    <Text style={journeyStyles.eyebrow}>AAROH / INCREDIBLE INDIA</Text><Text accessibilityRole="header" style={journeyStyles.title}>{title}</Text><Text style={journeyStyles.intro}>{intro}</Text>{children}
  </ScrollView></SafeAreaView>;
}
export const journeyStyles = StyleSheet.create({
  screen:{flex:1,backgroundColor:COLORS.background}, content:{padding:24,paddingBottom:100,width:'100%',maxWidth:1120,alignSelf:'center',gap:18},
  nav:{flexDirection:'row',justifyContent:'space-between',gap:12}, eyebrow:{color:COLORS.secondary,fontSize:12,letterSpacing:2,fontFamily:FONT_FAMILY.sansBold,marginTop:12},
  title:{color:COLORS.text,fontSize:38,fontFamily:FONT_FAMILY.displayBold},intro:{color:COLORS.subtitle,fontSize:17,lineHeight:27,maxWidth:760,marginBottom:12},
  heading:{color:COLORS.text,fontSize:21,fontFamily:FONT_FAMILY.sansBold},muted:{color:COLORS.subtitle,fontSize:15,lineHeight:24},
  panel:{padding:22,borderRadius:20,backgroundColor:COLORS.surface,borderColor:COLORS.borderSoft,borderWidth:1,gap:12},
  action:{paddingHorizontal:16,paddingVertical:13,borderRadius:12,backgroundColor:'#352115',minHeight:46},actionText:{color:'#FFB98A',fontFamily:FONT_FAMILY.sansBold,fontSize:14},
  input:{color:COLORS.text,fontSize:17,borderRadius:14,borderWidth:1,borderColor:COLORS.border,padding:16,backgroundColor:COLORS.surface,minHeight:52},
  row:{flexDirection:'row',flexWrap:'wrap',gap:12},tag:{color:'#81D9BC',fontSize:12,fontFamily:FONT_FAMILY.sansBold,letterSpacing:1},
});

// Supported Journey screens opt in; existing layouts keep their established sizes.
export function useJourneyStyles() {
  const { largeText } = useSuvidha();
  return useMemo(() => {
    if (!largeText) return journeyStyles;
    const next = { ...journeyStyles };
    for (const key of ['title','intro','heading','muted','actionText','input','tag'] as const) {
      const original = journeyStyles[key];
      next[key] = { ...original, fontSize: Math.max(original.fontSize, 20), ...('lineHeight' in original ? { lineHeight: Math.max(Number(original.lineHeight), 30) } : {}) } as never;
    }
    return next;
  }, [largeText]);
}
