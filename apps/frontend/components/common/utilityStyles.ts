import { StyleSheet } from "react-native";
import { desk } from "../trip/PlanningDesk";
import { GUIDE as G } from "../../constants/colors";
export const utilityStyles = StyleSheet.create({
  panel: desk.surface,
  input: desk.input,
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  muted: desk.note,
  heading: { ...desk.label, fontSize: 19, lineHeight: 26 },
  tag: { ...desk.label, color: G.action },
});
