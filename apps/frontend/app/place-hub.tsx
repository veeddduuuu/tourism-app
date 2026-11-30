import React, { useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";

import PressableScale from "../components/common/PressableScale";
import DeckSlideshow from "../components/common/DeckSlideshow";
import { FONT_FAMILY, FONT_SIZE } from "../constants/typography";
import {
  generateTryOn,
  getPlaceHub,
  sendPlaceChat,
  type ClothingOutfit,
  type PlaceChatMessage,
} from "../services/endpoints";
import { useApiQuery } from "../hooks/useApiQuery";
import { useAppStore } from "../stores/appStore";
import type {
  PlaceHub,
  PlaceHubFestival,
  PlaceHubFood,
  PlaceHubHistory,
  PlaceHubPlace,
} from "../services/contracts";

type Tab = "story" | "food" | "explore" | "chat" | "wear";

const TABS: { id: Tab; label: string }[] = [
  { id: "story", label: "Story" },
  { id: "food", label: "Food" },
  { id: "explore", label: "Explore" },
  { id: "chat", label: "Ask local" },
  { id: "wear", label: "Try on" },
];

const FALLBACK_FOOD =
  "https://images.unsplash.com/photo-1567188040759-fb8a883dc6d8?w=800";
const FALLBACK_PLACE =
  "https://images.unsplash.com/photo-1524492412937-b28074a5d7da?w=1200";

export default function PlaceHubScreen() {
  const params = useLocalSearchParams<{
    city?: string;
    place?: string;
    destination?: string;
    date?: string;
  }>();
  const guide = useAppStore((s) => s.guide);
  const accent = guide?.color ?? "#E8581A";

  const city = (params.city ?? "").trim();
  const place = (params.place ?? "").trim();
  const destination = (params.destination ?? "").trim();
  const date = (params.date ?? "").trim();

  const [tab, setTab] = useState<Tab>("story");

  const query = useMemo(
    () => ({
      city: city || destination || "India",
      place: place || undefined,
      destination: destination || undefined,
      date: date || undefined,
    }),
    [city, place, destination, date]
  );

  const { data: hub, loading, error, refetch } = useApiQuery(
    (signal) => getPlaceHub(query, signal),
    [query.city, query.place, query.destination, query.date]
  );

  const title = place || hub?.resolved.cityName || city || "This place";
  const subtitle = [hub?.resolved.cityName || city, hub?.resolved.stateName || destination]
    .filter(Boolean)
    .filter((v, i, arr) => arr.indexOf(v) === i)
    .join(" · ");

  return (
    <LinearGradient colors={["#04122A", "#0A2E5C", "#123E78"]} style={styles.fill}>
      <SafeAreaView style={styles.fill} edges={["top"]}>
        <View style={styles.header}>
          <PressableScale style={styles.backBtn} onPress={() => router.canGoBack() ? router.back() : router.replace("/states" as never)}>
            <Text style={styles.backText}>← Back</Text>
          </PressableScale>
          <Text style={styles.kicker}>PLACE HUB</Text>
          <Text style={styles.title} numberOfLines={2}>
            {title}
          </Text>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        </View>

        <View style={styles.tabBar}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.tabScroll}
            contentContainerStyle={styles.tabRow}
          >
            {TABS.map((t) => {
              const active = tab === t.id;
              return (
                <Pressable
                  key={t.id}
                  style={[
                    styles.chip,
                    active && { backgroundColor: accent, borderColor: accent },
                  ]}
                  onPress={() => setTab(t.id)}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {t.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator color={accent} size="large" />
            <Text style={styles.loadingText}>Opening {title}…</Text>
          </View>
        ) : error || !hub ? (
          <View style={styles.center}>
            <Text style={styles.errorText}>Couldn’t load this place.</Text>
            <Text style={styles.errorSub}>{error?.message ?? "Try again."}</Text>
            <PressableScale
              style={[styles.primaryBtn, { backgroundColor: accent }]}
              onPress={refetch}
            >
              <Text style={styles.primaryText}>Retry</Text>
            </PressableScale>
          </View>
        ) : (
          <KeyboardAvoidingView
            style={styles.fill}
            behavior={Platform.OS === "ios" ? "padding" : undefined}
          >
            {tab === "story" ? <StoryTab hubTitle={title} hub={hub} /> : null}
            {tab === "food" ? <FoodTab foods={hub.foods} /> : null}
            {tab === "explore" ? (
              <ExploreTab
                places={hub.relatedPlaces}
                history={hub.history}
                festivals={hub.festivals}
                city={query.city}
                destination={query.destination}
                date={query.date}
              />
            ) : null}
            {tab === "chat" ? (
              <ChatTab
                accent={accent}
                city={query.city}
                place={query.place}
                destination={query.destination}
                date={query.date}
                title={title}
              />
            ) : null}
            {tab === "wear" ? (
              <TryOnTab
                accent={accent}
                outfits={hub.outfits}
                city={query.city}
                destination={query.destination}
              />
            ) : null}
          </KeyboardAvoidingView>
        )}
      </SafeAreaView>
    </LinearGradient>
  );
}

function StoryTab({
  hub,
  hubTitle,
}: {
  hubTitle: string;
  hub: PlaceHub;
}) {
  const story = hub.story;
  return (
    <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
      <View style={styles.storyCard}>
        <LinearGradient
          colors={["rgba(232,88,26,0.22)", "rgba(4,18,42,0.2)"]}
          style={StyleSheet.absoluteFill}
        />
        <Text style={styles.sectionLabel}>Safarnama</Text>
        <Text style={styles.storyTitle}>{story?.title ?? `A story of ${hubTitle}`}</Text>
        {story?.monument ? (
          <Text style={styles.monument}>📍 {story.monument}</Text>
        ) : null}
        <Text style={styles.narration}>
          {story?.narration ??
            "We don’t have a narration cached yet. Ask the local guide in Chat for history and culture."}
        </Text>
        {story?.grounded === false && story.notice ? (
          <Text style={styles.storyNotice}>⚠️ {story.notice}</Text>
        ) : null}
        {story?.sources?.length ? (
          <Text style={styles.storySources}>
            Sources: {story.sources.map((s) => s.title).join(" · ")}
          </Text>
        ) : null}
      </View>
    </ScrollView>
  );
}

function FoodTab({ foods }: { foods: PlaceHubFood[] }) {
  const { height } = useWindowDimensions();
  const deckHeight = Math.min(420, Math.max(320, height - 260));
  if (foods.length === 0) {
    return (
      <View style={styles.center}>
        <Text style={styles.empty}>No catalog dishes for this region yet. Ask the local guide.</Text>
      </View>
    );
  }

  return (
    <View style={styles.deckWrap}>
      <Text style={styles.deckKicker}>Swipe the table</Text>
      <DeckSlideshow
        data={foods}
        height={deckHeight}
        autoPlayMs={5200}
        keyExtractor={(f) => f.id}
        renderSlide={(f) => (
          <View style={styles.mediaSlide}>
            <Image
              source={{ uri: f.imageUrl || FALLBACK_FOOD }}
              style={StyleSheet.absoluteFill}
            />
            <LinearGradient
              colors={["transparent", "rgba(4,18,42,0.55)", "rgba(4,18,42,0.96)"]}
              locations={[0.25, 0.58, 1]}
              style={StyleSheet.absoluteFill}
            />
            <View style={styles.slideCopy}>
              <Text style={styles.slideEyebrow}>
                {[f.category, f.stateName].filter(Boolean).join(" · ") || "Local plate"}
              </Text>
              <Text style={styles.slideTitle}>{f.name}</Text>
              {f.description ? (
                <Text style={styles.slideBody} numberOfLines={4}>
                  {f.description}
                </Text>
              ) : null}
            </View>
          </View>
        )}
      />
    </View>
  );
}

function ExploreTab({
  places,
  history,
  festivals,
  city,
  destination,
  date,
}: {
  places: PlaceHubPlace[];
  history: PlaceHubHistory[];
  festivals: PlaceHubFestival[];
  city: string;
  destination?: string;
  date?: string;
}) {
  const { height } = useWindowDimensions();
  const deckHeight = Math.min(440, Math.max(320, height - 260));
  const slides = useMemo(() => {
    const fromPlaces = places.map((p) => ({ kind: "place" as const, place: p }));
    const fromHistory = history.map((h) => ({ kind: "history" as const, event: h }));
    const fromFestivals = festivals.map((f) => ({ kind: "festival" as const, fest: f }));
    return [...fromPlaces, ...fromHistory, ...fromFestivals];
  }, [places, history, festivals]);

  if (slides.length === 0) {
    return (
      <View style={styles.center}>
        <Text style={styles.empty}>No mapped sights yet — try Ask local.</Text>
      </View>
    );
  }

  return (
    <View style={styles.deckWrap}>
      <Text style={styles.deckKicker}>Nearby stories</Text>
      <DeckSlideshow
        data={slides}
        height={deckHeight}
        keyExtractor={(s, i) =>
          s.kind === "place" ? s.place.id : s.kind === "history" ? s.event.id : s.fest.id + i
        }
        renderSlide={(s) => {
          if (s.kind === "place") {
            const p = s.place;
            return (
              <Pressable
                style={styles.mediaSlide}
                onPress={() =>
                  router.push({
                    pathname: "/place-hub",
                    params: {
                      city: p.cityName || city,
                      place: p.name,
                      destination: p.stateName || destination || "",
                      date: date || "",
                    },
                  })
                }
              >
                <Image
                  source={{
                    uri: (Array.isArray(p.images) && p.images[0]) || FALLBACK_PLACE,
                  }}
                  style={StyleSheet.absoluteFill}
                />
                <LinearGradient
                  colors={["transparent", "rgba(4,18,42,0.92)"]}
                  style={StyleSheet.absoluteFill}
                />
                <View style={styles.slideCopy}>
                  <Text style={styles.slideEyebrow}>
                    {[p.category, p.cityName, p.rating ? `★ ${p.rating}` : null]
                      .filter(Boolean)
                      .join(" · ")}
                  </Text>
                  <Text style={styles.slideTitle}>{p.name}</Text>
                  {p.historyBrief ? (
                    <Text style={styles.slideBody} numberOfLines={4}>
                      {p.historyBrief}
                    </Text>
                  ) : null}
                </View>
              </Pressable>
            );
          }

          if (s.kind === "history") {
            const h = s.event;
            return (
              <View style={[styles.mediaSlide, styles.plainSlide]}>
                <Text style={styles.slideEyebrow}>
                  {[h.year, h.era, h.placeName].filter(Boolean).join(" · ") || "History"}
                </Text>
                <Text style={styles.slideTitle}>{h.eventTitle}</Text>
                {h.description ? (
                  <Text style={styles.slideBody}>{h.description}</Text>
                ) : null}
              </View>
            );
          }

          const f = s.fest;
          return (
            <View style={[styles.mediaSlide, styles.plainSlide]}>
              <Text style={styles.slideEyebrow}>
                {[f.month ? `Month ${f.month}` : null, f.isNational ? "National" : f.stateName]
                  .filter(Boolean)
                  .join(" · ") || "Festival"}
              </Text>
              <Text style={styles.slideTitle}>{f.name}</Text>
              {f.description ? (
                <Text style={styles.slideBody}>{f.description}</Text>
              ) : null}
            </View>
          );
        }}
      />
    </View>
  );
}

function ChatTab({
  accent,
  city,
  place,
  destination,
  date,
  title,
}: {
  accent: string;
  city: string;
  place?: string;
  destination?: string;
  date?: string;
  title: string;
}) {
  const [messages, setMessages] = useState<PlaceChatMessage[]>([
    {
      role: "assistant",
      content: `Namaste — ask me anything about ${title}: history, food, what to wear, or nearby walks.`,
    },
  ]);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<ScrollView>(null);

  const send = async () => {
    const text = draft.trim();
    if (!text || sending) return;
    const next: PlaceChatMessage[] = [...messages, { role: "user", content: text }];
    setMessages(next);
    setDraft("");
    setSending(true);
    try {
      const { reply } = await sendPlaceChat({
        city,
        place,
        destination,
        date,
        messages: next.filter((m, i) => !(i === 0 && m.role === "assistant")),
      });
      setMessages([...next, { role: "assistant", content: reply }]);
    } catch (err) {
      setMessages([
        ...next,
        {
          role: "assistant",
          content:
            err instanceof Error
              ? `I couldn’t answer just now: ${err.message}`
              : "I couldn’t answer just now. Try again.",
        },
      ]);
    } finally {
      setSending(false);
      requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated: true }));
    }
  };

  return (
    <View style={styles.fill}>
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.chatBody}
        onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
      >
        {messages.map((m, i) => (
          <View
            key={i}
            style={[styles.bubble, m.role === "user" ? styles.bubbleUser : styles.bubbleAi]}
          >
            <Text style={styles.bubbleText}>{m.content}</Text>
          </View>
        ))}
        {sending ? <Text style={styles.meta}>Thinking…</Text> : null}
      </ScrollView>
      <View style={styles.composer}>
        <TextInput
          value={draft}
          onChangeText={setDraft}
          placeholder={`Ask about ${title}…`}
          placeholderTextColor="#7FB0E8"
          style={styles.input}
          multiline
        />
        <PressableScale
          style={[styles.sendBtn, { backgroundColor: accent }]}
          onPress={send}
          disabled={sending}
        >
          <Text style={styles.primaryText}>{sending ? "…" : "Send"}</Text>
        </PressableScale>
      </View>
    </View>
  );
}

