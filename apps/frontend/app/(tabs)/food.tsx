import Text from "@/components/common/ReadableText";
import { editorialStyles } from "../../constants/editorialStyles";
import React, { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, FlatList, ScrollView, StyleSheet, View } from "react-native";
import { Pressable, TextInput } from "../../components/common/EditorialControls";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { ChevronLeft, Search } from "lucide-react-native";

import FoodCard from "../../components/cards/FoodCard";
import PressableScale from "../../components/common/PressableScale";
import COLORS from "../../constants/colors";
import { TOUCH_TARGET } from "../../constants/spacing";
import { FONT_FAMILY, FONT_SIZE } from "../../constants/typography";
import { getFoods, type Food, type FoodsQuery } from "../../services/endpoints";
import { getCatalogStates } from "../../services/endpoints/catalog";
import { useApiQuery } from "../../hooks/useApiQuery";
import { useAppStore } from "../../stores/appStore";

type Diet = "all" | "veg" | "non-veg" | "vegan" | "sweet";

const DIETS: { key: Diet; label: string; a11y: string }[] = [
  { key: "all", label: "All", a11y: "All dishes" },
  { key: "veg", label: "Veg", a11y: "Vegetarian dishes" },
  { key: "non-veg", label: "Non-veg", a11y: "Non-vegetarian dishes" },
  { key: "vegan", label: "Vegan", a11y: "Vegan dishes" },
  { key: "sweet", label: "Sweets", a11y: "Sweet dishes" },
];

const PAGE_SIZE = 20;
const FALLBACK =
  "https://images.unsplash.com/photo-1567188040759-fb8a883dc6d8?w=800";

// Food is linked from Explore; fall back there when opened directly.
function goBack() {
  if (router.canGoBack()) router.back();
  else router.navigate("/explore");
}

