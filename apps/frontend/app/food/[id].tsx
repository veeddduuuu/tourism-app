import { useCallback, useEffect, useState } from "react";
import { AccessibilityInfo, Linking, Platform, StyleSheet, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useEvent } from "expo";
import { useVideoPlayer, VideoView } from "expo-video";
import * as WebBrowser from "expo-web-browser";
import { CirclePlay } from "lucide-react-native";
import JourneyScreen, { Action, QueryFeedback, guideStyles as s } from "../../components/common/JourneyScreen";
import Text from "../../components/common/ReadableText";
import PressableScale from "../../components/common/PressableScale";
import { Choice, CulturePhoto, styles as culture } from "../../components/discovery/CultureControls";
import { dishFacts, dishPhoto } from "../../components/cards/FoodCard";
import { GUIDE as G } from "../../constants/colors";
import { getFood } from "../../services/endpoints";
import { useApiQuery } from "../../hooks/useApiQuery";
import {
  RECIPE_MULTIPLIERS,
  parseQuantity,
  scaleQuantity,
  type RecipeMultiplier,
} from "../../utils/recipeScale";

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
    <Text style={s.body}>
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
      <Text style={s.heading} accessibilityRole="header">
        Video
      </Text>
      {playable ? (
        <InlineVideo url={url} onError={onError} />
      ) : (
        <>
          {failed ? (
            <Text style={s.secondary}>This video can’t play in the app.</Text>
          ) : null}
          <PressableScale
            style={styles.watch}
            onPress={() => openExternally(url)}
            accessibilityRole="link"
            accessibilityLabel={youtube ? "Watch video on YouTube" : "Watch video"}
            accessibilityHint="Opens in your browser"
          >
            <CirclePlay color={G.inverse} size={20} />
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

  const [expanded, setExpanded] = useState(true);
  const [multiplier, setMultiplier] = useState<RecipeMultiplier>(1);
  const [guided, setGuided] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);

  const { data: food, loading, error, refetch } = useApiQuery(
    (signal) => getFood(foodId, signal),
    [foodId]
  );

  // A different dish starts from the recipe as written.
  useEffect(() => {
    setExpanded(true);
    setMultiplier(1);
    setGuided(false);
    setStepIndex(0);
  }, [foodId]);

  if (loading || error || !food) return <JourneyScreen light title="Dish details" parent="/food">
    <QueryFeedback loading={loading} error={error} retry={refetch} empty="This dish is unavailable." />
    <Action title="Browse dishes" onPress={() => router.replace("/food")} />
  </JourneyScreen>;

  const ingredients = toIngredients(food.recipe?.ingredients);
  const steps = toSteps(food.recipe?.steps);
  const nutrition = toNutrition(food.recipe?.nutritionalInfo);
  const videoUrl = videoLink(food.recipe?.videoUrl);
  const canScale = ingredients.some(
    (item) => item.quantity !== "" && parseQuantity(item.quantity) !== null
  );
  const current = Math.min(stepIndex, Math.max(steps.length - 1, 0));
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

  const facts = dishFacts(food);
  const source = food.recipe?.source;
  return <JourneyScreen light title={food.name} parent="/food">
    <View style={s.group}>
      <CulturePhoto key={food.id} label={food.name} source={dishPhoto(food)} />
      {!!facts && <Text style={s.secondary}>{facts}</Text>}
      {!!food.description && <Text style={s.body}>{food.description}</Text>}
    </View>
    {!ingredients.length && !steps.length && <View style={culture.card}>
      <Text style={s.body}>No recipe details for this dish yet.</Text>
      <Action title="Browse dishes" onPress={() => router.canGoBack() ? router.back() : router.replace("/food")} />
    </View>}
    {!!ingredients.length && <View style={culture.card}>
      <PressableScale style={styles.line} accessibilityLabel="Ingredients" accessibilityState={{ expanded }}
        onPress={() => setExpanded(!expanded)}>
        <Text style={s.heading}>Ingredients</Text>
        <Text style={culture.label}>{expanded ? "Hide" : "Show"}</Text>
      </PressableScale>
      {expanded && <>
        {canScale && <>
          <Text style={s.secondary}>Adjust quantities</Text>
          <View style={s.row}>
            {RECIPE_MULTIPLIERS.map(m => <Choice key={m} label={MULTIPLIER_LABELS[m].a11y}
              selected={m === multiplier} onPress={() => setMultiplier(m)}>{MULTIPLIER_LABELS[m].label}</Choice>)}
          </View>
          {multiplier !== 1 && <Text style={s.secondary} accessibilityLiveRegion="polite">
            Amounts multiplied by {MULTIPLIER_LABELS[multiplier].label.slice(1)}.
          </Text>}
        </>}
        {ingredients.map((item, i) => <IngredientRow key={i} item={item} multiplier={multiplier} />)}
      </>}
    </View>}
    {!!steps.length && <View style={s.group}>
      <Text style={s.heading} accessibilityRole="header">Cooking steps</Text>
      {steps.length > 1 && <View style={s.row}>
        <Choice label="All steps" selected={!guided} onPress={() => setGuided(false)}>All steps</Choice>
        <Choice label="Step by step" selected={guided} onPress={() => setGuided(true)}>Step by step</Choice>
      </View>}
      {guided ? <View style={culture.card}>
        <Text style={s.heading} accessibilityLiveRegion="polite">Step {current + 1} of {steps.length}</Text>
        <Text style={s.body} accessibilityLiveRegion="polite">{steps[current]}</Text>
        <View style={s.row}>
          <Action title="Previous step" disabled={current === 0} onPress={() => goToStep(current - 1)} />
          <Action title="Next step" disabled={current === steps.length - 1} onPress={() => goToStep(current + 1)} />
        </View>
      </View> : steps.map((instruction, i) => <View style={styles.step} key={i}>
        <Text style={styles.qty}>{i + 1}.</Text>
        <Text style={s.body}>{instruction}</Text>
      </View>)}
    </View>}
    {!!nutrition.length && <View style={culture.card}>
      <Text style={s.heading} accessibilityRole="header">Nutrition</Text>
      {nutrition.map((row, i) => <Text key={i} style={s.body}>{[row.label, row.value].filter(Boolean).join(" · ")}</Text>)}
    </View>}
    {!!videoUrl && <RecipeVideo key={videoUrl} url={videoUrl} />}
    {source?.startsWith("https://") && <PressableScale accessibilityRole="link" onPress={() => openExternally(source)}>
      <Text style={culture.label}>Recipe inspiration and method reference ↗</Text>
      <Text style={s.secondary}>Adapted for Aaroh. Read the original author’s full method.</Text>
    </PressableScale>}
    {!!food.stateName && <Action title={`Explore ${food.stateName}`} onPress={() => router.push({
      pathname: "/place-hub", params: { city: food.stateName ?? "", destination: food.stateName ?? "" },
    })} />}
  </JourneyScreen>;
}

const styles = StyleSheet.create({
  line: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  step: { flexDirection: "row", gap: 12, paddingVertical: 12, borderTopColor: G.line, borderTopWidth: 1 },
  qty: { ...culture.label, color: G.action },
  unscaled: { color: G.secondary },
  video: { width: "100%", aspectRatio: 16 / 9, borderRadius: 16 },
  watch: { flexDirection: "row", gap: 8, backgroundColor: G.action, borderRadius: 14, padding: 16, alignItems: "center" },
  watchText: { ...culture.label, color: G.inverse },
});
