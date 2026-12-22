import { useAppLanguage } from "../../providers/AppLanguageProvider";
import { editorialStyles } from "../../constants/editorialStyles";
import React, { useMemo } from 'react';
import { useSuvidha } from '../../stores/suvidhaStore';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { useIsFocused } from "@react-navigation/native";
import { StatusBar } from "expo-status-bar";
import { useAppAuth } from "../../providers/authContext";
import { userMessage } from "../../services/userMessage";
import { FONT_FAMILY, typeStyles } from "../../constants/typography";
import SPACING from "../../constants/spacing";
import Text from "./ReadableText";
import Button from "./Button";
import { router, type Href } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import COLORS, { EDITORIAL, GUIDE as G } from '../../constants/colors';
import PressableScale from './PressableScale';
import { ArrowLeft, ArrowRight, Compass, CircleAlert, Search } from 'lucide-react-native';

export function Action(props: React.ComponentProps<typeof Button>) {
  return <Button variant="secondary" {...props} />;
}

export function QueryFeedback({ loading, error, retry, empty }: {
  loading: boolean; error: unknown; retry: () => void; empty?: string;
}) {
  const { t } = useAppLanguage();
  const { enabled } = useAppAuth();
  if (loading) return (
    <View style={guideStyles.feedback} accessibilityLiveRegion="polite" accessibilityState={{ busy: true }}>
      <ActivityIndicator color={G.action} />
      <Text style={guideStyles.body}>{t("errorLoading")}</Text>
    </View>
  );
  if (error) {
    const { kind } = userMessage(error);
    const signIn = kind === "signIn";
    return (
      <View style={[guideStyles.feedback, { backgroundColor: G.surface }]}>
        <CircleAlert color={G.danger} size={24} />
        <View style={guideStyles.feedbackCopy}>
          <Text accessibilityRole="alert" style={[guideStyles.body, { color: G.danger }]}>{signIn && !enabled ? t("errorSignInUnavailable") : t(`error_${kind}`)}</Text>
          {kind !== "denied" && (!signIn || enabled) && <Action title={t(signIn ? "signIn" : "tryAgain")}
            onPress={signIn ? () => router.push("/login") : retry} />}
        </View>
      </View>
    );
  }
  return empty ? (
    <View style={guideStyles.feedback} accessibilityLiveRegion="polite">
      <Search color={G.action} size={23} />
      <Text style={guideStyles.body}>{empty}</Text>
    </View>
  ) : null;
}

export default function JourneyScreen({ aboveTabBar, scrollRef, title, intro, children, direction: requestedDirection, light = false, parent = "/(tabs)" }: {
  aboveTabBar?: boolean; scrollRef?: React.RefObject<ScrollView | null>; title: string; intro?: string; children: React.ReactNode; direction?: "ltr" | "rtl"; light?: boolean; parent?: Href;
}) {
  const { t, direction: appDirection } = useAppLanguage();
  const direction = requestedDirection ?? appDirection;
  const BackIcon = direction === "rtl" ? ArrowRight : ArrowLeft;
  const focused = useIsFocused();
  const back = () => router.canGoBack() ? router.back() : router.replace(parent);
  if (light) return (
    <SafeAreaView style={[guideStyles.screen, { direction }]} edges={aboveTabBar ? ["top", "left", "right"] : undefined}>
      {focused && <StatusBar style="dark" />}
      <ScrollView ref={scrollRef} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets
        contentContainerStyle={guideStyles.content}>
        <View style={guideStyles.toolbar}>
          <PressableScale accessibilityLabel={t("back")} onPress={back} style={guideStyles.back}>
            <BackIcon color={G.action} size={24} />
          </PressableScale>
          <Text accessibilityRole="header" style={guideStyles.title}>{title}</Text>
        </View>
        {!!intro && <Text style={guideStyles.body}>{intro}</Text>}
        {children}
      </ScrollView>
    </SafeAreaView>
  );
  return <SafeAreaView style={[journeyStyles.screen, { direction }]}><ScrollView ref={scrollRef} keyboardShouldPersistTaps="handled" contentContainerStyle={journeyStyles.content}>
    <View style={journeyStyles.nav}>
      <PressableScale style={journeyStyles.navButton} onPress={back}><BackIcon color={EDITORIAL.paper} size={18} /><Text style={journeyStyles.navLabel}>{t("back")}</Text></PressableScale>
      <PressableScale style={journeyStyles.navButton} onPress={() => router.navigate('/(tabs)/explore')}><Compass color={EDITORIAL.paper} size={18} /><Text style={journeyStyles.navLabel}>{t("explore")}</Text></PressableScale>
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
  masthead:editorialStyles.masthead,
  title:editorialStyles.mastheadTitle,intro:{...editorialStyles.mastheadCopy,maxWidth:760},
  heading:{color:COLORS.text,fontSize:21,fontFamily:FONT_FAMILY.sansBold},muted:{color:COLORS.subtitle,fontSize:15,lineHeight:24},
  panel:{padding:18,borderRadius:16,backgroundColor:COLORS.surface,borderColor:EDITORIAL.border,borderWidth:1,gap:12},
  actionText:{color:EDITORIAL.ink,fontFamily:FONT_FAMILY.sansBold,fontSize:14},
  input:{color:COLORS.text,fontSize:17,borderRadius:14,borderWidth:1,borderColor:COLORS.border,padding:16,backgroundColor:COLORS.surface,minHeight:52},
  row:{flexDirection:'row',flexWrap:'wrap',gap:12},tag:{color:'#81D9BC',fontSize:12,fontFamily:FONT_FAMILY.sansBold,letterSpacing:1},
});


export const guideStyles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: G.canvas },
  content: {
    flexGrow: 1, width: "100%", maxWidth: 760, alignSelf: "center", paddingTop: 8,
    paddingHorizontal: SPACING.md, paddingBottom: SPACING.xl, gap: SPACING.lg,
  },
  toolbar: { flexDirection: "row", minHeight: 56, alignItems: "center", gap: 12 },
  back: { alignItems: "center", justifyContent: "center", borderRadius: 24, backgroundColor: G.subtle },
  title: { ...typeStyles.headline, color: G.text, flexShrink: 1 },
  heading: { ...typeStyles.section, color: G.text, flexShrink: 1 },
  body: { ...typeStyles.body, color: G.text, flexShrink: 1 },
  secondary: { ...typeStyles.secondary, color: G.secondary },
  feedback: { flexDirection: "row", alignItems: "center", gap: 12, padding: 16, borderRadius: 14, backgroundColor: G.subtle },
  feedbackCopy: { flex: 1, gap: 12 },
  group: { gap: SPACING.related },
  row: { flexDirection: "row", flexWrap: "wrap", gap: SPACING.related },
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
