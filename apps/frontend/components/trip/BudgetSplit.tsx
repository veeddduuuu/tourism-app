import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { ChevronDown, Minus, Plus } from "lucide-react-native";
import { Pressable } from "../common/EditorialControls";
import Text from "../common/ReadableText";
import type { TripConstraints } from "../../services/contracts";

type Allocation = NonNullable<TripConstraints["allocation"]>;

export default function BudgetSplit({
  total,
  nights,
  allocation,
  onChange,
}: {
  total: number;
  nights: number;
  allocation: Allocation;
  onChange: (next: Allocation) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const { stay, travel } = allocation;
  const daily = 100 - stay - travel;
  const rows = [
    { key: "stay", label: "Stay", share: stay, color: "#12665B" },
    { key: "travel", label: "Transport", share: travel, color: "#CB624A" },
    { key: "daily", label: "Food & visits", share: daily, color: "#F5B82E" },
  ] as const;
  const pool = Math.round(total);
  const amounts = {
    stay: Math.round((pool * stay) / 100),
    travel: Math.round((pool * travel) / 100),
  };
  const amountsByKey = { ...amounts, daily: pool - amounts.stay - amounts.travel };
  return (
    <View style={s.container}>
      <Pressable
        style={s.row}
        accessibilityLabel="Adjust budget split"
        accessibilityState={{ expanded }}
        onPress={() => setExpanded(!expanded)}
      >
        <Text style={s.label}>Spending targets</Text>
        <View style={s.inline}>
          <Text style={s.control}>{expanded ? "Done" : "Adjust"}</Text>
          <ChevronDown
            size={17}
            color="#12665B"
            style={{ transform: [{ rotate: expanded ? "180deg" : "0deg" }] }}
          />
        </View>
      </Pressable>
      <View style={s.bar}>
        {rows.map((row) => (
          <View key={row.key} style={{ flex: row.share, backgroundColor: row.color }} />
        ))}
      </View>
      {rows.map(({ key, label, share, color }) => {
        if (key === "stay" && !nights) return null;
        return (
          <View key={key} style={s.row}>
            <View style={s.inline}>
              <View style={[s.dot, { backgroundColor: color }]} />
              <Text style={s.copy}>
                {label} · {share}%
              </Text>
            </View>
            <View style={s.inline}>
              <Text style={s.label}>₹{amountsByKey[key].toLocaleString("en-IN")}</Text>
              {expanded &&
                key !== "daily" &&
                ([-5, 5] as const).map((delta) => {
                  const Icon = delta < 0 ? Minus : Plus;
                  return (
                    <Pressable
                      key={delta}
                      style={s.adjust}
                      accessibilityLabel={(delta < 0 ? "Decrease " : "Increase ") + label}
                      disabled={delta < 0 ? share <= 5 : daily <= 5}
                      onPress={() => onChange({ ...allocation, [key]: share + delta })}
                    >
                      <Icon size={17} color="#12665B" />
                    </Pressable>
                  );
                })}
            </View>
          </View>
        );
      })}
      {expanded && (
        <Text style={s.copy}>
          Each step moves 5% of the trip budget to or from food and visits. Actual estimates may vary.
        </Text>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  container: { gap: 10, paddingTop: 6, borderTopWidth: 1, borderColor: "#DED7C9" },
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6,
  },
  inline: { flexDirection: "row", alignItems: "center", gap: 7, flexWrap: "wrap" },
  bar: { flexDirection: "row", height: 10, borderRadius: 5, overflow: "hidden" },
  dot: { width: 9, height: 9, borderRadius: 5 },
  control: { fontFamily: "PlusJakartaSans_700Bold", fontSize: 14, color: "#12665B" },
  label: { fontFamily: "PlusJakartaSans_700Bold", fontSize: 15, color: "#17264A" },
  copy: { fontFamily: "PlusJakartaSans_500Medium", fontSize: 14, lineHeight: 21, color: "#485469" },
  adjust: {
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#878579",
    borderRadius: 10,
    backgroundColor: "#FFFDF7",
  },
});
