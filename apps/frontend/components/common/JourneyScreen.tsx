import React, { useMemo } from 'react';
import { useSuvidha } from '../../stores/suvidhaStore';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import COLORS, { EDITORIAL } from '../../constants/colors';
import { FONT_FAMILY } from '../../constants/typography';
import PressableScale from './PressableScale';
import { ArrowLeft, Compass, CircleAlert, Search } from 'lucide-react-native';

export function Action({ title, onPress, disabled = false, variant = "secondary" }: {
  title: string; onPress: () => void; disabled?: boolean; variant?: "primary" | "secondary" | "danger";
}) {
  const journeyStyles = useJourneyStyles();
  return <PressableScale disabled={disabled} onPress={onPress}
    style={[journeyStyles.action, variant === "primary" && journeyStyles.primary, variant === "danger" && journeyStyles.danger, disabled && { opacity: 0.5 }]}>
    <Text style={journeyStyles.actionText}>{title}</Text>
  </PressableScale>;
}
export function QueryFeedback({ loading, error, retry, empty }: { loading: boolean; error: unknown; retry: () => void; empty?: string }) {
  if (loading) return <View style={journeyStyles.feedback} accessibilityLiveRegion="polite"><ActivityIndicator color={EDITORIAL.ink} accessibilityLabel="Loading" /><Text style={journeyStyles.feedbackText}>Loading…</Text></View>;
  if (error) return <View style={[journeyStyles.feedback, journeyStyles.danger]} accessibilityRole="alert"><CircleAlert color={EDITORIAL.ink} size={24} /><View style={journeyStyles.feedbackCopy}><Text style={journeyStyles.feedbackText}>Unable to load right now</Text><Action title="Try again" onPress={retry} /></View></View>;
  return empty ? <View style={journeyStyles.feedback}><Search color={EDITORIAL.ink} size={23} /><Text style={journeyStyles.feedbackText}>{empty}</Text></View> : null;
}
export default function JourneyScreen({ title, intro, children }: { title: string; intro: string; children: React.ReactNode }) {
  const journeyStyles = useJourneyStyles();
  return <SafeAreaView style={journeyStyles.screen}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={journeyStyles.content}>
    <View style={journeyStyles.nav}>
      <PressableScale style={journeyStyles.navButton} onPress={() => router.canGoBack() ? router.back() : router.replace('/(tabs)')}><ArrowLeft color={EDITORIAL.paper} size={18} /><Text style={journeyStyles.navLabel}>Back</Text></PressableScale>
      <PressableScale style={journeyStyles.navButton} onPress={() => router.navigate('/(tabs)/explore')}><Compass color={EDITORIAL.paper} size={18} /><Text style={journeyStyles.navLabel}>Explore</Text></PressableScale>
    </View>
    <View style={journeyStyles.masthead}>
      <Text accessibilityRole="header" style={journeyStyles.title}>{title}</Text>
      {!!intro && <Text style={journeyStyles.intro}>{intro}</Text>}
    </View>
    {children}
  </ScrollView></SafeAreaView>;
}
export const journeyStyles = StyleSheet.create({
  screen:{flex:1,backgroundColor:COLORS.background}, content:{padding:18,paddingBottom:100,width:'100%',maxWidth:1120,alignSelf:'center',gap:18},
  nav:{flexDirection:'row',justifyContent:'space-between',gap:12},
  navButton:{flexDirection:'row',alignItems:'center',gap:7,paddingHorizontal:11,borderRadius:10,backgroundColor:EDITORIAL.panel},
  navLabel:{color:EDITORIAL.paper,fontFamily:FONT_FAMILY.sansBold,fontSize:13},
  masthead:{backgroundColor:EDITORIAL.card,borderRadius:24,borderBottomWidth:5,borderBottomColor:EDITORIAL.coral,padding:23,gap:8},
  title:{color:EDITORIAL.ink,fontSize:38,fontFamily:FONT_FAMILY.displayBold},intro:{color:'#484963',fontSize:16,lineHeight:24,maxWidth:760},
  heading:{color:COLORS.text,fontSize:21,fontFamily:FONT_FAMILY.sansBold},muted:{color:COLORS.subtitle,fontSize:15,lineHeight:24},
  panel:{padding:18,borderRadius:16,backgroundColor:COLORS.surface,borderColor:EDITORIAL.border,borderWidth:1,gap:12},
  action:{paddingHorizontal:16,paddingVertical:12,borderRadius:10,backgroundColor:EDITORIAL.paper,minHeight:46,justifyContent:'center'},actionText:{color:EDITORIAL.ink,fontFamily:FONT_FAMILY.sansBold,fontSize:14},
  primary:{backgroundColor:EDITORIAL.marigold},
  danger:{backgroundColor:EDITORIAL.coral},
  feedback:{flexDirection:'row',alignItems:'center',gap:12,padding:16,borderRadius:14,backgroundColor:EDITORIAL.teal},
  feedbackCopy:{flex:1,gap:8},
  feedbackText:{color:EDITORIAL.ink,fontFamily:FONT_FAMILY.sansBold,fontSize:15,flexShrink:1},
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
