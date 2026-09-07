import React from "react";
import { ActivityIndicator, FlatList, StyleSheet, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import FestivalCard from "../../components/cards/FestivalCard";
import {
  FESTIVAL_FALLBACK,
  FESTIVAL_IMAGES,
  MONTHS,
} from "../../constants/festivalArt";
import COLORS from "../../constants/colors";
import { FONT_FAMILY, FONT_SIZE } from "../../constants/typography";
import { getFestivals, type Festival } from "../../services/endpoints";
import { useApiQuery } from "../../hooks/useApiQuery";

function toCard(f: Festival) {
  return {
    id: f.id,
    name: f.name,
    state: f.isNational ? "Pan India" : f.stateName ?? "India",
    month: f.month ? MONTHS[f.month - 1] : "",
    date: "",
    description: f.description ?? "",
    image: { uri: FESTIVAL_IMAGES[f.name] ?? FESTIVAL_FALLBACK },
  };
}

export default function FestivalsScreen() {
  const { data, loading } = useApiQuery(
    (signal) => getFestivals({ limit: 50 }, signal),
    []
  );

  const items = (data?.items ?? []).map(toCard);

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <FlatList
        data={items}
        keyExtractor={(item) => String(item.id)}
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => <FestivalCard item={item} />}
        ListHeaderComponent={
          <>
            <Text style={styles.heading}>Festivals</Text>
            <Text style={styles.subheading}>
              Experience India's colourful traditions.
            </Text>
          </>
        }
        ListEmptyComponent={
          loading ? (
            <ActivityIndicator color={COLORS.primary} style={{ marginTop: 40 }} />
          ) : (
            <Text style={styles.empty}>No festivals found.</Text>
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
    marginBottom: 22,
    color: COLORS.subtitle,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.body,
  },
  empty: {
    textAlign: "center",
    color: COLORS.subtitle,
    marginTop: 40,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.body,
  },
});