function TryOnTab({
  accent,
  outfits,
  city,
  destination,
}: {
  accent: string;
  outfits: ClothingOutfit[];
  city: string;
  destination?: string;
}) {
  const [gender, setGender] = useState<"women" | "men" | "anyone">("anyone");
  const [selected, setSelected] = useState<string | null>(outfits[0]?.id ?? null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const run = async (outfitId: string) => {
    setSelected(outfitId);
    setImageUrl(null);
    setBusy(true);
    setErr(null);
    try {
      const result = await generateTryOn({
        city,
        destination,
        outfitId,
        gender,
      });
      setImageUrl(result.imageUrl);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Try-on failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
      <Text style={styles.sectionLabel}>Traditional clothes · concept illustration</Text>
      <Text style={styles.bodyText}>
        Choose a regional outfit for an optional AI concept illustration of a fictional traveller. This does not use your photo, open a camera, simulate fit or provide live AR.
      </Text>
      <View style={styles.genderRow}>
        {(["anyone", "women", "men"] as const).map((g) => (
          <Pressable
            key={g}
            style={[styles.chip, gender === g && { backgroundColor: accent, borderColor: accent }]}
            onPress={() => setGender(g)}
          >
            <Text style={[styles.chipText, gender === g && styles.chipTextActive]}>{g}</Text>
          </Pressable>
        ))}
      </View>
      {outfits.map((o) => (
        <PressableScale
          key={o.id}
          style={[styles.plainCard, selected === o.id && { borderColor: accent }]}
          onPress={() => run(o.id)}
        >
          <Text style={styles.cardTitle}>{o.name}</Text>
          <Text style={styles.meta}>
            {o.region} · {o.gender}
          </Text>
          <Text style={styles.bodyText}>{o.description}</Text>
        </PressableScale>
      ))}
      {busy ? <ActivityIndicator color={accent} style={{ marginTop: 16 }} /> : null}
      {err ? <Text style={styles.errorSub}>{err}</Text> : null}
      {imageUrl ? (
        <View><Text style={styles.bodyText}>External AI illustration · fictional person · not a try-on</Text><Image source={{ uri: imageUrl }} style={styles.tryOnImage} resizeMode="cover" onError={() => {setImageUrl(null);setErr("The illustration provider could not load this image. Outfit descriptions remain available.");}} /></View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  header: { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 4 },
  backBtn: { alignSelf: "flex-start", paddingVertical: 4 },
  backText: { color: "#DCEEFF", fontWeight: "700" },
  kicker: {
    color: "#7FB0E8",
    fontSize: 11,
    fontFamily: FONT_FAMILY.sansExtraBold,
    letterSpacing: 2,
    marginTop: 2,
  },
  title: {
    color: "white",
    fontSize: FONT_SIZE.title,
    fontFamily: FONT_FAMILY.displayBold,
    marginTop: 2,
  },
  subtitle: { color: "#C9DCF2", marginTop: 2, fontSize: 14 },

  tabBar: {
    flexGrow: 0,
    flexShrink: 0,
    height: 48,
    justifyContent: "center",
  },
  tabScroll: {
    flexGrow: 0,
    maxHeight: 48,
  },
  tabRow: {
    paddingHorizontal: 16,
    alignItems: "center",
    height: 48,
    gap: 8,
  },
  chip: {
    height: 34,
    paddingHorizontal: 14,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.16)",
    backgroundColor: "rgba(255,255,255,0.08)",
    justifyContent: "center",
    alignItems: "center",
  },
  chipText: {
    color: "#C9DCF2",
    fontWeight: "700",
    fontSize: 13,
    textTransform: "capitalize",
  },
  chipTextActive: { color: "white" },

  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  loadingText: { color: "white", marginTop: 16, fontWeight: "700" },
  errorText: { color: "white", fontWeight: "800", fontSize: 18, textAlign: "center" },
  errorSub: { color: "#9EC3EC", marginTop: 8, textAlign: "center" },
  body: { paddingHorizontal: 20, paddingBottom: 40 },
  sectionLabel: {
    color: "#FFD166",
    fontWeight: "800",
    letterSpacing: 0.4,
    marginBottom: 8,
  },
  cardTitle: { color: "white", fontSize: 18, fontWeight: "800" },
  monument: { color: "#9FD3FF", marginTop: 8, fontSize: 16 },
  narration: { color: "white", marginTop: 16, fontSize: 17, lineHeight: 30 },
  storyNotice: { color: "#FDE68A", marginTop: 14, fontSize: 13, lineHeight: 19 },
  storySources: { color: "#9EC3EC", marginTop: 12, fontSize: 12, lineHeight: 18 },
  empty: { color: "#9EC3EC", fontSize: 14, lineHeight: 21, textAlign: "center" },
  storyCard: {
    borderRadius: 24,
    overflow: "hidden",
    padding: 22,
    minHeight: 280,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    backgroundColor: "rgba(255,255,255,0.06)",
  },
  storyTitle: {
    color: "white",
    fontSize: 26,
    fontFamily: FONT_FAMILY.displayBold,
    lineHeight: 32,
  },
  deckWrap: { flex: 1, paddingTop: 8 },
  deckKicker: {
    color: "#7FB0E8",
    fontWeight: "800",
    letterSpacing: 1.2,
    fontSize: 11,
    textTransform: "uppercase",
    paddingHorizontal: 20,
    marginBottom: 10,
  },
  mediaSlide: {
    flex: 1,
    borderRadius: 24,
    overflow: "hidden",
    backgroundColor: "rgba(8,24,48,0.9)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
  },
  plainSlide: {
    padding: 22,
    justifyContent: "flex-end",
  },
  slideCopy: {
    flex: 1,
    justifyContent: "flex-end",
    padding: 20,
  },
  slideEyebrow: {
    color: "#FFD166",
    fontWeight: "800",
    fontSize: 12,
    letterSpacing: 0.6,
    marginBottom: 8,
  },
  slideTitle: {
    color: "white",
    fontSize: 26,
    fontFamily: FONT_FAMILY.displayBold,
    lineHeight: 32,
  },
  slideBody: {
    color: "#EAF3FF",
    marginTop: 10,
    fontSize: 14,
    lineHeight: 21,
  },
  plainCard: {
    marginBottom: 12,
    backgroundColor: "rgba(255,255,255,0.07)",
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
  },
  meta: { color: "#8FB6E6", marginTop: 4, fontSize: 13 },
  bodyText: { color: "#EAF3FF", marginTop: 8, fontSize: 14, lineHeight: 21 },
  chatBody: { paddingHorizontal: 20, paddingBottom: 12, gap: 10 },
  bubble: { maxWidth: "88%", borderRadius: 16, padding: 12 },
  bubbleAi: { alignSelf: "flex-start", backgroundColor: "rgba(255,255,255,0.1)" },
  bubbleUser: { alignSelf: "flex-end", backgroundColor: "rgba(232,88,26,0.35)" },
  bubbleText: { color: "white", fontSize: 15, lineHeight: 22 },
  composer: {
    flexDirection: "row",
    alignItems: "flex-end",
    padding: 12,
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.08)",
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 100,
    color: "white",
    backgroundColor: "rgba(255,255,255,0.08)",
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  sendBtn: { paddingHorizontal: 16, paddingVertical: 12, borderRadius: 16 },
  genderRow: { flexDirection: "row", flexWrap: "wrap", marginVertical: 10, gap: 8 },
  tryOnImage: {
    width: "100%",
    height: 420,
    borderRadius: 18,
    marginTop: 16,
    backgroundColor: "rgba(0,0,0,0.25)",
  },
  primaryBtn: { marginTop: 18, paddingVertical: 14, paddingHorizontal: 24, borderRadius: 28 },
  primaryText: { color: "white", fontWeight: "800" },
});
