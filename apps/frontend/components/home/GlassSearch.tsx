import React, { useState } from "react";
import { StyleSheet, View } from "react-native";
import { TextInput } from "../common/EditorialControls";
import { useRouter } from "expo-router";
import { BlurView } from "expo-blur";
import { Search, SlidersHorizontal } from "lucide-react-native";

import { useAvatar } from "../../hooks/useAvatar";
import COLORS from "../../constants/colors";
import PressableScale from "../common/PressableScale";

export default function GlassSearch() {
  const router = useRouter();
  const avatar = useAvatar();
  const [text, setText] = useState("");

  return (
    <View style={styles.wrap}>
      <BlurView intensity={32} tint="dark" style={StyleSheet.absoluteFill} />
      <View style={styles.container}>
        <Search color={COLORS.subtitle} size={20} />

        <TextInput
          placeholder="Search destinations, food, festivals..."
          placeholderTextColor={COLORS.subtitle}
          style={styles.input}
          value={text}
          onChangeText={setText}
          returnKeyType="search"
          onSubmitEditing={({ nativeEvent }) => {
            const q = nativeEvent.text.trim();
            if (q) {
              avatar.react("emptyResults", {
                customMessage: `Searching for "${q}" across states... 🚀`,
              });
              router.push({ pathname: "/search", params: { q } } as any);
            }
          }}
        />

        <PressableScale
          style={styles.filter}
          haptic
          onPress={() => router.push("/state-selector" as any)}
        >
          <SlidersHorizontal color="white" size={18} />
        </PressableScale>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginHorizontal: 20,
    marginTop: 20,
    borderRadius: 18,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.14)",
    backgroundColor: "rgba(18,18,21,0.45)",
  },
  container: {
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: 18,
    paddingRight: 8,
    height: 56,
  },
  input: {
    marginLeft: 12,
    flex: 1,
    color: "white",
    fontSize: 16,
  },
  filter: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    justifyContent: "center",
    alignItems: "center",
  },
});
