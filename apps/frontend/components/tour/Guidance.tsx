import { useIsFocused } from "@react-navigation/native";
import { router, usePathname } from "expo-router";
import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { AccessibilityInfo, Keyboard, ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CheckCircle2, Circle } from "lucide-react-native";
import { EDITORIAL, GUIDE as G } from "../../constants/colors";
import { typeStyles } from "../../constants/typography";
import { steps, type Task } from "../../lib/tour";
import { Pressable } from "../common/EditorialControls";
import Text from "../common/ReadableText";
import Button from "../common/Button";
import { useTour } from "./TourProvider";

function Link({ title, press }: { title: string; press: () => void }) {
  return <Pressable style={s.link} onPress={press}><Text style={s.action}>{title}</Text></Pressable>;
}

function TourPrompt({ tab, missing }: { tab?: boolean; missing?: boolean }) {
  const { step, store } = useTour();
  const message = step && (missing ? "This shortcut isn’t visible. Open the feature directly." :
    tab ? `Tap the ${step.area} tab.` : step.hint);
  const label = step && `Step ${steps.indexOf(step) + 1} of 4 · ${step.title}`;
  useEffect(() => {
    if (message) AccessibilityInfo.announceForAccessibility(`${label}. ${message}`);
  }, [label, message]);
  if (!step) return null;
  return (
    <View style={s.prompt}>
      <Text style={s.action}>{label}</Text>
      <Text style={s.body}>{message}</Text>
      <View style={s.links}>
        {missing && <Link title="Open feature" press={() => router.push(step.route)} />}
        <Link title="Skip step" press={store.skip} />
        <Link title="Pause" press={() => store.stop(true)} />
        <Link title="End tour" press={() => store.stop()} />
      </View>
    </View>
  );
}

export function TourAnchor({ id, scroll, children }: {
  id: Task; scroll: RefObject<ScrollView | null>; children: ReactNode;
}) {
  const { step, store } = useTour();
  const focused = useIsFocused();
  const show = focused && step?.id === id;
  const box = useRef<View>(null);
  const { width, height, fontScale } = useWindowDimensions();
  const reveal = useCallback(() => {
    if (!show) return;
    requestAnimationFrame(() => {
      const parent = scroll.current;
      const content = parent?.getInnerViewNode();
      if (!parent || !content) return;
      box.current?.measureLayout(content, (_, top, w, h) => {
        if (!w || !h || !box.current) return;
        parent.scrollTo({ y: Math.max(0, top - 12), animated: false });
        store.mount(id);
      }, () => {});
    });
  }, [show, scroll, store, id]);
  useEffect(() => {
    if (!show) return;
    reveal();
    const listeners = [Keyboard.addListener("keyboardDidShow", reveal), Keyboard.addListener("keyboardDidHide", reveal)];
    return () => { listeners.forEach(item => item.remove()); store.mount(null); };
  }, [reveal, show, store, width, height, fontScale]);
  return <View ref={box} collapsable={false} onLayout={reveal}>
    <View style={[show && s.highlight, show && id === "passport" && { backgroundColor: EDITORIAL.ink, borderColor: G.accent }]}>{children}</View>
    {show && <TourPrompt />}
  </View>;
}

export function TourTabPrompt({ route }: { route: string }) {
  const { step, mounted } = useTour();
  const [failed, setFailed] = useState<Task | null>(null);
  const focused = useIsFocused();
  const { height } = useWindowDimensions();
  useEffect(() => {
    setFailed(null);
    if (!focused || !step || route !== step.tab || mounted === step.id) return;
    const timer = setTimeout(() => setFailed(step.id), 1800);
    return () => clearTimeout(timer);
  }, [focused, step, route, mounted]);
  if (!focused || !step || (route === step.tab && failed !== step.id)) return null;
  return <ScrollView style={{ flexGrow: 0, maxHeight: height * 0.38 }}>
    <TourPrompt tab missing={route === step.tab} />
  </ScrollView>;
}

export function TourReturn() {
  const path = usePathname();
  const { step, store } = useTour();
  const insets = useSafeAreaInsets();
  if (!step || path === step.route || !["/search", "/state-selector", "/passport"].includes(path)) return null;
  return <View style={[s.links, { backgroundColor: G.surface, paddingBottom: insets.bottom }]}>
    <Link title="Continue tour" press={() => router.canGoBack() ? router.back() : router.replace("/(tabs)")} />
    <Link title="End tour" press={() => store.stop()} />
  </View>;
}

export function GetStartedCard({ guide = false }: { guide?: boolean }) {
  const { progress, ready, error, store, active } = useTour();
  const [expanded, setExpanded] = useState(false);
  const count = progress.completed.length;
  const next = steps.find(item => !progress.completed.includes(item.id));
  if (!ready || (!guide && (progress.hidden || active))) return null;
  function begin(replay: boolean) {
    const id = replay ? "search" : progress.paused ?? next?.id ?? "search";
    store.start(id, replay);
    if (guide) router.dismissTo("/(tabs)");
  }
  return (
    <View style={s.card}>
      <View style={s.links}>
        <Text accessibilityRole="header" style={s.title}>{count === 4 ? "All set" : "Get started"} · {count}/4</Text>
        {!guide && <Link title="Hide" press={() => store.hide(true)} />}
      </View>
      <View accessibilityRole="progressbar" accessibilityLabel="Features visited"
        accessibilityValue={{ min: 0, now: count, max: 4 }} style={s.track}>
        <View style={{ width: `${count * 25}%`, height: 8, backgroundColor: G.action }} />
      </View>
      {error && <Text accessibilityRole="alert" style={s.body}>Progress may not be saved on this device.</Text>}
      {(next || guide || progress.paused) && <>
        {next && <Text style={s.body}>Next · {steps.find(item => item.id === progress.paused)?.title ?? next.title}</Text>}
        {(expanded || guide) && steps.map(item => {
          const done = progress.completed.includes(item.id);
          const Icon = done ? CheckCircle2 : Circle;
          return <Pressable key={item.id} style={s.item} onPress={() => router.push(item.route)} accessibilityLabel={item.title + (done ? ", visited" : ", not visited")}>
            <Icon color={done ? G.success : G.secondary} size={20} />
            <Text style={s.body}>{item.title}</Text>
          </Pressable>;
        })}
        <View style={s.links}>
          {(next || progress.paused) && <Button variant="secondary" title={progress.paused ? "Resume tour" : "Start tour"} onPress={() => begin(false)} />}
          {guide ? <Link title="Replay tour" press={() => begin(true)} /> :
            <Link title={expanded ? "Show less" : "Checklist"} press={() => setExpanded(!expanded)} />}
          {guide && progress.hidden && <Link title="Show on Home" press={() => store.hide(false)} />}
        </View>
      </>}
    </View>
  );
}

const s = StyleSheet.create({
  card: { padding: 16, borderRadius: 16, backgroundColor: G.surface, gap: 12 },
  prompt: { padding: 12, backgroundColor: G.subtle, gap: 4, borderRadius: 12 },
  title: { ...typeStyles.section, color: G.text, flexShrink: 1 },
  action: { ...typeStyles.action, color: G.action },
  body: { ...typeStyles.body, color: G.text, flexShrink: 1 },
  links: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8 },
  item: { flexDirection: "row", alignItems: "center", gap: 12 },
  link: { justifyContent: "center", paddingHorizontal: 4, maxWidth: "100%" },
  track: { height: 8, borderRadius: 4, overflow: "hidden", backgroundColor: G.line },
  highlight: { borderWidth: 3, borderRadius: 18, borderColor: G.action, padding: 4, backgroundColor: G.surface },
});
