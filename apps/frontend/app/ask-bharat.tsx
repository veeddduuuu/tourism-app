import TranslateAction from "../components/common/TranslateAction";
import { EDITORIAL } from "../constants/colors";
import React, { useRef, useState } from 'react';
import { Linking, Text, View } from 'react-native';
import { TextInput } from "../components/common/EditorialControls";
import { useLocalSearchParams } from 'expo-router';
import type { AskBharatAnswer } from '@aaroh/shared';
import JourneyScreen, { Action, journeyStyles as s } from '../components/common/JourneyScreen';
import { askBharat } from '../services/endpoints/askBharat';

const examples = ['Why does Teej matter in Jaipur?', 'Why is Kalbelia important in Rajasthan?', 'What were the Jaipur Teej dates in 2026?', 'What does a local resident think about Teej?'];
export default function AskBharatScreen() {
  const params = useLocalSearchParams<{ city?: string; place?: string }>();
  const [city, setCity] = useState(params.city || 'Jaipur');
  const [place, setPlace] = useState(params.place || '');
  const [question, setQuestion] = useState(examples[0]);
  const [answer, setAnswer] = useState<AskBharatAnswer | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [linkError, setLinkError] = useState('');
  const sending = useRef(false);
  const clear = () => { setAnswer(null); setError(''); setLinkError(''); };
  const send = async () => {
    if (sending.current || !question.trim() || !city.trim()) return;
    sending.current = true; setBusy(true); clear();
    try { setAnswer(await askBharat({ question: question.trim(), city: city.trim(), ...(place.trim() ? { place: place.trim() } : {}), language: 'en' })); }
    catch { setError('Ask Bharat is unavailable. Your question is kept; try again.'); }
    finally { sending.current = false; setBusy(false); }
  };
  const openSource = async (url: string) => {
    setLinkError('');
    try { await Linking.openURL(url); }
    catch { setLinkError('The source could not be opened. Try again or copy the displayed address.'); }
  };
  return <JourneyScreen title="Ask Bharat" intro="A small English pilot for Jaipur and Rajasthan. Ask about the meaning of Teej or Kalbelia, inspect the sources, and see when the reviewed catalog cannot answer.">
    <View style={s.panel}><Text style={s.tag}>REVIEWED SOURCE PILOT · ENGLISH</Text><Text style={s.muted}>Four reviewed passages from two cultural sources. Answers use a limited question grammar and stored source paraphrases. English–Hindi answers await actual pair verification.</Text></View>
    <Text style={s.tag}>CURRENT CITY / REGION</Text>
    <TextInput accessibilityLabel="Current city or region" value={city} editable={!busy} onChangeText={v => {setCity(v); clear();}} style={s.input} placeholderTextColor={EDITORIAL.muted}/>
    <TextInput accessibilityLabel="Current place or tradition (optional)" placeholder="Place or tradition (optional)" placeholderTextColor={EDITORIAL.muted} value={place} editable={!busy} onChangeText={v => {setPlace(v); clear();}} style={s.input}/>
    <Text style={s.tag}>TRY A QUESTION</Text>
    <View style={s.row}>{examples.map(example => <Action key={example} title={example} disabled={busy} onPress={() => {setQuestion(example); clear();}}/>)}</View>
    <TextInput accessibilityLabel="Cultural question" value={question} editable={!busy} onChangeText={v => {setQuestion(v); clear();}} multiline maxLength={600} style={s.input} placeholder="Ask about a tradition" placeholderTextColor={EDITORIAL.muted}/>
    <Action title={busy ? 'Looking in reviewed sources…' : 'Ask Bharat'} disabled={busy || !question.trim() || !city.trim()} onPress={() => {void send();}}/>
    {error ? <View style={s.panel} accessibilityLiveRegion="polite"><Text style={s.muted}>{error}</Text><Action title="Try again" onPress={() => {void send();}}/></View> : null}
    {answer ? <View style={s.panel} accessibilityLiveRegion="polite">
      <Text style={s.tag}>{answer.status === 'answered' ? 'RETRIEVED ANSWER' : answer.status === 'conflict' ? 'SOURCE CONFLICT' : 'CATALOG HAS NO ANSWER'}</Text>
      <Text style={s.heading}>{answer.question}</Text>
      <Text style={s.muted}>{answer.context.city}{answer.context.place ? ` · ${answer.context.place}` : ''}</Text>
      <Text style={s.muted}>{answer.message}</Text>
        <TranslateAction text={[answer.message, ...answer.facts.map(fact => fact.text), answer.explanation].filter(Boolean).join(" ")} />
      {answer.facts.length ? <Text style={s.tag}>RETRIEVED FACTS · SOURCE PARAPHRASES</Text> : null}
      {answer.facts.map((fact, i) => <View key={i} style={{gap:8}}><Text style={s.muted}>{fact.text}</Text><View style={s.row}>{fact.citationIds.map(id => {const source = answer.citations.find(c => c.id === id);return source ? <Action key={id} title={`Source [${answer.citations.indexOf(source) + 1}] · ${source.section} ↗`} onPress={() => {void openSource(source.url);}}/> : null;})}</View></View>)}
      {answer.explanation ? <><Text style={s.tag}>EXPLANATION · INTERPRETATION OF THE FACTS ABOVE</Text><Text style={s.muted}>{answer.explanation}</Text></> : null}
      {answer.citations.map((source, i) => <View key={source.id} style={s.panel}><Text style={s.heading}>[{i + 1}] {source.title}</Text><Text style={s.muted}>{source.publisher} · {source.section}</Text><Text style={s.muted}>Source compared: {source.reviewedAt} · Stored paraphrase, not a live page fetch</Text><Text selectable style={s.muted}>{source.url}</Text>{source.accessNote ? <Text style={s.muted}>{source.accessNote}</Text> : null}<Action title={`Open source [${i + 1}] ↗`} onPress={() => {void openSource(source.url);}}/></View>)}
      {linkError ? <Text style={s.muted}>{linkError}</Text> : null}
      <Text style={s.muted}>Corpus: {answer.corpusVersion}</Text>
    </View> : null}
    <View style={s.panel}><Text style={s.heading}>An honest limit</Text><Text style={s.muted}>This pilot has no resident interviews, testimonials, live schedules, venue rules or general city advice. A related topic alone is not enough to answer. Source accounts describe particular practices; they do not speak for everyone.</Text></View>
  </JourneyScreen>;
}
