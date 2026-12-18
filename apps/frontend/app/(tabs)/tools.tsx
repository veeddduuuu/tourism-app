import { useRef as useScrollRef } from "react";
import { TourAnchor } from "../../components/tour/Guidance";
import { router, type Href } from "expo-router";
import {
  BookOpen, ChevronRight, CloudSun, Download, Languages, MapPin, Navigation, Wallet, type LucideIcon,
} from "lucide-react-native";
import { Platform, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import PressableScale from "../../components/common/PressableScale";
import Text from "../../components/common/ReadableText";
import { GUIDE as G } from "../../constants/colors";
import { tourTargets } from "../../constants/navigation";
import { typeStyles } from "../../constants/typography";
import { useAppAuth } from "../../providers/authContext";
import { useAppStore } from "../../stores/appStore";

function Tool({ title, detail, href, icon: Icon, id }: {
  title: string; detail: string; href: Href; icon: LucideIcon; id?: string;
}) {
  return (
    <PressableScale nativeID={id} style={s.row} accessibilityLabel={title} accessibilityHint={detail}
      onPress={() => router.push(href)}>
      <View style={s.icon}><Icon color={G.action} size={22} /></View>
      <View style={s.copy}>
        <Text style={s.label}>{title}</Text>
        <Text style={s.detail}>{detail}</Text>
      </View>
      <ChevronRight color={G.secondary} size={20} />
    </PressableScale>
  );
}

export default function ToolsScreen() {
  const tourScroll = useScrollRef<ScrollView>(null);
  const plan = useAppStore(state => state.activePlan);
  const { isSignedIn } = useAppAuth();
  return (
    <SafeAreaView style={s.screen} edges={["top", "left", "right"]}>
      <ScrollView ref={tourScroll} contentContainerStyle={s.page}>
        <Text accessibilityRole="header" style={s.title}>Travel tools</Text>
        <View style={s.group}>
          <TourAnchor id="translate" scroll={tourScroll}><Tool id={tourTargets.translate} title="Translate" detail="Type, speak or read offline Hindi phrases" icon={Languages}
            href="/(tabs)/translate" /></TourAnchor>
          <Tool title="Nearby stays & food" detail="Search by city or use your location" icon={MapPin} href="/listings" />
          <Tool title="Weather" detail="Check the seven-day forecast" icon={CloudSun} href="/weather" />
        </View>
        <Text accessibilityRole="header" style={s.heading}>On the road</Text>
        <View style={s.group}>
          <Tool title="Pocket phrasebook" detail="English to Hindi, with pronunciation" icon={BookOpen}
            href={{ pathname: "/(tabs)/translate", params: { section: "phrases" } }} />
          {Platform.OS === "web" && <Tool title="Offline regions" detail="Save text guides in this browser"
            icon={Download} href="/offline" />}
          <Tool title="Trip spending" detail="Set a budget and record expenses in a browser" icon={Wallet} href="/budget" />
          {!!plan?.itinerary.days.length && (!plan.saved_trip_id || isSignedIn) &&
            <Tool title="Nearby essentials" detail="Open nearby search in Trip tools" icon={Navigation}
              href={{ pathname: "/trip-companion", params: { trip: plan.trip_id, tools:"1" } }} />}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: G.canvas },
  page: { padding: 16, gap: 16, flexGrow: 1, width: "100%", maxWidth: 760, alignSelf: "center" },
  title: { ...typeStyles.headline, color: G.text, paddingVertical: 8 },
  heading: { ...typeStyles.section, color: G.text, marginTop: 8 },
  group: { backgroundColor: G.surface, borderRadius: 16, paddingHorizontal: 12 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 16, borderBottomWidth: 1, borderColor: G.line },
  icon: { width: 40, height: 40, borderRadius: 20, backgroundColor: G.subtle, alignItems: "center", justifyContent: "center" },
  copy: { flex: 1, gap: 4 },
  label: { ...typeStyles.action, color: G.text },
  detail: { ...typeStyles.secondary, color: G.secondary },
});
