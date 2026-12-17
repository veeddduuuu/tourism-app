import React, { useState } from "react";
import { View, Text, StyleSheet } from "react-native";
import { Pressable } from "../common/EditorialControls";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react-native";

const ink = "#18234b";
const iso = (date: Date) => date.toISOString().slice(0, 10);
export const pretty = (day: string) =>
  new Date(day + "T12:00:00").toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
export default function TripCalendar({
  start,
  end,
  onChange,
}: {
  start: string;
  end: string;
  onChange: (a: string, b: string) => void;
}) {
  const [active, setActive] = useState<"Start" | "End" | null>(null);
  const [month, setMonth] = useState(start.slice(0, 7));
  const first = new Date(month + "-01T00:00:00Z");
  function dateAt(day: number) {
    return new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), day));
  }
  const count = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: "row", gap: 8 }}>
        {(["Start", "End"] as const).map((label) => {
          const date = label === "Start" ? start : end;
          return (
            <Pressable
              key={label}
              accessibilityLabel={label + " date"}
              accessibilityState={{ expanded: active === label }}
              style={[s.field, active === label && { borderColor: "#136b59" }]}
              onPress={() => {
                setMonth(date.slice(0, 7));
                setActive(active === label ? null : label);
              }}
            >
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <CalendarDays color="#12665B" size={16} />
                <Text style={s.text}>{label}</Text>
              </View>
              <Text style={[s.text, { fontFamily: "PlusJakartaSans_700Bold", fontSize: 15 }]}>
                {pretty(date)}
              </Text>
            </Pressable>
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
                  disabled={active === "End" && day < start}
                  style={[
                    s.cell,
                    day >= start && day <= end && { backgroundColor: "#dcece4" },
                    selected && { backgroundColor: "#176354", borderRadius: 12 },
                  ]}
                  onPress={() => {
                    if (active === "Start") {
                      onChange(day, day > end ? day : end);
                      setActive("End");
                    } else {
                      onChange(start, day);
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
    borderColor: "#918f82",
    backgroundColor: "#fffdf7",
    borderRadius: 10,
    padding: 12,
    flex: 1,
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
