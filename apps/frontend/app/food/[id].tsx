import { useAppLanguage } from "../../providers/AppLanguageProvider";
import LocalizedTravelText from "../../components/language/LocalizedTravelText";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AccessibilityInfo, Linking, Platform, StyleSheet, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useEvent } from "expo";
import { useVideoPlayer, VideoView } from "expo-video";
import * as WebBrowser from "expo-web-browser";
import { Bookmark, BookmarkCheck, CirclePlay, MapPin, RotateCcw } from "lucide-react-native";
import JourneyScreen, { Action, QueryFeedback, guideStyles as s } from "../../components/common/JourneyScreen";
import Text from "../../components/common/ReadableText";
import PressableScale from "../../components/common/PressableScale";
import { Choice, CulturePhoto, styles as culture } from "../../components/discovery/CultureControls";
import { dishFacts, dishPhoto } from "../../components/cards/FoodCard";
import { GUIDE as G } from "../../constants/colors";
import {
  reloadCookbook,
  removeDishFromCookbook,
  restoreDishToCookbook,
  saveDishToCookbook,
  useCookbook,
} from "../../lib/cookbookStorage";
import {
  buildRegionalFoodTrail,
  buildRegionalVariants,
  classifyDishRecord,
  cookbookEntryFromFood,
  formatDishTiming,
  variantKeywords,
} from "../../lib/foodDiscovery";
import { getCities, getFood, getFoods } from "../../services/endpoints";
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
  const { t } = useAppLanguage();
  const [failed, setFailed] = useState(false);
  const onError = useCallback(() => setFailed(true), []);
  const playable = DIRECT_MEDIA_RE.test(url) && !failed;
  const youtube = YOUTUBE_RE.test(url);

  return (
    <>
      <Text style={s.heading} accessibilityRole="header">
        {t("screenVideo")}</Text>
      {playable ? (
        <InlineVideo url={url} onError={onError} />
      ) : (
        <>
          {failed ? (
            <Text style={s.secondary}>{t("screenThisVideoCanTPlayInThe")}</Text>
          ) : null}
          <PressableScale
            style={styles.watch}
            onPress={() => openExternally(url)}
            accessibilityRole="link"
            accessibilityLabel={youtube ? t("screenWatchVideoOnYoutube") : t("screenWatchVideo")}
            accessibilityHint={t("screenOpensInYourBrowser")}
          >
            <CirclePlay color={G.inverse} size={20} />
            <Text style={styles.watchText}>
              {youtube ? t("screenWatchOnYoutube") : t("screenWatchVideo")}
            </Text>
          </PressableScale>
        </>
      )}
    </>
  );
}

