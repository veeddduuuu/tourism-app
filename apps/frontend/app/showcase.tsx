import { useAppLanguage } from "../providers/AppLanguageProvider";
import { GetStartedCard } from "../components/tour/Guidance";
import { useState } from "react";
import { Platform, StyleSheet, View } from "react-native";
import { router } from "expo-router";
import { ChevronRight } from "lucide-react-native";
import { TextInput } from "../components/common/EditorialControls";
import JourneyScreen, { Action, guideStyles as s } from "../components/common/JourneyScreen";
import PressableScale from "../components/common/PressableScale";
import Text from "../components/common/ReadableText";
import { GUIDE as G } from "../constants/colors";
import { visibleShowcase } from "../constants/showcase";

const directory = visibleShowcase(Platform.OS === "web");

export default function ShowcaseScreen() {
  const { t } = useAppLanguage();
  const [query, setQuery] = useState("");
  const [help, setHelp] = useState<string | null>(null);
  const results = directory.filter((item) =>
    `${item.title} ${item.id} ${item.keywords}`.toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <JourneyScreen light title={t("screenFeatureGuide")}>
      <GetStartedCard guide />
      <View style={s.group}>
        <Text style={s.body}>{t("screenFindAFeature")}</Text>
        <TextInput
          accessibilityLabel={t("screenFindAFeature")}
          placeholder={t("screenTryPackingOrPotliAi")}
          value={query}
          onChangeText={(value) => {
            setHelp(null);
            setQuery(value);
          }}
          style={styles.field}
        />
        {!!query && (
          <Action
            title={t("screenClearSearch")}
            onPress={() => {
              setHelp(null);
              setQuery("");
            }}
          />
        )}
        {!results.length && (
          <Text accessibilityLiveRegion="polite" style={s.body}>
            {t("screenNoFeaturesFoundTryAnotherWord")}</Text>
        )}
      </View>
      <View>
        {results.map((item) => (
          <View key={item.title}>
            {item.preview && (
              <Text accessibilityRole="header" style={s.body}>
                {t("screenIllustratedPreview")}</Text>
            )}
            <View style={styles.row}>
              <PressableScale
                accessibilityLabel={item.title}
                style={styles.open}
                onPress={() => {
                  setHelp(null);
                  router.push(item.route);
                }}
              >
                <Text style={[s.body, { flexShrink: 1 }]}>{item.title}</Text>
                <ChevronRight size={20} color={G.action} />
              </PressableScale>
              {item.tip && (
                <PressableScale
                  accessibilityLabel={`Help with ${item.title}`}
                  accessibilityState={{ expanded: help === item.title }}
                  onPress={() => setHelp(help === item.title ? null : item.title)}
                >
                  <Text style={{ color: G.action }}>{help === item.title ? t("screenClose") : t("screenHelp")}</Text>
                </PressableScale>
              )}
            </View>
            {help === item.title && (
              <Text accessibilityLiveRegion="polite" style={s.body}>
                {item.tip}
              </Text>
            )}
          </View>
        ))}
      </View>
      <View style={s.group}>
        <Text style={s.secondary}>
          {t("screenPhotoCreditsAppearAlongsideMediaAndIn")}</Text>
        <Action title={t("screenOpenYouAbout")} onPress={() => router.navigate("/(tabs)/profile")} />
      </View>
    </JourneyScreen>
  );
}

const styles = StyleSheet.create({
  field: {
    fontSize: 16,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: G.edge,
    backgroundColor: G.surface,
    color: G.text,
  },
  open: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderColor: G.line,
  },
});
