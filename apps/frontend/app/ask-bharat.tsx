import { useRef, useState } from "react";
import { Keyboard, Linking, View, type ScrollView, type TextInput as Input } from "react-native";
import { useLocalSearchParams } from "expo-router";
import type { AskBharatAnswer } from "@aaroh/shared";
import { TextInput } from "../components/common/EditorialControls";
import JourneyScreen, { Action, guideStyles as s } from "../components/common/JourneyScreen";
import Text from "../components/common/ReadableText";
import TranslateAction from "../components/common/TranslateAction";
import { GUIDE as G } from "../constants/colors";
import { askBharat } from "../services/endpoints/askBharat";

const examples = ["What is Teej?", "What is Kalbelia?", "Why does Teej matter in Jaipur?", "When was Teej in Jaipur in 2026?"];
const input = { fontSize: 16, paddingVertical: 12, minHeight: 48 };

export default function AskBharatScreen() {
  const params = useLocalSearchParams<{ city?: string; place?: string }>();
  const [city, setCity] = useState(params.city || "Jaipur");
  const [place, setPlace] = useState(params.place || "");
  const [context, setContext] = useState(!!params.place);
  const [more, setMore] = useState(false);
  const [question, setQuestion] = useState(examples[0]);
  const [answer, setAnswer] = useState<AskBharatAnswer | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [linkError, setLinkError] = useState("");
  const sending = useRef(false);
  const scroll = useRef<ScrollView>(null);
  const field = useRef<Input>(null);
  const clear = () => { setAnswer(null); setFailed(false); setLinkError(""); };
  async function send() {
    if (sending.current || !question.trim() || !city.trim()) return;
    Keyboard.dismiss();
    sending.current = true;
    setBusy(true);
    clear();
    try {
      setAnswer(await askBharat({ question: question.trim(), city: city.trim(),
        ...(context && place.trim() ? { place: place.trim() } : {}), language: "en" }));
    } catch { setFailed(true); }
    finally { sending.current = false; setBusy(false); }
  }

  return <JourneyScreen light title="Ask Bharat" scrollRef={scroll}
    intro="Ask about Teej or Kalbelia in Rajasthan, in English.">
    <View style={s.group}>
      <Text style={s.body}>City or region</Text>
      <TextInput accessibilityLabel="Current city or region" value={city} maxLength={100} editable={!busy}
        onChangeText={v => { setCity(v); clear(); }} style={input} />
      <Action title={context ? "Remove context" : "Add context (optional)"} disabled={busy}
        onPress={() => { setContext(!context); clear(); }} />
      {context && <>
        <Text style={s.body}>Place or tradition</Text>
        <TextInput accessibilityLabel="Current place or tradition (optional)" value={place} maxLength={120} editable={!busy}
          onChangeText={v => { setPlace(v); clear(); }} style={input} />
      </>}
      <Text style={s.body}>Your question</Text>
      <TextInput ref={field} accessibilityLabel="Cultural question" value={question} editable={!busy}
        onChangeText={v => { setQuestion(v); clear(); }} multiline maxLength={600}
        style={[input, { minHeight: 80, textAlignVertical: "top" }]} placeholder="Ask about a tradition" />
      <Action title="Ask" variant="primary" loading={busy} disabled={!question.trim() || !city.trim()} onPress={send} />
    </View>
    {(failed || answer) && <View accessibilityLiveRegion="polite" style={[s.group, { padding: 16, backgroundColor: G.surface, borderRadius: 16 }]}
      onLayout={event => {
        const y = event.nativeEvent.layout.y;
        requestAnimationFrame(() => scroll.current?.scrollTo({ y: y - 12, animated: false }));
      }}>
      {failed && <>
        <Text style={s.body}>Ask Bharat is unavailable. Your question is saved here.</Text>
        <Action title="Try again" onPress={send} />
      </>}
      {answer && <>
        <Text accessibilityRole="header" style={[s.heading, answer.status === "conflict" && { color: G.warning }]}>
          {answer.status === "answered" ? "Reviewed answer" : answer.status === "conflict" ? "Dates disagree" : "No reviewed answer"}
        </Text>
        <Text style={s.body}>{answer.question}</Text>
        <Text style={s.secondary}>{[answer.context.city, answer.context.place].filter(Boolean).join(" · ")}</Text>
        {answer.status === "conflict" && <Text style={s.body}>{answer.message}</Text>}
        {!answer.facts.length && <Text style={s.body}>The sources don’t cover this question here. Try asking about Teej or Kalbelia in Jaipur or Rajasthan in English.</Text>}
        {!!answer.facts.length && <Text style={s.heading}>What the sources say</Text>}
        {answer.facts.map((fact, i) => <View key={i} style={s.group}>
          <Text selectable style={s.body}>{fact.text}</Text>
          {answer.citations.filter(source => fact.citationIds.includes(source.id) &&
            !answer.facts.slice(i + 1).some(other => other.citationIds.includes(source.id))).map(source =>
            <View key={source.id} style={{ gap: 4 }}>
              <Action title={`${source.publisher} · ${source.section} ↗`} onPress={() => {
                setLinkError("");
                void Linking.openURL(source.url).catch(() => setLinkError(source.id));
              }} />
              <Text style={s.secondary}>{source.title} · Reviewed {source.reviewedAt}</Text>
              {!!source.accessNote && <Text style={s.secondary}>{source.accessNote}</Text>}
              {linkError === source.id && <Text selectable style={s.body}>Couldn’t open the source. Copy this address to your browser. {source.url}</Text>}
            </View>)}
        </View>)}
        {!!answer.explanation && <>
          <Text style={s.heading}>Interpretation</Text>
          <Text style={s.body}>{answer.explanation}</Text>
        </>}
        {!!answer.facts.length && <TranslateAction text={[answer.message, ...answer.facts.map(fact => fact.text), answer.explanation].filter(Boolean).join(" ")} />}
      </>}
    </View>}
    <View style={s.group}>
      <Text style={s.heading}>Try a question</Text>
      {examples.slice(0, more ? examples.length : 2).map(example =>
        <Action key={example} title={example} disabled={busy} onPress={() => {
          setQuestion(example); clear(); field.current?.focus();
        }} />)}
      <Action title={more ? "Show less" : "More"} onPress={() => setMore(!more)} />
    </View>
  </JourneyScreen>;
}
