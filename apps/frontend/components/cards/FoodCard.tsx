import { router } from "expo-router";
import { Bookmark, BookmarkCheck } from "lucide-react-native";
import { StyleSheet, View, type ImageSourcePropType } from "react-native";
import { GUIDE as G } from "../../constants/colors";
import type { Food } from "../../services/contracts";
import { guideStyles as s } from "../common/JourneyScreen";
import PressableScale from "../common/PressableScale";
import Text from "../common/ReadableText";
import { CulturePhoto, styles } from "../discovery/CultureControls";

const photos: Record<string, ImageSourcePropType> = {
  "Misal Pav": require("../../assets/images/misal.jpg"),
  "Puran Poli": require("../../assets/images/puranpoli.jpg"),
  "Vada Pav": require("../../assets/images/vadapav.jpg"),
};

export function dishPhoto(food: Food) {
  return food.imageUrl ? { uri: food.imageUrl } : photos[food.name];
}

export function dishFacts(food: Food) {
  return [food.stateName, food.category, food.prepTime ? `${food.prepTime} min` : null, food.difficulty]
    .filter(Boolean).join(" · ");
}

interface Props {
  item: Food;
  saved?: boolean;
  cookbookBusy?: boolean;
  onToggleCookbook?: () => void;
}

export default function FoodCard({ item, saved = false, cookbookBusy = false, onToggleCookbook }: Props) {
  const facts = dishFacts(item);
  return <View style={styles.card}>
    <PressableScale
      accessibilityLabel={[item.name, facts].filter(Boolean).join(", ")}
      accessibilityHint="Opens dish details"
      onPress={() => router.push(`/food/${item.id}`)}
      style={{ gap: 12 }}
    >
      <CulturePhoto source={dishPhoto(item)} label={item.name} />
      <Text style={s.heading}>{item.name}</Text>
      {!!facts && <Text style={s.secondary}>{facts}</Text>}
      {!!item.description && <Text style={s.body}>{item.description}</Text>}
    </PressableScale>
    <View style={cardStyles.actions}>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={`View ${item.name}`}
        onPress={() => router.push(`/food/${item.id}`)}
        style={cardStyles.viewBtn}
      >
        <Text style={styles.label}>View dish →</Text>
      </PressableScale>
      {onToggleCookbook ? (
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={saved ? `Remove ${item.name} from cookbook` : `Save ${item.name} to cookbook`}
          accessibilityState={{ selected: saved }}
          disabled={cookbookBusy}
          onPress={onToggleCookbook}
          style={[cardStyles.saveBtn, saved && cardStyles.saveBtnOn]}
        >
          {saved ? <BookmarkCheck size={16} color={G.inverse} /> : <Bookmark size={16} color={G.action} />}
          <Text style={[cardStyles.saveText, saved && cardStyles.saveTextOn]}>
            {saved ? "In cookbook" : "Save"}
          </Text>
        </PressableScale>
      ) : null}
    </View>
  </View>;
}

const cardStyles = StyleSheet.create({
  actions: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 10 },
  viewBtn: { minHeight: 44, justifyContent: "center" },
  saveBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: G.edge,
    backgroundColor: G.canvas,
  },
  saveBtnOn: { backgroundColor: G.action, borderColor: G.action },
  saveText: { color: G.action, fontWeight: "700" },
  saveTextOn: { color: G.inverse },
});
