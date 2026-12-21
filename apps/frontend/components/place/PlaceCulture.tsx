import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Keyboard, StyleSheet, View } from "react-native";
import { router } from "expo-router";
import { Pressable, TextInput } from "../common/EditorialControls";
import { Action, guideStyles as s } from "../common/JourneyScreen";
import Text from "../common/ReadableText";
import TranslateAction from "../common/TranslateAction";
import { GUIDE as G } from "../../constants/colors";
import { typeStyles } from "../../constants/typography";
import { sendPlaceChat, type PlaceChatMessage } from "../../services/endpoints";

type GuideQuery = Parameters<typeof sendPlaceChat>[0];
type Context = Omit<GuideQuery, "messages">;

export const guideCard = { padding: 16, gap: 10, borderRadius: 16, backgroundColor: G.surface, borderWidth: 1, borderColor: G.line };

export function PlaceConversation({ active, title, query, confirmLocation }: {
  active: boolean;
  title: string;
  query: Context;
  confirmLocation: (signal: AbortSignal) => Promise<boolean>;
}) {
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState<PlaceChatMessage[]>([]);
  const [failed, setFailed] = useState(false);
  const [unmatched, setUnmatched] = useState(false);
  const verified = useRef(false);
  const [sending, setSending] = useState(false);
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);

  function edit(text: string) { setFailed(false); setDraft(text); }

  async function send() {
    if (!draft.trim() || pending.current || unmatched) return;
    const controller = new AbortController();
    pending.current = controller;
    Keyboard.dismiss();
    setSending(true);
    setFailed(false);
    const question: PlaceChatMessage = { role: "user", content: draft.trim() };
    const next = [...messages.slice(-10), question];
    try {
      if (!verified.current) verified.current = await confirmLocation(controller.signal);
      if (controller.signal.aborted) return;
      if (!verified.current) {
        setUnmatched(true);
        return;
      }
      const { reply } = await sendPlaceChat({ ...query, messages: next }, controller.signal);
      if (!reply?.trim()) throw new Error("Empty guide reply");
      if (!controller.signal.aborted) {
        setMessages([...messages, question, { role: "assistant", content: reply }]);
        setDraft("");
      }
    } catch {
      if (!controller.signal.aborted) setFailed(true);
    } finally {
      pending.current = null;
      if (!controller.signal.aborted) setSending(false);
    }
  }

  if (!active) return null;
  return <View style={s.group}>
    <Text accessibilityRole="header" style={s.heading}>Ask about {title}</Text>
    <Text style={s.body}>Sthanik Gyaan uses AI. Confirm visit details with the venue.</Text>
    {messages.map((message, i) => <View key={i} style={guideCard}>
      <Text style={s.secondary}>{message.role === "assistant" ? "AI guide" : "Your question"}</Text>
      <Text selectable style={s.body}>{message.content}</Text>
      {message.role === "assistant" && <TranslateAction text={message.content} context={[...new Set([title, query.city, query.destination].filter(Boolean))].join(", ").slice(0, 200)} />}
    </View>)}
    <View style={s.row}>
      <Action title="Local food" disabled={sending} onPress={() => edit(`What local food should I try near ${title}?`)} />
      <Action title="Local customs" disabled={sending} onPress={() => edit(`What customs should I respect at ${title}?`)} />
    </View>
    <Text style={s.body}>Your question</Text>
    <TextInput multiline accessibilityLabel="Local question" editable={!sending} value={draft} onChangeText={edit}
      maxLength={4000} style={{ fontSize: 16, minHeight: 88, paddingVertical: 12, textAlignVertical: "top" }} />
    {unmatched && <Text accessibilityRole="alert" style={s.body}>
      The AI guide could not distinguish this location. Your question is still here.
    </Text>}
    {failed && <Text accessibilityRole="alert" style={s.body}>The AI guide couldn’t answer. Your question is still here.</Text>}
    <Action title={failed ? "Try again" : "Send"} loading={sending} disabled={!draft.trim() || unmatched} onPress={send} variant="primary" />
    <Action title="Ask Bharat · Reviewed sources" onPress={() => router.push({
      pathname: "/ask-bharat",
      params: {
        city: query.city,
        ...(query.place ? { place: query.place } : {}),
        ...(query.date ? { date: query.date } : {}),
      },
    })} />
  </View>;
}

const styles = StyleSheet.create({
  chip: { maxWidth: "100%", padding: 12, justifyContent: "center", borderRadius: 14, borderWidth: 1, borderColor: G.edge },
  chipText: { ...typeStyles.action, color: G.action, flexShrink: 1 },
});