export default function FoodDetails() {
  const { t } = useAppLanguage();
  const { id } = useLocalSearchParams<{ id: string }>();
  const foodId = Array.isArray(id) ? id[0] : id;

  const [expanded, setExpanded] = useState(true);
  const [multiplier, setMultiplier] = useState<RecipeMultiplier>(1);
  const [guided, setGuided] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [justRemoved, setJustRemoved] = useState(false);
  const [cookbookError, setCookbookError] = useState<string | null>(null);

  const cookbook = useCookbook();

  const { data: food, loading, error, refetch } = useApiQuery(
    (signal) => getFood(foodId, signal),
    [foodId]
  );

  const stateName = food?.stateName ?? null;
  const stateCities = useApiQuery(
    (signal) => (stateName ? getCities(stateName, signal) : Promise.resolve([])),
    [stateName]
  );

  const stateDishes = useApiQuery(
    (signal) => (stateName ? getFoods({ state: stateName, limit: 12 }, signal) : Promise.resolve(null)),
    [stateName]
  );

  const primaryVariantKeyword = useMemo(
    () => (food ? variantKeywords(food.name)[0] ?? null : null),
    [food]
  );

  const variantSearch = useApiQuery(
    (signal) =>
      primaryVariantKeyword
        ? getFoods({ search: primaryVariantKeyword, limit: 8 }, signal)
        : Promise.resolve(null),
    [primaryVariantKeyword]
  );

  // A different dish starts from the recipe as written.
  useEffect(() => {
    setExpanded(true);
    setMultiplier(1);
    setGuided(false);
    setStepIndex(0);
    setJustRemoved(false);
    setCookbookError(null);
  }, [foodId]);

  if (loading || error || !food) return <JourneyScreen light title={t("screenDishDetails")} parent="/food">
    <QueryFeedback loading={loading} error={error} retry={refetch} empty={t("screenThisDishIsUnavailable")} />
    <Action title={t("screenBrowseDishes")} onPress={() => router.replace("/food")} />
  </JourneyScreen>;

  const ingredients = toIngredients(food.recipe?.ingredients);
  const steps = toSteps(food.recipe?.steps);
  const nutrition = toNutrition(food.recipe?.nutritionalInfo);
  const videoUrl = videoLink(food.recipe?.videoUrl);
  const record = classifyDishRecord(food);
  const timing = formatDishTiming(food.prepTime, food.difficulty);
  const isSaved = cookbook.state.saved.some((item) => item.id === food.id);
  const canRestore = !isSaved && (justRemoved || cookbook.state.removed.some((item) => item.id === food.id));

  const regionalVariants = buildRegionalVariants(food, variantSearch.data?.items ?? []);
  const foodTrail = buildRegionalFoodTrail(
    food,
    stateDishes.data?.items ?? [],
    stateCities.data ?? [],
  );
  const tryCities = (stateCities.data ?? []).slice(0, 3);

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

  const toggleCookbook = async () => {
    setCookbookError(null);
    try {
      if (isSaved) {
        await removeDishFromCookbook(food.id);
        setJustRemoved(true);
      } else {
        await saveDishToCookbook(cookbookEntryFromFood(food));
        setJustRemoved(false);
      }
    } catch (err) {
      setCookbookError(err instanceof Error ? err.message : "Could not update cookbook.");
    }
  };

  const restoreCookbook = async () => {
    setCookbookError(null);
    try {
      await restoreDishToCookbook(food.id);
      setJustRemoved(false);
    } catch (err) {
      setCookbookError(err instanceof Error ? err.message : "Could not restore dish.");
    }
  };

  const facts = dishFacts(food);
  const source = food.recipe?.source;

  return <JourneyScreen light title={food.name} parent="/food">
    <View style={s.group}>
      <CulturePhoto key={food.id} label={food.name} source={dishPhoto(food)} />
      <View style={styles.badgeRow}>
        <View style={[styles.badge, record.kind === "dish" && styles.dishOnlyBadge]}>
          <Text style={[styles.badgeText, record.kind === "dish" && styles.dishOnlyText]}>
            {record.badge}
          </Text>
        </View>
      </View>
      {!!facts && <Text style={s.secondary}>{facts}</Text>}
      {!!food.description && <LocalizedTravelText text={food.description} automatic style={s.body} />}
    </View>

    <View style={culture.card}>
      <Text style={s.heading} accessibilityRole="header">{t("screenPersonalCookbook")}</Text>
      <View style={s.row}>
        <PressableScale
          style={[styles.cookbookBtn, isSaved && styles.cookbookBtnSaved]}
          disabled={cookbook.busy}
          accessibilityRole="button"
          accessibilityState={{ selected: isSaved }}
          accessibilityLabel={isSaved ? `Remove ${food.name} from cookbook` : `Save ${food.name} to cookbook`}
          onPress={() => void toggleCookbook()}
        >
          {isSaved ? <BookmarkCheck color={G.inverse} size={18} /> : <Bookmark color={G.action} size={18} />}
          <Text style={[styles.cookbookBtnText, isSaved && styles.cookbookBtnTextSaved]}>
            {isSaved ? t("screenSavedInCookbookRemove") : t("screenSaveToCookbook")}
          </Text>
        </PressableScale>
        <Action title={t("screenOpenCookbook")} onPress={() => router.push({ pathname: "/food", params: { tab: "cookbook" } })} />
      </View>
      {canRestore ? (
        <View style={styles.restoreBar} accessibilityLiveRegion="polite">
          <Text style={s.body}>{t("screenRemovedFromYourCookbook")}</Text>
          <PressableScale
            style={styles.restoreBtn}
            disabled={cookbook.busy}
            accessibilityRole="button"
            accessibilityLabel={`Restore ${food.name} to cookbook`}
            onPress={() => void restoreCookbook()}
          >
            <RotateCcw color={G.inverse} size={16} />
            <Text style={styles.restoreBtnText}>{t("screenRestore")}</Text>
          </PressableScale>
        </View>
      ) : null}
      {cookbookError || cookbook.error ? (
        <View style={s.group}>
          <Text accessibilityRole="alert" style={[s.body, { color: G.danger }]}>
            {cookbookError ?? cookbook.error}
          </Text>
          {cookbook.error ? <Action title={t("screenRetryCookbook")} onPress={() => void reloadCookbook()} /> : null}
        </View>
      ) : null}
    </View>

    <View style={culture.card}>
      <Text style={s.heading} accessibilityRole="header">{t("screenDishOriginTiming")}</Text>
      <Text style={s.body}>Origin · {food.stateName ?? "India (state not specified)"}</Text>
      <Text style={s.body}>Diet category · {food.category ?? "Not specified"}</Text>
      <Text style={s.body}>Timing · {timing.prepLabel}</Text>
      <Text style={s.body}>Difficulty · {timing.difficultyLabel}</Text>
      <Text style={s.secondary}>
        {nutrition.length > 0
          ? `Nutrition · ${nutrition.map((row) => [row.label, row.value].filter(Boolean).join(" ")).join(" · ")}`
          : t("screenNutritionNotListedInCatalog")}
      </Text>
    </View>

    {record.kind === "dish" && <View style={culture.card}>
      <Text style={s.heading} accessibilityRole="header">{t("screenDishOnlyRecord")}</Text>
      <Text style={s.body}>{record.explanation}</Text>
      <Action title={t("screenBrowseDishes")} onPress={() => router.canGoBack() ? router.back() : router.replace("/food")} />
    </View>}

    {!!ingredients.length && <View style={culture.card}>
      <PressableScale style={styles.line} accessibilityLabel={t("screenIngredients")} accessibilityState={{ expanded }}
        onPress={() => setExpanded(!expanded)}>
        <Text style={s.heading}>{t("screenIngredients")}</Text>
        <Text style={culture.label}>{expanded ? t("screenHide") : t("screenShow")}</Text>
      </PressableScale>
      {expanded && <>
        {canScale && <>
          <Text style={s.secondary}>{t("screenAdjustQuantities")}</Text>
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
      <Text style={s.heading} accessibilityRole="header">{t("screenCookingSteps")}</Text>
      {steps.length > 1 && <View style={s.row}>
        <Choice label={t("screenAllSteps")} selected={!guided} onPress={() => setGuided(false)}>All steps</Choice>
        <Choice label={t("screenStepByStep")} selected={guided} onPress={() => setGuided(true)}>Step by step</Choice>
      </View>}
      {guided ? <View style={culture.card}>
        <Text style={s.heading} accessibilityLiveRegion="polite">Step {current + 1} of {steps.length}</Text>
        <Text style={s.body} accessibilityLiveRegion="polite">{steps[current]}</Text>
        <View style={s.row}>
          <Action title={t("screenPreviousStep")} disabled={current === 0} onPress={() => goToStep(current - 1)} />
          <Action title={t("screenNextStep")} disabled={current === steps.length - 1} onPress={() => goToStep(current + 1)} />
        </View>
      </View> : steps.map((instruction, i) => <View style={styles.step} key={i}>
        <Text style={styles.qty}>{i + 1}.</Text>
        <Text style={s.body}>{instruction}</Text>
      </View>)}
    </View>}

    {!!nutrition.length && <View style={culture.card}>
      <Text style={s.heading} accessibilityRole="header">{t("screenNutrition")}</Text>
      {nutrition.map((row, i) => <Text key={i} style={s.body}>{[row.label, row.value].filter(Boolean).join(" · ")}</Text>)}
    </View>}

    {!!videoUrl && <RecipeVideo key={videoUrl} url={videoUrl} />}

    <View style={culture.card}>
      <Text style={s.heading} accessibilityRole="header">{t("screenWhereToTryIt")}</Text>
      <Text style={s.secondary}>
        {food.stateName
          ? `Search restaurants in ${food.stateName} cities. Confirm local menus and hours directly with the venue.`
          : t("screenSearchNearbyRestaurantsAndConfirmLocalMenus")}
      </Text>
      <View style={s.row}>
        {tryCities.map((city) => (
          <Action
            key={city.id}
            title={`Restaurants in ${city.name}`}
            variant="primary"
            onPress={() =>
              router.push({
                pathname: "/listings",
                params: { kind: "restaurants", city: city.name, dish: food.name },
              })
            }
          />
        ))}
        {!tryCities.length ? (
          <Action
            title={t("screenFindNearbyRestaurants")}
            variant="primary"
            onPress={() =>
              router.push({ pathname: "/listings", params: { kind: "restaurants", dish: food.name } })
            }
          />
        ) : null}
      </View>
      {!!food.stateName && (
        <Action
          title={`Explore ${food.stateName} local guide`}
          onPress={() =>
            router.push({
              pathname: "/place-hub",
              params: {
                city: tryCities[0]?.name ?? food.stateName ?? "",
                destination: food.stateName ?? "",
                tab: "food",
              },
            })
          }
        />
      )}
    </View>

    {primaryVariantKeyword ? (
      <View style={culture.card}>
        <Text style={s.heading} accessibilityRole="header">{t("screenRegionalVariants")}</Text>
        {variantSearch.loading ? (
          <Text style={s.secondary}>{t("screenCheckingCatalogForRelatedRegionalStyles")}</Text>
        ) : regionalVariants.length > 0 ? (
          regionalVariants.map((variant) => (
            <PressableScale
              key={variant.id}
              style={styles.trailItem}
              accessibilityRole="button"
              accessibilityLabel={`${variant.name}${variant.stateName ? ` from ${variant.stateName}` : ""}`}
              onPress={() => router.push(`/food/${variant.id}`)}
            >
              <Text style={styles.trailTitle}>{variant.name}</Text>
              <Text style={s.secondary}>
                {[variant.stateName, variant.category, variant.prepTime ? `${variant.prepTime} min` : null]
                  .filter(Boolean)
                  .join(" · ")}
              </Text>
            </PressableScale>
          ))
        ) : (
          <Text style={s.secondary}>{t("screenNoOtherRegionalVariantsOfThisDish")}</Text>
        )}
      </View>
    ) : null}

    {foodTrail ? (
      <View style={culture.card}>
        <Text style={s.heading} accessibilityRole="header">{foodTrail.title}</Text>
        {foodTrail.cities.length > 0 ? (
          <View style={styles.cityRow}>
            <MapPin color={G.action} size={16} />
            <Text style={s.secondary}>Key food cities · {foodTrail.cities.join(", ")}</Text>
          </View>
        ) : null}
        {foodTrail.stops.length > 0 ? (
          foodTrail.stops.map((stop) => (
            <PressableScale
              key={stop.id}
              style={styles.trailItem}
              accessibilityRole="button"
              accessibilityLabel={`Open ${stop.name} on the ${foodTrail.stateName} food trail`}
              onPress={() => router.push(`/food/${stop.id}`)}
            >
              <Text style={styles.trailTitle}>{stop.name}</Text>
              <Text style={s.secondary}>
                {[stop.category, stop.prepTime ? `${stop.prepTime} min` : null, stop.difficulty]
                  .filter(Boolean)
                  .join(" · ")}
              </Text>
            </PressableScale>
          ))
        ) : (
          <Text style={s.secondary}>No additional dishes catalogued in {foodTrail.stateName} yet.</Text>
        )}
        <Action
          title={`All ${foodTrail.stateName} dishes`}
          onPress={() => router.push({ pathname: "/food", params: { state: foodTrail.stateName } })}
        />
        <Action
          title={t("screenExploreAarohFoodTrails")}
          onPress={() =>
            router.push({
              pathname: "/trails",
              params: { theme: "food", ...(tryCities[0]?.name ? { city: tryCities[0].name } : {}) },
            })
          }
        />
      </View>
    ) : null}

    {source?.startsWith("https://") && <PressableScale accessibilityRole="link" onPress={() => openExternally(source)}>
      <Text style={culture.label}>{t("screenRecipeInspirationAndMethodReference")}</Text>
      <Text style={s.secondary}>{t("screenAdaptedForAarohReadTheOriginalAuthor")}</Text>
    </PressableScale>}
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
  badgeRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  badge: {
    alignSelf: "flex-start",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: G.subtle,
  },
  dishOnlyBadge: { backgroundColor: "#F6E7DC" },
  badgeText: { color: G.action, fontSize: 13, fontWeight: "700" },
  dishOnlyText: { color: G.emphasis },
  cookbookBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: G.action,
    backgroundColor: G.canvas,
  },
  cookbookBtnSaved: { backgroundColor: G.action },
  cookbookBtnText: { color: G.action, fontWeight: "700" },
  cookbookBtnTextSaved: { color: G.inverse },
  restoreBar: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    paddingTop: 6,
  },
  restoreBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: G.action,
  },
  restoreBtnText: { color: G.inverse, fontWeight: "700" },
  cityRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  trailItem: {
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: G.line,
    gap: 2,
  },
  trailTitle: { ...culture.label, color: G.action },
});
