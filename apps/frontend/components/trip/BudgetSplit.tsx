import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { ChevronDown, Minus, Plus } from "lucide-react-native";
import { Pressable } from "../common/EditorialControls";
import Text from "../common/ReadableText";
import { GUIDE as G } from "../../constants/colors";
import { typeStyles } from "../../constants/typography";
import type { TripConstraints } from "../../services/contracts";

type Allocation = NonNullable<TripConstraints["allocation"]>;

export default function BudgetSplit({
  total,
  nights,
  allocation,
  onChange,
  onExpand,
}: {
  total: number;
  nights: number;
  allocation: Allocation;
  onChange: (next: Allocation) => void;
  onExpand?: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  useEffect(() => {
    if (!expanded || !onExpand) return;
    const frame = requestAnimationFrame(onExpand);
    return () => cancelAnimationFrame(frame);
    // Only scroll when opening, so each adjustment keeps its current position.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expanded]);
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
        accessibilityState={{ expanded }} aria-expanded={expanded}
        onPress={() => setExpanded(!expanded)}
      >
        <Text style={s.title}>Spending targets</Text>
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
        const amount = `₹${amountsByKey[key].toLocaleString("en-IN")} · ${share}%`;
        return (
          <View key={key} style={[s.row, { flexWrap: "nowrap" }]}>
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <View style={[s.inline, { flexWrap: "nowrap" }]}>
                <View style={[s.dot, { backgroundColor: color }]} />
                <Text style={[s.label, { flexShrink: 1 }]}>{label}</Text>
              </View>
              {expanded && <Text style={s.copy}>{amount}</Text>}
            </View>
            {!expanded && <Text style={[s.copy, { flexShrink: 1, textAlign: "right" }]}>{amount}</Text>}
            {expanded && key !== "daily" && (
              <View style={[s.inline, { flexWrap: "nowrap" }]}>
                {([-5, 5] as const).map((delta) => {
                  const Icon = delta < 0 ? Minus : Plus;
                  return (
                    <Pressable
                      key={delta}
                      style={s.adjust}
                      accessibilityLabel={(delta < 0 ? "Decrease " : "Increase ") + label}
                      disabled={delta < 0 ? share <= 5 : daily <= 5}
                      onPress={() => onChange({ ...allocation, [key]: share + delta })}
                    >
                      <Icon size={17} color={G.action} />
                    </Pressable>
                  );
                })}
              </View>
            )}
          </View>
        );
      })}
      <Text style={s.copy}>{expanded
        ? "Adjust by 5 percentage points. Food & visits uses the remaining share."
        : "Targets guide your itinerary estimates."}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  container: { gap: 6, padding: 12, borderWidth: 1, borderRadius: 14, borderColor: G.line, backgroundColor: G.surface },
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
  title: { ...typeStyles.section, color: G.text, flexShrink: 1 },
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
