import { TourAnchor } from "../../components/tour/Guidance";
import Text from "@/components/common/ReadableText";
import { desk } from "../../components/trip/PlanningDesk";
import { GUIDE as G } from "../../constants/colors";
import React, { useRef, useState } from "react";
import {
  Image,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";

import { UserRound, BookOpen, Stamp, Heart, SlidersHorizontal, Compass, ChevronRight } from "lucide-react-native";

import PressableScale from "../../components/common/PressableScale";
import { tourTargets } from "../../constants/navigation";
import { useAppLanguage } from "../../providers/AppLanguageProvider";
import { useAppAuth } from "../../providers/authContext";
import { isClerkConfigured } from "../../lib/clerk";

function displayName(first: string | null, last: string | null, email: string | null) {
  const name = [first, last].filter(Boolean).join(" ").trim();
  if (name) return name;
  if (email) return email.split("@")[0];
  return "Explorer";
}

export default function ProfileScreen() {
  const { t, direction } = useAppLanguage();
  const tourScroll = useRef<ScrollView>(null);
  const { isLoaded, isSignedIn, user, signOut } = useAppAuth();
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState('');
  const signOutBusy = useRef(false);
  const finishSignOut = async () => {
    if (signOutBusy.current) return;
    signOutBusy.current = true; setSigningOut(true); setSignOutError('');
    try { await signOut(); }
    catch { setSignOutError('Could not finish signing out. Check your connection and try again.'); }
    finally { signOutBusy.current = false; setSigningOut(false); }
  };

  const name = displayName(
    user?.firstName ?? null,
    user?.lastName ?? null,
    user?.email ?? null
  );

  return (
    <SafeAreaView style={[styles.container, { direction }]} edges={["top"]}>
      <ScrollView ref={tourScroll} contentContainerStyle={styles.scroll}>
        <Text style={desk.title} accessibilityRole="header">{t("profile")}</Text>
        <View style={styles.identity}>
          {user?.imageUrl ? <Image source={{uri:user.imageUrl}} style={styles.avatar} accessibilityLabel={t("screenProfilePhoto")}/> :
            <View style={styles.avatar}><UserRound color={G.action} size={25}/></View>}
          <View style={{flex:1}}>
            <Text style={desk.label}>{isSignedIn ? name : t("screenGuestExplorer")}</Text>
            <Text style={desk.note}>{isSignedIn ? user?.email ?? t("screenSignedIn") : t("screenYourCollectionStaysOnThisDevice")}</Text>
          </View>
        </View>
        <Text style={styles.sectionTitle} accessibilityRole="header">{t("screenYourLibrary")}</Text>
        <View style={styles.card}>
          {([
            ["Cultural Passport", "Visit stamps and badges", Stamp, "/passport"],
            ["Safarnama", "Travel journal and photos", BookOpen, "/feature/safarnama"],
            ["Saved places", "Places to visit", Heart, "/wishlist"],
            ["Suvidha", "Text, motion and travel pace", SlidersHorizontal, "/feature/suvidha"],
            ["Feature guide", "Browse travel tools", Compass, "/showcase"],
          ] as const).map(([label,detail,Icon,href])=>{
            const passport=href==="/passport";
            const row=<PressableScale key={href} style={styles.library} accessibilityLabel={label}
              accessibilityHint={detail} nativeID={passport?tourTargets.passport:undefined} onPress={()=>router.push(href)}>
              <Icon color={G.action} size={22}/>
              <View style={{flex:1}}><Text style={desk.label}>{label}</Text><Text style={desk.note}>{detail}</Text></View>
              <ChevronRight color={G.secondary} size={18}/>
            </PressableScale>;
            return passport?<TourAnchor key={href} id="passport" scroll={tourScroll}>{row}</TourAnchor>:row;
          })}
        </View>
        <Text style={styles.sectionTitle} accessibilityRole="header">{t("screenAccount")}</Text>
        <View style={styles.card}>
          {!isLoaded || signingOut ? <Text accessibilityLiveRegion="polite" style={styles.item}>{signingOut ? t("screenFinishingSignOut") : t("screenRestoringYourAccount")}</Text> : isSignedIn ? (
            <>
              <PressableScale
                onPress={() => router.navigate("/(tabs)/my-trips" as never)}
                style={styles.itemPress}
                accessibilityRole="button"
                accessibilityLabel={t("screenMyTrips")}
              >
                <Text style={styles.item}>{t("screenMyTrips")}</Text>
              </PressableScale>
              <PressableScale
                onPress={() => router.push("/reminders" as any)}
                style={styles.itemPress}
                accessibilityRole="button"
                accessibilityLabel={t("screenFestivalReminders")}
              >
                <Text style={styles.item}>{t("screenFestivalReminders")}</Text>
              </PressableScale>
              <PressableScale
                onPress={() => router.push("/guide-selector" as any)}
                style={styles.itemPress}
              >
                <Text style={styles.item}>{t("screenMeetAarohi")}</Text>
              </PressableScale>
              <PressableScale
                onPress={() => void finishSignOut()}
                style={styles.itemPress}
              >
                <Text style={[styles.item, styles.last, styles.signOut]}>
                  {t("screenSignOut")}</Text>
              </PressableScale>
            </>
          ) : (
            <>
              <PressableScale
                onPress={() => router.push("/guide-selector" as any)}
                style={styles.itemPress}
              >
                <Text style={styles.item}>{t("screenMeetAarohi")}</Text>
              </PressableScale>
              {isClerkConfigured && <>
                <PressableScale onPress={() => router.push("/(auth)/login")} style={styles.itemPress}>
                  <Text style={styles.item}>{t("signIn")}</Text>
                </PressableScale>
                <PressableScale onPress={() => router.push("/(auth)/register")} style={styles.itemPress}>
                  <Text style={[styles.item, styles.last]}>{t("screenCreateAccount")}</Text>
                </PressableScale>
              </>}
            </>
          )}
        </View>

        {signOutError ? <Text accessibilityRole="alert" style={[styles.meta,{color:G.danger}]}>{signOutError}</Text> : null}
        <Text style={styles.sectionTitle} accessibilityRole="header">{t("screenHelpAbout")}</Text>
        <View style={styles.card}>
          <PressableScale onPress={() => router.push("/(tabs)/translate")} style={styles.itemPress}><Text style={styles.item}>{t("translate")}</Text></PressableScale>
          <PressableScale onPress={() => router.push("/app-language")} style={styles.itemPress}><Text style={styles.item}>{t("appLanguage")}</Text></PressableScale>
          <PressableScale style={styles.itemPress} onPress={() => router.push("/welcome?replay=1")}><Text style={styles.item}>{t("screenReplayIntroduction")}</Text></PressableScale>
          <PressableScale onPress={() => router.push("/privacy")} style={styles.itemPress}><Text style={styles.item}>{t("privacyTitle")}</Text></PressableScale>
          <PressableScale onPress={() => router.push("/credits")} style={styles.itemPress}><Text style={styles.item}>{t("screenPhotoCredits")}</Text></PressableScale>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex:1, backgroundColor:G.canvas },
  scroll: { ...desk.frame, paddingTop:16, paddingBottom:96, gap:12 },
  identity: { ...desk.row, gap:12 },
  avatar: { width:48,height:48,borderRadius:24,backgroundColor:G.subtle,alignItems:"center",justifyContent:"center" },
  card: {...desk.surface,paddingVertical:0,gap:0},
  library: {...desk.row,gap:12,paddingVertical:12,borderBottomWidth:StyleSheet.hairlineWidth,borderColor:G.line},
  itemPress:{minHeight:52,justifyContent:"center"},
  item:{...desk.text,paddingVertical:14,borderBottomWidth:StyleSheet.hairlineWidth,borderColor:G.line},
  sectionTitle:{...desk.label,fontSize:19,lineHeight:26,marginTop:8},
  last:{borderBottomWidth:0},
  signOut:{color:G.danger},
  meta:desk.note,
});
