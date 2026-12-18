import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, findNodeHandle, Platform, View, StyleSheet } from "react-native";
import { Pressable } from "../common/EditorialControls";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react-native";

import Text from "../common/ReadableText";
import { GUIDE as G } from "../../constants/colors";

const ink = G.text;
const iso = (date: Date) => date.toISOString().slice(0, 10);
function validDate(day: string) {
  const parsed = new Date(day + "T00:00:00Z");
  return /^\d{4}-\d{2}-\d{2}$/.test(day) && Number.isFinite(parsed.getTime()) && iso(parsed) === day;
}
export const pretty = (day: string) => validDate(day)
  ? new Date(day + "T12:00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
  : "Choose date";
const monthOf = (day: string) => (validDate(day) ? day : iso(new Date())).slice(0, 7);

export default function TripCalendar({ start, end, onChange, stacked, openStart }: {
  start: string; end: string; onChange: (a: string, b: string) => void;
  stacked?: boolean; openStart?: boolean;
}) {
  const [active, setActive] = useState<"Start" | "End" | null>(openStart ? "Start" : null);
  const [month, setMonth] = useState(monthOf(start));
  const startButton = useRef<View>(null);
  useEffect(() => {
    if (!openStart || !startButton.current) return;
    if (Platform.OS === "web") startButton.current.focus();
    else {
      const node = findNodeHandle(startButton.current);
      if (node) AccessibilityInfo.setAccessibilityFocus(node);
    }
  }, [openStart]);
  const first = new Date(month + "-01T00:00:00Z");
  function dateAt(day: number) {
    return new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), day));
  }
  const count = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: stacked ? "column" : "row", gap: 8 }}>
        {(["Start", "End"] as const).map((label) => {
          const date = label === "Start" ? start : end;
          return (
            <View key={label} style={{ flex: stacked ? undefined : 1, gap: 4 }}>
              <Text style={s.text}>{label}</Text>
              <Pressable
                ref={label === "Start" ? startButton : undefined}
                accessibilityLabel={label + " date"}
                accessibilityState={{ expanded: active === label }}
                aria-expanded={active === label} accessibilityHint={pretty(date)}
                style={[s.field, active === label && { borderColor: "#136b59" }]}
                onPress={() => {
                  setMonth(monthOf(date));
                  setActive(active === label ? null : label);
                }}
              >
                <Text style={[s.text, { flex: 1, fontFamily: "PlusJakartaSans_700Bold" }]}>{pretty(date)}</Text>
                <CalendarDays color={G.action} size={18} />
              </Pressable>
            </View>
          );
        })}
      </View>
      {active && (
        <View style={{ width: "100%", maxWidth: 470, alignSelf: "center" }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <Pressable
              accessibilityLabel="Previous month"
              style={s.nav}
              onPress={() => setMonth(iso(dateAt(0)).slice(0, 7))}
            >
              <ChevronLeft color={ink} />
            </Pressable>
            <Text style={s.text}>
              {first.toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" })}
            </Text>
            <Pressable
              accessibilityLabel="Next month"
              style={s.nav}
              onPress={() => setMonth(iso(dateAt(32)).slice(0, 7))}
            >
              <ChevronRight color={ink} />
            </Pressable>
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
            {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => (
              <Text key={d} style={[s.cell, s.text]}>
                {d}
              </Text>
            ))}
            {Array.from({ length: first.getUTCDay() }, (_, i) => (
              <View key={i} style={s.cell} />
            ))}
            {Array.from({ length: count }, (_, i) => {
              const day = iso(dateAt(i + 1)),
                selected = day === start || day === end;
              return (
                <Pressable
                  key={day}
                  accessibilityLabel={day}
                  accessibilityState={{ selected }} aria-pressed={selected}
                  disabled={active === "End" && validDate(start) && day < start}
                  style={[
                    s.cell,
                    { minWidth: 0 },
                    day >= start && day <= end && { backgroundColor: "#dcece4" },
                    selected && { backgroundColor: "#176354", borderRadius: 12 },
                  ]}
                  onPress={() => {
                    if (active === "Start") {
                      onChange(day, !validDate(end) || day > end ? day : end);
                      setActive("End");
                    } else {
                      onChange(validDate(start) ? start : day, day);
                      setActive(null);
                    }
                  }}
                >
                  <Text style={[s.text, selected && { color: "white" }]}>{i + 1}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}
    </View>
  );
}
const s = StyleSheet.create({
  field: {
    borderWidth: 1,
    borderColor: G.edge,
    backgroundColor: G.surface,
    borderRadius: 10,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  text: { color: ink, fontSize: 14, fontFamily: "PlusJakartaSans_500Medium" },
  cell: {
    width: "14.28%",
    minWidth: 0,
    textAlign: "center",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 6,
  },
  nav: { alignItems: "center", justifyContent: "center" },
});
