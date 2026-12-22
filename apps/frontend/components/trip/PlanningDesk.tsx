import { useAppLanguage } from "../../providers/AppLanguageProvider";
import { type ReactNode, type RefObject } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, useWindowDimensions, View, type TextStyle } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router } from "expo-router";
import { useIsFocused } from "@react-navigation/native";
import { StatusBar } from "expo-status-bar";
import { ArrowLeft, ArrowRight } from "lucide-react-native";
import { GUIDE as G } from "../../constants/colors";
import { typeStyles } from "../../constants/typography";
import { Pressable } from "../common/EditorialControls";
import Text from "../common/ReadableText";
import { useSuvidha } from "../../stores/suvidhaStore";

export function DeskButton({ title, onPress, disabled, quiet }: {
  title: string; onPress: () => void; disabled?: boolean; quiet?: boolean;
}) {
  const color = quiet ? G.action : G.inverse;
  return (
    <Pressable accessibilityLabel={title} disabled={disabled} onPress={onPress}
      style={[desk.button, quiet && { backgroundColor: G.surface, borderWidth: 1, borderColor: G.edge }]}>
      <Text style={[desk.label, { color, flexShrink: 1 }]}>{title}</Text>
      {!quiet && <ArrowRight size={20} color={color} />}
    </Pressable>
  );
}

export function PlanningDesk({
  title, heading, children, footer, steps, currentStep, onBack, scrollRef, scrollKey, toolbarAction, obscured = false,
}: {
  title: string; heading?: string; children: ReactNode; footer?: ReactNode; toolbarAction?: ReactNode; obscured?: boolean;
  steps?: readonly string[]; currentStep?: number; onBack?: () => void;
  scrollRef?: RefObject<ScrollView | null>; scrollKey?: number;
}) {
  const { t, direction } = useAppLanguage();
  const BackIcon = direction === "rtl" ? ArrowRight : ArrowLeft;
  const { width, fontScale } = useWindowDimensions();
  const { largeText } = useSuvidha();
  const wrapSteps = width / fontScale < 350 || (largeText && width < 400);
  const focused = useIsFocused();
  const wrapText = Platform.OS === "web" ? ({ overflowWrap: "anywhere" } as TextStyle) : undefined;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: G.canvas, direction }} aria-hidden={obscured}
      importantForAccessibility={obscured ? "no-hide-descendants" : "auto"} accessibilityElementsHidden={obscured}>
      {focused && !obscured && <StatusBar style="dark" />}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View style={desk.toolbar}>
          <View style={[desk.frame, desk.row]}>
            <Pressable accessibilityLabel={t("back")} style={desk.icon} onPress={onBack ??
              (() => router.canGoBack() ? router.back() : router.replace("/state-selector"))}>
              <BackIcon color={G.text} size={20} />
            </Pressable>
            <Text style={[desk.label, { flex: 1, minWidth: 0 }]}>{title}</Text>
            {toolbarAction}
          </View>
        </View>
        {steps && (
          <View style={[desk.frame, { flexDirection: "row", flexWrap: "wrap", gap: 4, paddingTop: 8, paddingHorizontal: width < 350 ? 8 : 16 }]}>
            {steps.map((step, i) => {
              const current = i === currentStep;
              return <View key={step} aria-current={current ? "step" : undefined}
                accessible accessibilityLabel={current ? step + ", current step" : step}
                style={[desk.step, wrapSteps && { flexBasis: "45%" }, current && { borderColor: G.action, backgroundColor: G.subtle }]}>
                <Text style={[desk.note, { textAlign: "center", maxWidth: "100%", color: current ? G.action : G.text }, wrapText]}>{step}</Text>
              </View>;
            })}
          </View>
        )}
        <ScrollView ref={scrollRef} key={scrollKey} keyboardShouldPersistTaps="handled"
          contentContainerStyle={[desk.frame, { paddingTop: 16, paddingBottom: 20, gap: 14 }]}>
          {heading && <Text accessibilityRole="header" style={desk.title}>{heading}</Text>}
          {children}
        </ScrollView>
        {footer && <View style={desk.toolbar}>
          <View style={[desk.frame, { paddingVertical: 8, gap: 6 }]}>{footer}</View>
        </View>}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export const desk = StyleSheet.create({
  frame: { width: "100%", maxWidth: 720, alignSelf: "center", paddingHorizontal: 16 },
  toolbar: { borderColor: G.line, borderBottomWidth: 1, borderTopWidth: 1 },
  title: { ...typeStyles.headline, color: G.text },
  label: { ...typeStyles.action, color: G.text, fontSize: 15 },
  text: { ...typeStyles.body, color: G.text },
  note: { ...typeStyles.secondary, color: G.secondary },
  input: { backgroundColor: G.surface, borderColor: G.edge, color: G.text, padding: 12, minHeight: 50, minWidth: 0 },
  button: { alignItems: "center", justifyContent: "center", minHeight: 52, borderRadius: 14,
    paddingHorizontal: 14, paddingVertical: 9, backgroundColor: G.action, flexDirection: "row", gap: 8 },
  row: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 56 },
  step: { flex: 1, minWidth: 0, borderBottomWidth: 2, borderColor: G.line, borderTopLeftRadius: 8,
    borderTopRightRadius: 8, paddingVertical: 5, alignItems: "center", justifyContent: "center" },
  icon: { alignItems: "center", justifyContent: "center" },
  surface: { backgroundColor: G.surface, borderWidth: 1, borderColor: G.line, borderRadius: 14, padding: 12, gap: 8 },
});
