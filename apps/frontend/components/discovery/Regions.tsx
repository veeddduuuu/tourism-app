import { useAppLanguage } from "../../providers/AppLanguageProvider";
import { useEffect, useState } from "react";
import { Image, StyleSheet, View } from "react-native";
import { useIsFocused } from "@react-navigation/native";
import { router } from "expo-router";
import { ChevronRight, X } from "lucide-react-native";
import { GUIDE as G } from "../../constants/colors";
import { CURATED_MEDIA } from "../../constants/curatedMedia";
import { typeStyles } from "../../constants/typography";
import type { CatalogState } from "../../services/endpoints/catalog";
import { useAppStore } from "../../stores/appStore";
import { TextInput } from "../common/EditorialControls";
import { Action, guideStyles as s } from "../common/JourneyScreen";
import PressableScale from "../common/PressableScale";
import Text from "../common/ReadableText";

export function openRegion(name: string) {
  router.push({ pathname: "/state", params: { name } });
}

export function PlanHere({ name }: { name: string }) {
  const { t } = useAppLanguage();
  const setDestination = useAppStore(state => state.setDestinationState);
  return <Action title={t("mapPlanHere")} onPress={() => {
    setDestination(name);
    router.push("/trip-preferences");
  }} />;
}

export function DiscoveryLabel({ label, hint, activity }: { label: string; hint: string; activity: string }) {
  const { t } = useAppLanguage();
  const [open, setOpen] = useState(false);
  const focused = useIsFocused();
  useEffect(() => { setOpen(false); }, [activity, focused]);
  return <>
    <View style={styles.line}>
      <Text style={s.body}>{label}</Text>
      <PressableScale accessibilityLabel={`${t("mapHelp")} · ${label}`} accessibilityState={{ expanded: open }}
        style={{ justifyContent: "center" }} onPress={() => setOpen(!open)}>
        <Text style={styles.link}>{open ? t("mapClose") : t("mapHelp")}</Text>
      </PressableScale>
    </View>
    {open && <Text accessibilityLiveRegion="polite" style={s.secondary}>{hint}</Text>}
  </>;
}

export function RegionFilter({ value, change, label, submit, hint, selection }: {
  value: string; change: (value: string) => void; label: string; submit?: () => void; hint: string; selection?: string | null;
}) {
  const { t } = useAppLanguage();
  return <View style={{ gap: 4 }}>
    <DiscoveryLabel label={label} activity={value + (selection ?? "")} hint={hint} />
    <View style={{ justifyContent: "center" }}>
      <TextInput accessibilityLabel={label} value={value} onChangeText={change} onSubmitEditing={submit} returnKeyType={submit ? "search" : "done"}
        style={{ fontSize: 16, minHeight: 52, paddingVertical: 12, paddingRight: 52 }} />
      {!!value && <PressableScale accessibilityLabel={t("mapClearFilter")} style={styles.clear} onPress={() => change("")}>
        <X color={G.action} size={20} />
      </PressableScale>}
    </View>
  </View>;
}

export function RegionCard({ region, compact = false }: { region: CatalogState; compact?: boolean }) {
  const media = CURATED_MEDIA.find(item => item.state === region.name);
  const [failed, setFailed] = useState(false);
  const photo = media?.image ?? (region.imageUrl ? { uri: region.imageUrl } : null);
  return <PressableScale accessibilityLabel={`Discover ${region.name}`} onPress={() => openRegion(region.name)}
    style={styles.card}>
    {!compact && !!photo && !failed && <>
      <Image source={photo} accessibilityLabel={media?.place ?? region.name}
        style={styles.photo} onError={() => setFailed(true)} />
      {media && <Text style={s.secondary}>{media.place} · {media.author} · {media.license}</Text>}
    </>}
    <View style={styles.line}>
      <Text style={s.heading}>{region.name}</Text>
      <ChevronRight color={G.action} size={20} />
    </View>
    <Text style={s.secondary}>{[region.region, region.capital, region.placeCount === 1 ? "1 place" : region.placeCount + " places"].filter(Boolean).join(" · ")}</Text>
    {!!region.description && <Text style={s.body}>{region.description}</Text>}
  </PressableScale>;
}

export const styles = StyleSheet.create({
  card: { flexGrow: 1, flexBasis: 280, minWidth: 0, maxWidth: "100%", backgroundColor: G.surface, borderRadius: 16, padding: 16, gap: 8 },
  line: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, minHeight: 48 },
  link: { ...typeStyles.action, color: G.action, flexShrink: 1 },
  photo: { width: "100%", aspectRatio: 4 / 3, borderRadius: 16 },
  clear: { position: "absolute", right: 2, justifyContent: "center", alignItems: "center" },
});
