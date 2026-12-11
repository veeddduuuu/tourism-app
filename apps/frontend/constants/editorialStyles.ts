import { StyleSheet } from "react-native";
import { EDITORIAL as E } from "./colors";
import { FONT_FAMILY as F } from "./typography";

export const editorialStyles = StyleSheet.create({
  title: { fontFamily: F.displayBold, fontWeight: "normal", letterSpacing: -0.35 },
  subtitle: { fontFamily: F.sans, lineHeight: 23 },
  raisedCard: {
    backgroundColor: E.panel, borderColor: E.border, borderWidth: 1,
    borderRadius: 18,
  },
  travelCard: {
    backgroundColor: E.panel, borderColor: E.border, borderWidth: 1,
    borderLeftColor: E.teal, borderLeftWidth: 4, borderRadius: 16,
  },
  cultureCard: {
    backgroundColor: E.panel, borderColor: E.border, borderWidth: 1,
    borderLeftColor: E.coral, borderLeftWidth: 4, borderRadius: 18,
  },
  topFrame: { borderBottomWidth: 2, borderBottomColor: E.marigold },
  register: { fontFamily: F.sansBold, letterSpacing: 0.2 },
});
