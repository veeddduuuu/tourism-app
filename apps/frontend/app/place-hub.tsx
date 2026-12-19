import { useRef, useState } from "react";
import { ActivityIndicator, Image, Keyboard, StyleSheet, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Pressable, TextInput } from "../components/common/EditorialControls";
import JourneyScreen, { Action, QueryFeedback, guideStyles as s } from "../components/common/JourneyScreen";
import Text from "../components/common/ReadableText";
import TranslateAction from "../components/common/TranslateAction";
import StoryCard from "../components/common/StoryCard";
import PlaceCarousel from "../components/common/PlaceCarousel";
import PressableScale from "../components/common/PressableScale";
import { GUIDE as G } from "../constants/colors";
import { typeStyles } from "../constants/typography";
import { useApiQuery } from "../hooks/useApiQuery";
import { generateTryOn, getPlaceHub, getPlaces, sendPlaceChat, type ClothingOutfit, type PlaceChatMessage } from "../services/endpoints";

const tabs = { explore: "Nearby", story: "Story", food: "Food", chat: "Sthanik Gyaan", wear: "Attire" };
type Tab = keyof typeof tabs;

export default function PlaceHubScreen() {
  const params = useLocalSearchParams<{ tab?: string; city?: string; place?: string; destination?: string; date?: string }>();
  const city = params.city?.trim();
  const destination = params.destination?.trim();
  const place = params.place?.trim();
  const [tab, setTab] = useState<Tab>(() => (Object.keys(tabs) as Tab[]).find(key => key === params.tab) ?? "explore");
  const query = { city: city || destination || "India", place: place || undefined, destination: destination || undefined, date: params.date?.trim() || undefined };
  const result = useApiQuery(signal => getPlaceHub(query, signal), [city, place, destination, params.date]);
  const hub = result.data;
  const catalog = useApiQuery(signal => city ? getPlaces({ city, limit: 12 }, signal) : Promise.resolve(null), [city]);
  const nearby = (catalog.data?.items ?? []).filter(item => item.name.toLowerCase() !== place?.toLowerCase());
  const sights = nearby.length ? nearby : hub?.relatedPlaces ?? [];
  const title = place || hub?.resolved.cityName || city || destination || "Local guide";
  const subtitle = [hub?.resolved.cityName || city, hub?.resolved.stateName || destination]
    .filter((item, i, all) => item && item !== title && all.indexOf(item) === i).join(" · ");
  const translationContext = [title, subtitle].filter(Boolean).join(", ").slice(0, 200);
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState<PlaceChatMessage[]>([]);
  const [failed, setFailed] = useState(false);
  const [sending, setSending] = useState(false);
  const pending = useRef(false);
  function edit(text: string) { setFailed(false); setDraft(text); }

  async function send() {
    if (!draft.trim() || pending.current) return;
    pending.current = true;
    Keyboard.dismiss();
    setSending(true);
    setFailed(false);
    const next: PlaceChatMessage[] = [...messages, { role: "user", content: draft.trim() }];
    try {
      const { reply } = await sendPlaceChat({ ...query, messages: next });
      if (!reply?.trim()) throw new Error();
      setMessages([...next, { role: "assistant", content: reply }]);
      setDraft("");
    } catch { setFailed(true); }
    finally { setSending(false); pending.current = false; }
  }

  return <JourneyScreen light title={title} intro={subtitle} parent="/states">
    <Action title="Translate for this visit" onPress={() =>
      router.push({ pathname: "/(tabs)/translate", params: { context: translationContext } })
    } />
    <View style={s.row} accessibilityRole="tablist">
      {(Object.keys(tabs) as Tab[]).map(key => <Pressable key={key} accessibilityRole="tab"
        accessibilityState={{ selected: tab === key }} aria-selected={tab === key}
        onPress={() => setTab(key)} style={[styles.chip, tab === key && { backgroundColor: G.action }]}>
        <Text style={[styles.chipText, tab === key && { color: G.inverse }]}>{tabs[key]}</Text>
      </Pressable>)}
    </View>
    {tab === "chat" ? <View style={s.group}>
      <Text style={s.heading}>Ask about {title}</Text>
      <Text style={s.body}>Sthanik Gyaan uses AI. Check important details with the venue.</Text>
      {messages.map((m, i) => <View key={i} style={styles.card}>
        <Text style={s.secondary}>{m.role === "assistant" ? "AI guide" : "Your question"}</Text>
        <Text selectable style={s.body}>{m.content}</Text>
        {m.role === "assistant" && <TranslateAction text={m.content} context={translationContext} />}
      </View>)}
      <Action title="Local food" disabled={sending} onPress={() => edit(`What local food should I try near ${title}?`)} />
      <Action title="Local customs" disabled={sending} onPress={() => edit(`What customs should I respect at ${title}?`)} />
      <Text style={s.body}>Your question</Text>
      <TextInput multiline accessibilityLabel="Local question" editable={!sending} value={draft} onChangeText={edit}
        style={{ fontSize: 16, minHeight: 88, paddingVertical: 12, textAlignVertical: "top" }} />
      {failed && <Text accessibilityRole="alert" style={s.body}>The AI guide couldn’t answer. Your question is still here.</Text>}
      <Action title={failed ? "Try again" : "Send"} loading={sending} disabled={!draft.trim()} onPress={send} variant="primary" />
      <Action title="Ask Bharat · Reviewed sources on Teej and Kalbelia" onPress={() => router.push("/ask-bharat")} />
    </View> : tab === "explore" ? <>
      <PlaceCarousel light allStops title="Places nearby" places={sights.map(p => ({ ...p, images: p.images ?? [] }))} />
      <QueryFeedback loading={result.loading || (!sights.length && catalog.loading)}
        error={result.error || (!sights.length && catalog.error)}
        retry={() => { if (result.error) result.refetch(); if (catalog.error) catalog.refetch(); }}
        empty={!sights.length ? "No nearby sights found. Search for another place." : undefined} />
      {!sights.length && !catalog.loading && <Action title="Search India" onPress={() => router.push("/search")} />}
      {!!hub?.history.length && <Text style={s.heading}>Local history</Text>}
      {hub?.history.map(item => <View key={item.id} style={styles.card}>
        <Text style={s.secondary}>{[item.year, item.era, item.placeName].filter(Boolean).join(" · ")}</Text>
        <Text style={s.heading}>{item.eventTitle}</Text>
        {!!item.description && <Text style={s.body}>{item.description}</Text>}
        <Action title="Read history" onPress={() => router.push(`/history/${item.id}`)} />
      </View>)}
      {!!hub?.festivals.length && <Text style={s.heading}>Festivals</Text>}
      {hub?.festivals.map(item => <View key={item.id} style={styles.card}>
        <Text style={s.secondary}>{[item.isNational ? "National" : item.stateName,
          item.month && new Date(2000, item.month - 1).toLocaleString("en-IN", { month: "long" })].filter(Boolean).join(" · ")}</Text>
        <Text style={s.heading}>{item.name}</Text>
        {!!item.description && <Text style={s.body}>{item.description}</Text>}
        <Action title="Festival guide" onPress={() => router.push(`/festival/${item.id}`)} />
      </View>)}
    </> : <>
      <QueryFeedback loading={result.loading} error={result.error} retry={result.refetch} />
      {hub && tab === "story" && (hub.story?.narration ? <>
        <Text style={s.heading}>{hub.story.title}</Text>
        <StoryCard story={hub.story} />
      </> : <Text style={s.body}>No story is available for this place yet.</Text>)}
      {hub && tab === "food" && (hub.foods.length ? hub.foods.map(food => <View style={styles.card} key={food.id}>
        {!!food.imageUrl && <View style={{ width: "100%", aspectRatio: 4 / 3, borderRadius: 16, overflow: "hidden" }}>
          <Image source={{ uri: food.imageUrl }} accessibilityLabel={food.name} resizeMode="cover" style={{ width: "100%", height: "100%" }} />
        </View>}
        <Text style={s.secondary}>{[food.stateName, food.category].filter(Boolean).join(" · ")}</Text>
        <Text style={s.heading}>{food.name}</Text>
        {!!food.description && <Text style={s.body}>{food.description}</Text>}
        <Action title="View dish" onPress={() => router.push(`/food/${food.id}`)} />
      </View>) : <Text style={s.body}>No dishes available for this region yet.</Text>)}
      {hub && tab === "wear" && <TryOnTab accent={G.action} outfits={hub.outfits} city={query.city} destination={destination} />}
    </>}
  </JourneyScreen>;
}

