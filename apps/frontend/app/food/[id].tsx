import React from "react";
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";

import PressableScale from "../../components/common/PressableScale";
import COLORS from "../../constants/colors";
import { FONT_FAMILY, FONT_SIZE } from "../../constants/typography";
import { getFood } from "../../services/endpoints";
import { useApiQuery } from "../../hooks/useApiQuery";

const FALLBACK =
  "https://images.unsplash.com/photo-1567188040759-fb8a883dc6d8?w=800";

function asList(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(String);
  if (typeof value === "string") return [value];
  return [];
}

export default function FoodDetails() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const foodId = Array.isArray(id) ? id[0] : id;

  const { data: food, loading, error, refetch } = useApiQuery(
    (signal) => getFood(foodId, signal),
    [foodId]
  );

  if (loading || !foodId) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={COLORS.primary} />
      </View>
    );
  }

  if (error || !food) {
    return (
      <View style={styles.center}>
        <Text style={styles.error}>Couldn’t load this dish.</Text>
        <PressableScale style={styles.cta} onPress={refetch}>
          <Text style={styles.ctaText}>Retry</Text>
        </PressableScale>
      </View>
    );
  }

  const ingredients = asList(food.recipe?.ingredients);
  const steps = asList(food.recipe?.steps);

  return (
    <SafeAreaView style={styles.fill} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.body}>
        <PressableScale onPress={() => router.back()}>
          <Text style={styles.back}>← Back</Text>
        </PressableScale>
        <Image
          source={{ uri: food.imageUrl || FALLBACK }}
          style={styles.image}
        />
        <Text style={styles.kicker}>
          {[food.category, food.stateName].filter(Boolean).join(" · ") || "Dish"}
        </Text>
        <Text style={styles.title}>{food.name}</Text>
        {food.description ? (
          <Text style={styles.copy}>{food.description}</Text>
        ) : null}

        {ingredients.length ? (
          <>
            <Text style={styles.section}>Ingredients</Text>
            {ingredients.map((line, i) => (
              <Text key={i} style={styles.copy}>
                •  {line}
              </Text>
            ))}
          </>
        ) : null}

        {steps.length ? (
          <>
            <Text style={styles.section}>Steps</Text>
            {steps.map((line, i) => (
              <Text key={i} style={styles.copy}>
                {i + 1}. {line}
              </Text>
            ))}
          </>
        ) : null}

        <PressableScale
          style={styles.cta}
          onPress={() =>
            router.push({
              pathname: "/place-hub",
              params: {
                city: food.stateName ?? "",
                destination: food.stateName ?? "",
              },
            })
          }
        >
          <Text style={styles.ctaText}>Explore this region →</Text>
        </PressableScale>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: COLORS.background },
  center: {
    flex: 1,
    backgroundColor: COLORS.background,
    alignItems: "center",
    justifyContent: "center",
  },
  error: { color: COLORS.white, fontFamily: FONT_FAMILY.sansBold },
  body: { padding: 20, paddingBottom: 48 },
  back: { color: COLORS.white, fontWeight: "700", marginBottom: 12 },
  image: {
    width: "100%",
    height: 220,
    borderRadius: 20,
    backgroundColor: COLORS.card,
  },
  kicker: {
    color: COLORS.primary,
    marginTop: 16,
    fontFamily: FONT_FAMILY.sansSemiBold,
  },
  title: {
    color: COLORS.white,
    fontFamily: FONT_FAMILY.displayBold,
    fontSize: FONT_SIZE.hero,
    marginTop: 4,
  },
  section: {
    color: COLORS.accent,
    fontFamily: FONT_FAMILY.sansExtraBold,
    marginTop: 22,
    marginBottom: 8,
    letterSpacing: 0.6,
  },
  copy: {
    color: COLORS.text,
    marginTop: 8,
    fontSize: FONT_SIZE.body,
    lineHeight: 23,
  },
  cta: {
    marginTop: 28,
    backgroundColor: COLORS.primary,
    paddingVertical: 14,
    borderRadius: 28,
    alignItems: "center",
  },
  ctaText: { color: COLORS.white, fontWeight: "800" },
});
