import { useAppLanguage } from "../../providers/AppLanguageProvider";
import { router } from "expo-router";
import { Search } from "lucide-react-native";
import PressableScale from "../common/PressableScale";
import Text from "../common/ReadableText";
import { GUIDE as G } from "../../constants/colors";
import { tourTargets } from "../../constants/navigation";
import { typeStyles } from "../../constants/typography";

export default function GlassSearch() {
  const { t } = useAppLanguage();
  return (
    <PressableScale nativeID={tourTargets.search} accessibilityLabel={t("screenSearchIndia")}
      onPress={() => router.push("/search")}
      style={{ flexDirection: "row", alignItems: "center", minHeight: 52, padding: 12, gap: 12,
        borderRadius: 14, backgroundColor: G.surface, borderWidth: 1, borderColor: G.edge }}>
      <Search color={G.action} size={22} />
      <Text style={{ ...typeStyles.body, color: G.secondary, flex: 1 }}>{t("screenSearchIndia")}</Text>
    </PressableScale>
  );
}
