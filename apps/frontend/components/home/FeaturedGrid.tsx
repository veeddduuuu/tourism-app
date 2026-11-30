import React from "react";
import { StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";

import { FEATURES } from "../../constants/homeData";
import FeatureCard from "../cards/FeatureCard";

/** Feature grid — every tile now routes to its real screen. */
export default function FeaturedGrid() {
  const router = useRouter();

  return (
    <View style={styles.container}>
      {FEATURES.map((item) => (
        <FeatureCard
          key={item.id}
          title={item.title}
          subtitle={item.subtitle}
          Icon={item.icon}
          color={item.color}
          onPress={() => router.push(item.route as any)}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginHorizontal: 20,
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
});