const styles = StyleSheet.create({
  card: { padding: 16, gap: 12, borderRadius: 16, backgroundColor: G.surface, borderWidth: 1, borderColor: G.line },
  chip: { maxWidth: "100%", padding: 12, justifyContent: "center", borderRadius: 14, borderWidth: 1, borderColor: G.edge },
  chipText: { ...typeStyles.action, color: G.action, flexShrink: 1 },
});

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
    } catch {
      setErr("The illustration couldn’t load. Choose the outfit to try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={s.group}>
      <Text style={s.heading}>Traditional clothes · concept illustration</Text>
      <Text style={s.body}>
        Choose a regional outfit for an optional AI concept illustration of a fictional traveller. This does not use your photo, open a camera, simulate fit or provide live AR.
      </Text>
      <PressableScale style={styles.card} onPress={() => router.push("/feature/wardrobe")}>
        <Text style={s.heading}>Explore colours and patterns in the wardrobe →</Text>
      </PressableScale>
      <View style={s.row}>
        {(["anyone", "women", "men"] as const).map((g) => (
          <Pressable
            key={g}
            style={[styles.chip, gender === g && { backgroundColor: G.subtle, borderColor: G.subtle }]}
            disabled={busy} accessibilityState={{ selected: gender === g }} onPress={() => { setGender(g); setImageUrl(null); }}
          >
            <Text style={styles.chipText}>{g}</Text>
          </Pressable>
        ))}
      </View>
      {outfits.map((o) => (
        <PressableScale
          key={o.id}
          style={[styles.card, selected === o.id && { borderColor: accent }]}
          disabled={busy} accessibilityLabel={`Generate an illustration of ${o.name}`} onPress={() => run(o.id)}
        >
          <Text style={s.heading}>{o.name}</Text>
          <Text style={s.secondary}>
            {o.region} · {o.gender}
          </Text>
          <Text style={s.body}>{o.description}</Text>
        </PressableScale>
      ))}
      {busy ? <ActivityIndicator color={accent} style={{ marginTop: 16 }} /> : null}
      {err ? <Text style={s.body}>{err}</Text> : null}
      {imageUrl ? (
        <View><Text style={s.body}>External AI illustration · fictional person · not a try-on</Text><Image source={{ uri: imageUrl }} style={{ width: "100%", aspectRatio: 3 / 4 }} resizeMode="cover" onError={() => {setImageUrl(null);setErr("The illustration provider could not load this image. Outfit descriptions remain available.");}} /></View>
      ) : null}
    </View>
  );
}
