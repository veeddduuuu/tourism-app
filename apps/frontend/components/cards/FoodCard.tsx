import { router } from "expo-router";
import type { ImageSourcePropType } from "react-native";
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

export default function FoodCard({ item }: { item: Food }) {
  const facts = dishFacts(item);
  return <PressableScale style={styles.card} accessibilityLabel={[item.name, facts].filter(Boolean).join(", ")}
    accessibilityHint="Opens dish details" onPress={() => router.push(`/food/${item.id}`)}>
    <CulturePhoto source={dishPhoto(item)} label={item.name} />
    <Text style={s.heading}>{item.name}</Text>
    {!!facts && <Text style={s.secondary}>{facts}</Text>}
    {!!item.description && <Text style={s.body}>{item.description}</Text>}
    <Text style={styles.label}>View dish →</Text>
  </PressableScale>;
}
