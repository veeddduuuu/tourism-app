import { editorialStyles } from "../../constants/editorialStyles";
import React, { useCallback, useEffect, useState } from "react";
import { AccessibilityInfo, ActivityIndicator, Image, Linking, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { Pressable } from "../../components/common/EditorialControls";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { useEvent } from "expo";
import { useVideoPlayer, VideoView } from "expo-video";
import * as WebBrowser from "expo-web-browser";
import {
  ChevronLeft,
  ChevronRight,
  CirclePlay,
  Clock3,
} from "lucide-react-native";

import PressableScale from "../../components/common/PressableScale";
import COLORS from "../../constants/colors";
import { TOUCH_TARGET } from "../../constants/spacing";
import { FONT_FAMILY, FONT_SIZE } from "../../constants/typography";
import { getFood } from "../../services/endpoints";
import { useApiQuery } from "../../hooks/useApiQuery";
import {
  RECIPE_MULTIPLIERS,
  parseQuantity,
  scaleQuantity,
  type RecipeMultiplier,
} from "../../utils/recipeScale";

const FALLBACK =
  "https://images.unsplash.com/photo-1567188040759-fb8a883dc6d8?w=800";

// Recipes carry no servings count, so scaling is a plain multiplier.
const MULTIPLIER_LABELS: Record<RecipeMultiplier, { label: string; a11y: string }> = {
  0.5: { label: "×½", a11y: "Half quantities" },
  1: { label: "×1", a11y: "Quantities as written" },
  2: { label: "×2", a11y: "Double quantities" },
  3: { label: "×3", a11y: "Triple quantities" },
};

// expo-video plays media files and HLS streams, not YouTube pages.
const DIRECT_MEDIA_RE = /\.(mp4|m3u8)(?:[?#]|$)/i;
const YOUTUBE_RE = /^https?:\/\/(?:www\.|m\.)?(?:youtube\.com|youtu\.be)\//i;

interface IngredientLine {
  name: string;
  /** Quantity incl. unit ("500 g", "1/2 cup"); "" when the recipe gives none. */
  quantity: string;
}

interface NutritionRow {
  label: string;
  value: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asText(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return "";
}

/** recipes.ingredients (jsonb): [{ name, qty?, unit? }] from ingest, or plain strings. */
function toIngredients(value: unknown): IngredientLine[] {
  const entries: unknown[] = Array.isArray(value)
    ? value
    : typeof value === "string"
      ? [value]
      : [];
  const out: IngredientLine[] = [];

  for (const entry of entries) {
    if (typeof entry === "string") {
      const line = entry.trim();
      if (!line) continue;
      // A plain line such as "2 cups rice" scales as a whole.
      out.push(
        parseQuantity(line)
          ? { name: "", quantity: line }
          : { name: line, quantity: "" }
      );
      continue;
    }
    if (!isRecord(entry)) continue;
    const name = asText(entry.name);
    if (!name) continue;
    const quantity = [asText(entry.qty), asText(entry.unit)]
      .filter(Boolean)
      .join(" ");
    out.push({ name, quantity });
  }
  return out;
}

/** recipes.steps (jsonb): [{ step_no, instruction }] from ingest, or plain strings. */
function toSteps(value: unknown): string[] {
  if (typeof value === "string") {
    return value
      .split(/\r?\n+/)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  if (!Array.isArray(value)) return [];

  return value
    .map((entry: unknown, i) => {
      if (isRecord(entry)) {
        const order = typeof entry.step_no === "number" ? entry.step_no : i + 1;
        return { order, body: asText(entry.instruction) || asText(entry.text) };
      }
      return { order: i + 1, body: asText(entry) };
    })
    .filter((s) => s.body)
    .sort((a, b) => a.order - b.order)
    .map((s) => s.body);
}

function humanize(key: string): string {
  const words = key
    .replace(/[_-]+/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function nutrientValue(value: unknown): string {
  if (isRecord(value)) {
    const amount = asText(value.value) || asText(value.amount);
    return amount ? [amount, asText(value.unit)].filter(Boolean).join(" ") : "";
  }
  return asText(value);
}

/**
 * recipes.nutritionalInfo has no fixed shape (ingest doesn't fill it yet).
 * Accept a string, a { calories: 320 } map or [{ name, value, unit }];
 * anything else counts as "not available".
 */
function toNutrition(value: unknown): NutritionRow[] {
  if (typeof value === "string") {
    return value.trim() ? [{ label: "", value: value.trim() }] : [];
  }
  if (Array.isArray(value)) {
    return value.flatMap((entry: unknown): NutritionRow[] => {
      if (!isRecord(entry)) return [];
      const label =
        asText(entry.name) || asText(entry.label) || asText(entry.nutrient);
      const shown = nutrientValue(entry);
      return label && shown ? [{ label: humanize(label), value: shown }] : [];
    });
  }
  if (isRecord(value)) {
    return Object.entries(value).flatMap(([key, v]): NutritionRow[] => {
      const shown = nutrientValue(v);
      return shown ? [{ label: humanize(key), value: shown }] : [];
    });
  }
  return [];
}

function videoLink(value: string | null | undefined): string | null {
  const url = value?.trim();
  return url && /^https?:\/\//i.test(url) ? url : null;
}

async function openExternally(url: string) {
  try {
    await WebBrowser.openBrowserAsync(url);
  } catch {
    Linking.openURL(url).catch(() => {});
  }
}

// Deep links have no history to pop; land on the food list instead.
function goBack() {
  if (router.canGoBack()) router.back();
  else router.navigate("/food");
}

function BackButton() {
  return (
    <PressableScale
      style={styles.back}
      onPress={goBack}
      accessibilityRole="button"
      accessibilityLabel="Back"
    >
      <ChevronLeft color={COLORS.white} size={22} />
      <Text style={styles.backText}>Back</Text>
    </PressableScale>
  );
}

function IngredientRow({
  item,
  multiplier,
}: {
  item: IngredientLine;
  multiplier: RecipeMultiplier;
}) {
  const scaled = item.quantity ? scaleQuantity(item.quantity, multiplier) : null;

  // "500 g chicken" when the amount scales; "Salt, to taste" when it can't.
  return (
    <Text style={styles.copy}>
      {"•  "}
      {scaled?.scalable ? <Text style={styles.qty}>{scaled.text}</Text> : null}
      {scaled?.scalable && item.name ? " " : null}
      {item.name}
      {scaled && !scaled.scalable
        ? `${item.name ? ", " : ""}${scaled.text}`
        : null}
      {scaled && !scaled.scalable && multiplier !== 1 ? (
        <Text style={styles.unscaled}>{"  "}(not scaled)</Text>
      ) : null}
    </Text>
  );
}

function InlineVideo({ url, onError }: { url: string; onError: () => void }) {
  const player = useVideoPlayer(url);
  const { status } = useEvent(player, "statusChange", {
    status: player.status,
  });

  useEffect(() => {
    if (status === "error") onError();
  }, [status, onError]);

  return (
    <VideoView
      player={player}
      style={styles.video}
      contentFit="contain"
      nativeControls
      fullscreenOptions={{ enable: true }}
    />
  );
}

/**
 * Direct media files play inline; anything else (TheMealDB gives YouTube
 * links) — or a file that fails to load — opens in the browser instead.
 */
function RecipeVideo({ url }: { url: string }) {
  const [failed, setFailed] = useState(false);
  const onError = useCallback(() => setFailed(true), []);
  const playable = DIRECT_MEDIA_RE.test(url) && !failed;
  const youtube = YOUTUBE_RE.test(url);

  return (
    <>
      <Text style={styles.section} accessibilityRole="header">
        Video
      </Text>
      {playable ? (
        <InlineVideo url={url} onError={onError} />
      ) : (
        <>
          {failed ? (
            <Text style={styles.muted}>This video can’t play in the app.</Text>
          ) : null}
          <PressableScale
            style={styles.watch}
            onPress={() => openExternally(url)}
            accessibilityRole="link"
            accessibilityLabel={youtube ? "Watch video on YouTube" : "Watch video"}
            accessibilityHint="Opens in your browser"
          >
            <CirclePlay color={COLORS.white} size={20} />
            <Text style={styles.watchText}>
              {youtube ? "Watch on YouTube" : "Watch video"}
            </Text>
          </PressableScale>
        </>
      )}
    </>
  );
}

export default function FoodDetails() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const foodId = Array.isArray(id) ? id[0] : id;

  const [multiplier, setMultiplier] = useState<RecipeMultiplier>(1);
  const [guided, setGuided] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);

  const { data: food, loading, error, refetch } = useApiQuery(
    (signal) => getFood(foodId, signal),
    [foodId]
  );

  // A different dish starts from the recipe as written.
  useEffect(() => {
    setMultiplier(1);
    setGuided(false);
    setStepIndex(0);
  }, [foodId]);

  if (loading || !foodId) {
    return (
      <View style={styles.center}>
        <ActivityIndicator
          color={COLORS.primary}
          accessibilityLabel="Loading recipe"
        />
      </View>
    );
  }

  if (error || !food) {
    return (
      <SafeAreaView style={styles.fill} edges={["top"]}>
        <View style={styles.topBar}>
          <BackButton />
        </View>
        <View style={styles.center}>
          <Text style={styles.error}>Couldn’t load this dish.</Text>
          <PressableScale
            style={styles.cta}
            onPress={refetch}
            accessibilityRole="button"
            accessibilityLabel="Retry loading this dish"
          >
            <Text style={styles.ctaText}>Retry</Text>
          </PressableScale>
        </View>
      </SafeAreaView>
    );
  }

  const ingredients = toIngredients(food.recipe?.ingredients);
  const steps = toSteps(food.recipe?.steps);
  const nutrition = toNutrition(food.recipe?.nutritionalInfo);
  const videoUrl = videoLink(food.recipe?.videoUrl);
  const canScale = ingredients.some(
    (item) => item.quantity !== "" && parseQuantity(item.quantity) !== null
  );
  const current = Math.min(stepIndex, Math.max(steps.length - 1, 0));
  const meta = [
    food.prepTime ? `${food.prepTime} min` : null,
    food.difficulty,
  ]
    .filter(Boolean)
    .join(" · ");

  const goToStep = (next: number) => {
    const clamped = Math.max(0, Math.min(next, steps.length - 1));
    setStepIndex(clamped);
    // Android reads the live region below; VoiceOver needs an announcement.
    if (Platform.OS === "ios") {
      AccessibilityInfo.announceForAccessibility(
        `Step ${clamped + 1} of ${steps.length}. ${steps[clamped]}`
      );
    }
  };

  return (
    <SafeAreaView style={styles.fill} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.body}>
        <BackButton />
        <Image
          source={{ uri: food.imageUrl || FALLBACK }}
          style={styles.image}
          accessible
          accessibilityRole="image"
          accessibilityLabel={`Photo of ${food.name}`}
        />
        <Text style={styles.kicker}>
          {[food.category, food.stateName].filter(Boolean).join(" · ") || "Dish"}
        </Text>
        <Text style={styles.title} accessibilityRole="header">
          {food.name}
        </Text>
        {meta ? (
          <View style={styles.metaRow}>
            <Clock3 color={COLORS.primary} size={14} />
            <Text style={styles.meta}>{meta}</Text>
          </View>
        ) : null}
        {food.description ? (
          <Text style={styles.copy}>{food.description}</Text>
        ) : null}

        {!food.recipe ? (
          <Text style={[styles.muted, styles.gapTop]}>
            No recipe details for this dish yet.
          </Text>
        ) : null}

        {ingredients.length ? (
          <>
            <Text style={styles.section} accessibilityRole="header">
              Ingredients
            </Text>
            {canScale ? (
              <View style={styles.chips}>
                {RECIPE_MULTIPLIERS.map((m) => {
                  const active = m === multiplier;
                  return (
                    <Pressable
                      key={m}
                      style={[styles.chip, active && styles.chipActive]}
                      onPress={() => setMultiplier(m)}
                      accessibilityRole="button"
                      accessibilityLabel={MULTIPLIER_LABELS[m].a11y}
                      accessibilityState={{ selected: active }}
                    >
                      <Text
                        style={[styles.chipText, active && styles.chipTextActive]}
                      >
                        {MULTIPLIER_LABELS[m].label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}
            {canScale && multiplier !== 1 ? (
              <Text style={styles.muted} accessibilityLiveRegion="polite">
                Amounts multiplied by {MULTIPLIER_LABELS[multiplier].label.slice(1)}.
              </Text>
            ) : null}
            {ingredients.map((item, i) => (
              <IngredientRow key={i} item={item} multiplier={multiplier} />
            ))}
          </>
        ) : null}

        {steps.length ? (
          <>
            <Text style={styles.section} accessibilityRole="header">
              Steps
            </Text>
            {steps.length > 1 ? (
              <View style={styles.chips}>
                {[
                  { value: false, label: "All steps" },
                  { value: true, label: "Step by step" },
                ].map((mode) => {
                  const active = guided === mode.value;
                  return (
                    <Pressable
                      key={mode.label}
                      style={[styles.chip, active && styles.chipActive]}
                      onPress={() => setGuided(mode.value)}
                      accessibilityRole="button"
                      accessibilityLabel={mode.label}
                      accessibilityState={{ selected: active }}
                    >
                      <Text
                        style={[styles.chipText, active && styles.chipTextActive]}
                      >
                        {mode.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}

            {guided && steps.length > 1 ? (
              <>
                <View style={styles.stepCard} accessibilityLiveRegion="polite">
                  <Text style={styles.stepCounter}>
                    Step {current + 1} of {steps.length}
                  </Text>
                  <Text style={styles.stepText}>{steps[current]}</Text>
                </View>
                <View style={styles.stepNav}>
                  <PressableScale
                    style={[styles.navButton, current === 0 && styles.navDisabled]}
                    disabled={current === 0}
                    onPress={() => goToStep(current - 1)}
                    accessibilityRole="button"
                    accessibilityLabel="Previous step"
                    accessibilityState={{ disabled: current === 0 }}
                  >
                    <ChevronLeft color={COLORS.white} size={18} />
                    <Text style={styles.navText}>Previous</Text>
                  </PressableScale>
                  <PressableScale
                    style={[
                      styles.navButton,
                      styles.navNext,
                      current === steps.length - 1 && styles.navDisabled,
                    ]}
                    disabled={current === steps.length - 1}
                    onPress={() => goToStep(current + 1)}
                    accessibilityRole="button"
                    accessibilityLabel="Next step"
                    accessibilityState={{ disabled: current === steps.length - 1 }}
                  >
                    <Text style={styles.navText}>Next</Text>
                    <ChevronRight color={COLORS.white} size={18} />
                  </PressableScale>
                </View>
              </>
            ) : (
              steps.map((line, i) => (
                <Text key={i} style={styles.copy}>
                  {i + 1}. {line}
                </Text>
              ))
            )}
          </>
        ) : null}

        <Text style={styles.section} accessibilityRole="header">
          Nutrition
        </Text>
        {nutrition.length ? (
          nutrition.map((row, i) =>
            row.label ? (
              <View
                key={i}
                style={styles.nutritionRow}
                accessible
                accessibilityLabel={`${row.label}: ${row.value}`}
              >
                <Text style={styles.nutritionLabel}>{row.label}</Text>
                <Text style={styles.nutritionValue}>{row.value}</Text>
              </View>
            ) : (
              <Text key={i} style={styles.copy}>
                {row.value}
              </Text>
            )
          )
        ) : (
          <Text style={styles.muted}>Nutrition info not available</Text>
        )}

        {videoUrl ? <RecipeVideo key={videoUrl} url={videoUrl} /> : null}

        {food.recipe?.source?.startsWith('https://') ? (
          <Pressable accessibilityRole="link" onPress={() => Linking.openURL(food.recipe!.source!)} style={{paddingVertical:14}}>
            <Text style={{color:COLORS.primary,fontWeight:'700'}}>Recipe inspiration and method reference ↗</Text>
            <Text style={styles.muted}>Adapted and condensed for Aaroh. See the original author’s detailed method.</Text>
          </Pressable>
        ) : null}

        {food.stateName ? (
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
            accessibilityRole="button"
            accessibilityLabel={`Explore ${food.stateName}`}
          >
            <Text style={styles.ctaText}>Explore this region →</Text>
          </PressableScale>
        ) : null}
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
    padding: 20,
  },
  error: {
    color: COLORS.white,
    fontFamily: FONT_FAMILY.sansBold,
    textAlign: "center",
  },
  topBar: { paddingHorizontal: 20, paddingTop: 20 },
  body: { padding: 20, paddingBottom: 48 },
  back: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    minHeight: TOUCH_TARGET,
    minWidth: TOUCH_TARGET,
    paddingRight: 8,
    marginBottom: 8,
  },
  backText: {
    color: COLORS.white,
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: FONT_SIZE.body,
    marginLeft: 2,
  },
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
    textTransform: "capitalize",
  },
  title: {
    color: COLORS.white,
    fontSize: FONT_SIZE.hero,
    marginTop: 4,
    ...editorialStyles.title,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 8,
  },
  meta: {
    flexShrink: 1,
    color: COLORS.subtitle,
    fontFamily: FONT_FAMILY.sansMedium,
    fontSize: FONT_SIZE.caption,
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
  qty: {
    color: COLORS.white,
    fontFamily: FONT_FAMILY.sansBold,
  },
  unscaled: {
    color: COLORS.subtitle,
    fontSize: FONT_SIZE.caption,
    fontStyle: "italic",
  },
  muted: {
    color: COLORS.subtitle,
    marginTop: 4,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.caption,
    lineHeight: 19,
  },
  gapTop: { marginTop: 18 },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 6,
  },
  chip: {
    minHeight: TOUCH_TARGET,
    minWidth: TOUCH_TARGET,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: TOUCH_TARGET / 2,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.borderSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  chipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  chipText: {
    color: COLORS.subtitle,
    fontFamily: FONT_FAMILY.sansSemiBold,
    fontSize: FONT_SIZE.caption,
  },
  chipTextActive: {
    color: COLORS.white,
  },
  stepCard: {
    marginTop: 8,
    padding: 18,
    ...editorialStyles.cultureCard,
  },
  stepCounter: {
    color: COLORS.accent,
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: FONT_SIZE.caption,
    letterSpacing: 0.4,
  },
  stepText: {
    color: COLORS.text,
    marginTop: 10,
    fontSize: FONT_SIZE.subHeading,
    lineHeight: 27,
  },
  stepNav: {
    flexDirection: "row",
    gap: 12,
    marginTop: 12,
  },
  navButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    minHeight: TOUCH_TARGET,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 28,
    backgroundColor: COLORS.elevated,
  },
  navNext: {
    backgroundColor: COLORS.primary,
  },
  navDisabled: {
    opacity: 0.4,
  },
  navText: {
    color: COLORS.white,
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: FONT_SIZE.body,
  },
  nutritionRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 8,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
  },
  nutritionLabel: {
    flexShrink: 1,
    color: COLORS.text,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.body,
  },
  nutritionValue: {
    color: COLORS.white,
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: FONT_SIZE.body,
  },
  video: {
    width: "100%",
    aspectRatio: 16 / 9,
    borderRadius: 16,
    overflow: "hidden",
    backgroundColor: COLORS.black,
  },
  watch: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 8,
    marginTop: 8,
    minHeight: TOUCH_TARGET,
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 28,
    backgroundColor: COLORS.elevated,
    borderWidth: 1,
    borderColor: COLORS.borderSoft,
  },
  watchText: {
    color: COLORS.white,
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: FONT_SIZE.body,
  },
  cta: {
    marginTop: 28,
    minHeight: TOUCH_TARGET,
    justifyContent: "center",
    backgroundColor: COLORS.primary,
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 28,
    alignItems: "center",
  },
  ctaText: { color: COLORS.white, fontWeight: "800" },
});
