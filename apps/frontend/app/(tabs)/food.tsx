import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Search } from "lucide-react-native";

import FoodCard from "../../components/cards/FoodCard";
import COLORS from "../../constants/colors";
import { FONT_FAMILY, FONT_SIZE } from "../../constants/typography";
import { getFoods, type Food } from "../../services/endpoints";
import { useApiQuery } from "../../hooks/useApiQuery";
import { useAppStore } from "../../stores/appStore";

const CATEGORIES = ["All", "Street Food", "Desserts", "Veg", "Non-Veg"];
const FALLBACK =
  "https://images.unsplash.com/photo-1567188040759-fb8a883dc6d8?w=800";

export default function FoodScreen() {
  const destinationState = useAppStore((s: any) => s.destinationState) as
    | string
    | null;

  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");

  const { data, loading } = useApiQuery(
    (signal) =>
      getFoods(destinationState ? { state: destinationState } : {}, signal),
    [destinationState]
  );

  const items = useMemo(() => {
    let list = data?.items ?? [];

    if (category !== "All") {
      list = list.filter((f: Food) =>
        (f.category ?? "").toLowerCase().includes(category.toLowerCase())
      );
    }

    const q = query.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (f: Food) =>
          f.name.toLowerCase().includes(q) ||
          (f.description ?? "").toLowerCase().includes(q)
      );
    }

    return list;
  }, [data, category, query]);

  const place = destinationState ?? "India";

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <FlatList
        data={items}
        keyExtractor={(item) => String(item.id)}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <>
            <Text style={styles.heading}>Local Cuisine</Text>
            <Text style={styles.subheading}>
              Taste the authentic flavours of {place}.
            </Text>

            <View style={styles.search}>
              <Search color={COLORS.subtitle} size={18} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Search dishes..."
                placeholderTextColor={COLORS.subtitle}
                style={styles.searchInput}
              />
            </View>

            <View style={styles.chipBar}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.chipScroll}
                contentContainerStyle={styles.chipRow}
              >
                {CATEGORIES.map((item) => {
                  const active = category === item;
                  return (
                    <Pressable
                      key={item}
                      style={[styles.pill, active && styles.pillActive]}
                      onPress={() => setCategory(item)}
                    >
                      <Text
                        style={[styles.pillText, active && styles.pillTextActive]}
                      >
                        {item}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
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
          loading ? (
            <ActivityIndicator color={COLORS.primary} style={{ marginTop: 40 }} />
          ) : (
            <Text style={styles.empty}>
              No dishes found for {place}
              {query ? ` matching "${query}"` : ""}.
            </Text>
          )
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
  heading: {
    color: COLORS.white,
    fontFamily: FONT_FAMILY.display,
    fontSize: 34,
    marginTop: 8,
  },
  subheading: {
    marginTop: 8,
    marginBottom: 16,
    color: COLORS.subtitle,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.body,
  },
  search: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.borderSoft,
    borderRadius: 16,
    paddingHorizontal: 16,
    height: 50,
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
    marginLeft: 10,
    color: COLORS.white,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.body,
  },
  chipBar: {
    height: 44,
    flexGrow: 0,
    marginBottom: 16,
  },
  chipScroll: {
    flexGrow: 0,
    maxHeight: 44,
  },
  chipRow: {
    alignItems: "center",
    height: 44,
    gap: 8,
  },
  pill: {
    height: 34,
    paddingHorizontal: 16,
    borderRadius: 17,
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
  empty: {
    textAlign: "center",
    color: COLORS.subtitle,
    marginTop: 40,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.body,
  },
});