export default function FoodScreen() {
  const destinationState = useAppStore((s) => s.destinationState);

  const [stateName, setStateName] = useState<string | null>(destinationState);
  const [diet, setDiet] = useState<Diet>("all");
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [list, setList] = useState<{ items: Food[]; total: number }>({
    items: [],
    total: 0,
  });

  // Follow the destination picked elsewhere in the app.
  useEffect(() => {
    setStateName(destinationState);
    setPage(1);
  }, [destinationState]);

  // Search runs on the server so it covers every page, not just loaded ones.
  useEffect(() => {
    const q = query.trim();
    if (q === search) return;
    const timer = setTimeout(() => {
      setSearch(q);
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [query, search]);

  const { data, loading, error, refetch } = useApiQuery(
    (signal) => {
      const params: FoodsQuery = { page, limit: PAGE_SIZE };
      if (stateName) params.state = stateName;
      if (diet !== "all") params.category = diet;
      if (search) params.search = search;
      return getFoods(params, signal);
    },
    [stateName, diet, search, page]
  );

  // Page 1 replaces the list; later pages append (deduped by id).
  useEffect(() => {
    if (!data) return;
    setList((prev) => {
      if (data.page <= 1) return { items: data.items, total: data.total };
      const seen = new Set(prev.items.map((f) => f.id));
      return {
        items: [...prev.items, ...data.items.filter((f) => !seen.has(f.id))],
        total: data.total,
      };
    });
  }, [data]);

  // Fetch the complete regional directory, not regions in the first 50 foods.
  const { data: stateSource } = useApiQuery(
    (signal) => getCatalogStates(signal),
    []
  );

  const stateOptions = useMemo(() => {
    const names = new Set<string>();
    for (const state of stateSource ?? []) names.add(state.name);
    for (const f of list.items) if (f.stateName) names.add(f.stateName);
    if (stateName) names.add(stateName);
    return [...names].sort((a, b) => a.localeCompare(b));
  }, [stateSource, list.items, stateName]);

  // Read page 1 straight from `data` so a filter change never flashes the
  // previous filter's list while the effect above catches up.
  const shown = data && data.page <= 1 ? data.items : list.items;
  const total = data ? data.total : list.total;
  const firstLoad = page === 1 && loading;
  const firstError = page === 1 && !loading && error;
  const items = firstLoad || firstError ? [] : shown;
  const hasMore = shown.length < total;
  const filtered = stateName !== null || diet !== "all" || search !== "";

  const pickState = (next: string | null) => {
    if (next === stateName) return;
    setStateName(next);
    setPage(1);
  };

  const pickDiet = (next: Diet) => {
    if (next === diet) return;
    setDiet(next);
    setPage(1);
  };

  const clearFilters = () => {
    setStateName(null);
    setDiet("all");
    setQuery("");
    setSearch("");
    setPage(1);
  };

  const place = stateName ?? "India";

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <FlatList
        data={items}
        keyExtractor={(item) => String(item.id)}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <>
            <PressableScale
              style={styles.back}
              onPress={goBack}
              accessibilityRole="button"
              accessibilityLabel="Back"
            >
              <ChevronLeft color={COLORS.white} size={22} />
              <Text style={styles.backText}>Back</Text>
            </PressableScale>

            <Text style={styles.heading} accessibilityRole="header">
              Local Cuisine
            </Text>
            <Text style={styles.subheading}>
              Taste the authentic flavours of {place}.
            </Text>
            <Text style={styles.count}>Filters use catalog categories. Recipes and ingredient substitutions vary; recipe availability is shown on each dish.</Text>

            <View style={styles.search}>
              <Search color={COLORS.subtitle} size={18} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                onSubmitEditing={() => {
                  setSearch(query.trim());
                  setPage(1);
                }}
                placeholder="Search dishes..."
                placeholderTextColor={COLORS.subtitle}
                returnKeyType="search"
                accessibilityLabel="Search dishes"
                style={styles.searchInput}
              />
            </View>

            {stateOptions.length ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.chipScroll}
                contentContainerStyle={styles.chipRow}
              >
                {[null, ...stateOptions].map((name) => {
                  const active = stateName === name;
                  return (
                    <Pressable
                      key={name ?? "all-states"}
                      style={[styles.pill, active && styles.pillActive]}
                      onPress={() => pickState(name)}
                      accessibilityRole="button"
                      accessibilityLabel={name ? `State: ${name}` : "All states"}
                      accessibilityState={{ selected: active }}
                    >
                      <Text
                        style={[styles.pillText, active && styles.pillTextActive]}
                      >
                        {name ?? "All states"}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            ) : null}

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.chipScroll}
              contentContainerStyle={styles.chipRow}
            >
              {DIETS.map((item) => {
                const active = diet === item.key;
                return (
                  <Pressable
                    key={item.key}
                    style={[styles.pill, active && styles.pillActive]}
                    onPress={() => pickDiet(item.key)}
                    accessibilityRole="button"
                    accessibilityLabel={item.a11y}
                    accessibilityState={{ selected: active }}
                  >
                    <Text
                      style={[styles.pillText, active && styles.pillTextActive]}
                    >
                      {item.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {!firstLoad && !firstError && total > 0 ? (
              <Text style={styles.count} accessibilityLiveRegion="polite">
                {total} {total === 1 ? "dish" : "dishes"}
              </Text>
            ) : null}
          </>
        }
        renderItem={({ item }) => (
          <FoodCard
            item={{
              ...item,
              image: item.imageUrl || FALLBACK,
            }}
          />
        )}
        ListEmptyComponent={
          firstLoad ? (
            <ActivityIndicator
              color={COLORS.primary}
              style={styles.spinner}
              accessibilityLabel="Loading dishes"
            />
          ) : firstError ? (
            <View style={styles.state}>
              <Text style={styles.stateTitle}>Couldn’t load dishes.</Text>
              <Text style={styles.empty}>{firstError.message}</Text>
              <PressableScale
                style={styles.cta}
                onPress={refetch}
                accessibilityRole="button"
                accessibilityLabel="Retry loading dishes"
              >
                <Text style={styles.ctaText}>Retry</Text>
              </PressableScale>
            </View>
          ) : (
            <View style={styles.state}>
              <Text style={styles.stateTitle}>
                No dishes match these filters
              </Text>
              {filtered ? (
                <PressableScale
                  style={styles.ctaGhost}
                  onPress={clearFilters}
                  accessibilityRole="button"
                  accessibilityLabel="Clear filters"
                >
                  <Text style={styles.ctaGhostText}>Clear filters</Text>
                </PressableScale>
              ) : null}
            </View>
          )
        }
        ListFooterComponent={
          items.length === 0 ? null : page > 1 && loading ? (
            <ActivityIndicator
              color={COLORS.primary}
              style={styles.footerSpinner}
              accessibilityLabel="Loading more dishes"
            />
          ) : page > 1 && error ? (
            <View style={styles.footer}>
              <Text style={styles.empty}>Couldn’t load more dishes.</Text>
              <PressableScale
                style={styles.ctaGhost}
                onPress={refetch}
                accessibilityRole="button"
                accessibilityLabel="Retry loading more dishes"
              >
                <Text style={styles.ctaGhostText}>Retry</Text>
              </PressableScale>
            </View>
          ) : hasMore ? (
            <PressableScale
              style={styles.ctaGhost}
              onPress={() => setPage((p) => p + 1)}
              accessibilityRole="button"
              accessibilityLabel={`Load more dishes, ${shown.length} of ${total} shown`}
            >
              <Text style={styles.ctaGhostText}>Load more</Text>
            </PressableScale>
          ) : null
        }
        contentContainerStyle={styles.list}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  list: {
    paddingHorizontal: 20,
    paddingBottom: 120,
  },
  back: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    minHeight: TOUCH_TARGET,
    minWidth: TOUCH_TARGET,
    paddingRight: 8,
  },
  backText: {
    color: COLORS.white,
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: FONT_SIZE.body,
    marginLeft: 2,
  },
  heading: {
    color: COLORS.white,
    fontSize: 34,
    marginTop: 4,
    ...editorialStyles.title,
  },
  subheading: {
    marginTop: 8,
    marginBottom: 16,
    color: COLORS.subtitle,
    fontSize: FONT_SIZE.body,
    ...editorialStyles.subtitle,
  },
  search: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.borderSoft,
    borderRadius: 16,
    paddingHorizontal: 16,
    minHeight: 50,
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
    marginLeft: 10,
    paddingVertical: 12,
    color: COLORS.white,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.body,
  },
  chipScroll: {
    flexGrow: 0,
    marginBottom: 8,
  },
  chipRow: {
    alignItems: "center",
    gap: 8,
  },
  pill: {
    minHeight: TOUCH_TARGET,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: TOUCH_TARGET / 2,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.borderSoft,
    justifyContent: "center",
  },
  pillActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  pillText: {
    color: COLORS.subtitle,
    fontFamily: FONT_FAMILY.sansSemiBold,
    fontSize: FONT_SIZE.caption,
  },
  pillTextActive: {
    color: COLORS.white,
  },
  count: {
    color: COLORS.subtitle,
    fontFamily: FONT_FAMILY.sansMedium,
    fontSize: FONT_SIZE.caption,
    marginTop: 4,
    marginBottom: 12,
  },
  spinner: {
    marginTop: 40,
  },
  state: {
    alignItems: "center",
    marginTop: 32,
    paddingHorizontal: 12,
  },
  stateTitle: {
    color: COLORS.white,
    fontSize: FONT_SIZE.subHeading,
    textAlign: "center",
    ...editorialStyles.title,
  },
  empty: {
    textAlign: "center",
    color: COLORS.subtitle,
    marginTop: 8,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.body,
  },
  footer: {
    alignItems: "center",
    marginTop: 4,
  },
  footerSpinner: {
    marginVertical: 20,
  },
  cta: {
    marginTop: 18,
    minHeight: TOUCH_TARGET,
    justifyContent: "center",
    backgroundColor: COLORS.primary,
    borderRadius: 28,
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  ctaText: {
    color: COLORS.white,
    fontFamily: FONT_FAMILY.sansExtraBold,
    fontSize: FONT_SIZE.body,
  },
  ctaGhost: {
    alignSelf: "center",
    marginTop: 14,
    minHeight: TOUCH_TARGET,
    justifyContent: "center",
    borderRadius: 28,
    borderWidth: 1,
    borderColor: COLORS.primary,
    paddingHorizontal: 24,
    paddingVertical: 10,
  },
  ctaGhostText: {
    color: COLORS.primary,
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: FONT_SIZE.body,
  },
});
