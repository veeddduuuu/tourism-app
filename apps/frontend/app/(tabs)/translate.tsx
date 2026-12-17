import { useTourVisit } from "../../components/tour/TourProvider";
import Text from "@/components/common/ReadableText";
import { editorialStyles } from "../../constants/editorialStyles";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AccessibilityInfo, Platform, ScrollView, StyleSheet, View } from "react-native";
import { TextInput } from "../../components/common/EditorialControls";
import { translationDraft } from "../../components/common/TranslateAction";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useReducedMotion } from "react-native-reanimated";
import * as Speech from "expo-speech";
import { ArrowLeft, Languages, X } from "lucide-react-native";

import PressableScale from "../../components/common/PressableScale";
import LanguageBar from "../../components/translate/LanguageBar";
import LanguagePickerModal from "../../components/translate/LanguagePickerModal";
import QuickPhrasesSection from "../../components/translate/QuickPhrasesSection";
import ResultPanel from "../../components/translate/ResultPanel";
import SavedPhrasesSection from "../../components/translate/SavedPhrasesSection";
import StatusMessage from "../../components/translate/StatusMessage";
import VoiceInputPanel from "../../components/translate/VoiceInputPanel";
import { describeApiError } from "../../components/translate/errors";
import {
  prepareSpeechOutput,
  resolveSpeechTarget,
} from "../../components/translate/speech";
import type {
  DisplayResult,
  ResultState,
  SaveStatus,
} from "../../components/translate/types";
import {
  useVoiceInput,
  VOICE_INPUT_SUPPORTED,
  VOICE_SAMPLE_RATE,
} from "../../components/translate/useVoiceInput";
import { apiGet } from "../../services/http";
import COLORS from "../../constants/colors";
import {
  QUICK_PHRASES,
  QUICK_PHRASE_SOURCE,
  QUICK_PHRASE_TARGET,
  type QuickPhrase,
} from "../../constants/quickPhrases";
import SPACING, { TOUCH_TARGET } from "../../constants/spacing";
import { FONT_FAMILY, FONT_SIZE } from "../../constants/typography";
import { useApiQuery } from "../../hooks/useApiQuery";
import { useAppAuth } from "../../providers/authContext";
import {
  getTranslationLanguages,
  savePhrase,
  translateSpeech,
  translateText,
  type SavedPhrase,
} from "../../services/endpoints";

const DEFAULT_SOURCE = "en";
const DEFAULT_TARGET = "hi";
/** Matches the saved-phrase limit so anything typed here can be saved. */
const MAX_INPUT_LENGTH = 1000;

/** Names shown before /translation/languages answers (or if it fails). */
const FALLBACK_NAMES: Record<string, string> = { en: "English", hi: "Hindi" };

/** Last request, kept so Retry can resend it (including the recorded audio). */
type PendingRequest =
  | { kind: "text"; text: string; source: string; target: string }
  | { kind: "voice"; audio: string; source: string; target: string };

function announce(message: string) {
  // Web gets the same update through accessibilityLiveRegion (aria-live).
  if (Platform.OS !== "web") AccessibilityInfo.announceForAccessibility(message);
}

function goToSignIn() {
  router.push("/(auth)/login" as any);
}

/**
 * Language Translator (spec §5.7): pick languages, type or speak, hear the
 * result, save phrases, and use a bundled Hindi phrasebook offline. All
 * online translation goes through our backend to Bhashini.
 */
export default function TranslateScreen() {
  const { draftId } = useLocalSearchParams<{ draftId?: string }>();
  const { userId, isLoaded } = useAppAuth();
  if (!isLoaded) return <SafeAreaView style={{flex:1,backgroundColor:COLORS.background,padding:24}}><Text accessibilityLiveRegion="polite" style={{color:COLORS.text}}>Checking your phrase account…</Text></SafeAreaView>;
  return <TranslateContent key={JSON.stringify([userId, draftId])} initial={translationDraft(draftId)} />;
}
function TranslateContent({ initial }: { initial: string }) {
  useTourVisit("translate");
  const { isLoaded: authLoaded, isSignedIn } = useAppAuth();
  const reducedMotion = useReducedMotion();

  const languagesQuery = useApiQuery(
    (signal) => getTranslationLanguages(signal),
    []
  );
  const languages = useMemo(
    () => languagesQuery.data ?? [],
    [languagesQuery.data]
  );
  const languagesError = languagesQuery.error;

  const [source, setSource] = useState<string>(DEFAULT_SOURCE);
  const [target, setTarget] = useState<string>(DEFAULT_TARGET);
  const capability = useApiQuery(signal => apiGet<{ supported: boolean; status: string; detail: string }>(
    '/translation/capabilities', { source, target }, { signal, timeoutMs: 16000 }
  ), [source, target]);
  const [picker, setPicker] = useState<"source" | "target" | null>(null);
  const [input, setInput] = useState(initial);
  const [result, setResult] = useState<ResultState>({ kind: "idle" });
  const [speaking, setSpeaking] = useState(false);
  const [speechNote, setSpeechNote] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>({ kind: "idle" });
  const [savedRefreshKey, setSavedRefreshKey] = useState(0);

  const mountedRef = useRef(true);
  const requestRef = useRef<AbortController | null>(null);
  const lastRequestRef = useRef<PendingRequest | null>(null);
  // Bumped whenever speech starts or stops so stale callbacks are ignored.
  const speechTokenRef = useRef(0);
  const shownResultRef = useRef<DisplayResult | null>(null);
  const scrollRef = useRef<ScrollView>(null);
  const { section } = useLocalSearchParams<{ section?: string }>();
  const [phraseTop, setPhraseTop] = useState(0);
  const previousSection = useRef(section);
  const jumped = useRef(false);
  useFocusEffect(useCallback(() => {
    if (section === "phrases" && phraseTop && !jumped.current) {
      jumped.current = true;
      scrollRef.current?.scrollTo({ y: phraseTop, animated: false });
    } else if (!section && previousSection.current === "phrases") {
      scrollRef.current?.scrollTo({ y: 0, animated: false });
    }
    previousSection.current = section;
    if (!section) jumped.current = false;
  }, [section, phraseTop]));
  const resultYRef = useRef(0);

  const languageName = useCallback(
    (code: string) =>
      languages.find((l) => l.code === code)?.name ??
      FALLBACK_NAMES[code] ??
      code.toUpperCase(),
    [languages]
  );

  const stopSpeech = useCallback(() => {
    speechTokenRef.current += 1;
    setSpeaking(false);
    Speech.stop().catch(() => {});
  }, []);

  const showResult = useCallback(
    (next: DisplayResult) => {
      stopSpeech();
      shownResultRef.current = next;
      setSpeechNote(null);
      setSaveStatus({ kind: "idle" });
      setResult({ kind: "done", result: next });
      announce("Translation ready");
    },
    [stopSpeech]
  );

  const run = useCallback(
    async (request: PendingRequest) => {
      requestRef.current?.abort();
      const controller = new AbortController();
      requestRef.current = controller;
      lastRequestRef.current = request;
      stopSpeech();
      shownResultRef.current = null;
      setSpeechNote(null);
      setResult({ kind: "loading", via: request.kind });

      try {
        if (request.kind === "text") {
          const res = await translateText(
            request.text,
            request.source,
            request.target,
            controller.signal
          );
          if (controller.signal.aborted) return;
          showResult({
            sourceLang: res.source,
            targetLang: res.target,
            sourceText: res.sourceText,
            translatedText: res.translatedText,
            transliteration: null,
            origin: "text",
            refId: null,
          });
          return;
        }

        const res = await translateSpeech(
          {
            audioContent: request.audio,
            source: request.source,
            target: request.target,
            audioFormat: "wav",
            samplingRate: VOICE_SAMPLE_RATE,
          },
          controller.signal
        );
        if (controller.signal.aborted) return;

        const heard = res.transcript.text.trim();
        if (!heard) {
          const message =
            "We couldn't make out any words. Try again closer to the mic, or type your phrase.";
          setResult({
            kind: "error",
            error: { message, retryable: false, needsSignIn: false, requestId: null },
          });
          announce(message);
          return;
        }
        // Put the transcript in the box so it can be corrected and re-sent.
        setInput(heard.slice(0, MAX_INPUT_LENGTH));
        showResult({
          sourceLang: res.translation.source,
          targetLang: res.translation.target,
          sourceText: heard,
          translatedText: res.translation.translatedText,
          transliteration: null,
          origin: "voice",
          refId: null,
        });
      } catch (err) {
        if (controller.signal.aborted) return;
        const error = describeApiError(err);
        if (!error) return;
        setResult({ kind: "error", error });
        announce(error.message);
      } finally {
        if (requestRef.current === controller) requestRef.current = null;
      }
    },
    [showResult, stopSpeech]
  );

  const voice = useVoiceInput((audio) => {
    void run({ kind: "voice", audio, source, target });
  });
  const cancelVoice = voice.cancel;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      requestRef.current?.abort();
      speechTokenRef.current += 1;
      Speech.stop().catch(() => {});
    };
  }, []);

  // Tabs stay mounted: leaving this one must not keep talking or listening.
  useFocusEffect(
    useCallback(() => {
      return () => {
        stopSpeech();
        cancelVoice();
      };
    }, [stopSpeech, cancelVoice])
  );

  const scrollToResult = useCallback(() => {
    scrollRef.current?.scrollTo({
      y: Math.max(0, resultYRef.current - SPACING.md),
      animated: !reducedMotion,
    });
  }, [reducedMotion]);

  const showOffline = useCallback(
    (next: DisplayResult) => {
      // No network involved: drop any online request so it can't overwrite this.
      requestRef.current?.abort();
      lastRequestRef.current = null;
      showResult(next);
      scrollToResult();
    },
    [showResult, scrollToResult]
  );

  const onQuickPhrase = useCallback(
    (phrase: QuickPhrase) =>
      showOffline({
        sourceLang: QUICK_PHRASE_SOURCE,
        targetLang: QUICK_PHRASE_TARGET,
        sourceText: phrase.en,
        translatedText: phrase.hi,
        transliteration: phrase.translit,
        origin: "offline",
        refId: phrase.id,
      }),
    [showOffline]
  );

  const onSavedPhrase = useCallback(
    (phrase: SavedPhrase) =>
      showOffline({
        sourceLang: phrase.sourceLang,
        targetLang: phrase.targetLang,
        sourceText: phrase.sourceText,
        translatedText: phrase.translatedText,
        transliteration: phrase.transliteration,
        origin: "saved",
        refId: phrase.id,
      }),
    [showOffline]
  );

  const onRetry = useCallback(() => {
    const last = lastRequestRef.current;
    if (last) void run(last);
  }, [run]);

  const onToggleSpeak = useCallback(async () => {
    if (result.kind !== "done") return;
    if (speaking) {
      stopSpeech();
      return;
    }

    const { translatedText, targetLang } = result.result;
    const token = ++speechTokenRef.current;
    setSpeechNote(null);

    const speechTarget = await resolveSpeechTarget(targetLang);
    if (token !== speechTokenRef.current || !mountedRef.current) return;
    if (!speechTarget) {
      const note = `Speech isn't available for ${languageName(targetLang)} on this device.`;
      setSpeechNote(note);
      announce(note);
      return;
    }

    await prepareSpeechOutput();
    if (token !== speechTokenRef.current || !mountedRef.current) return;

    const finished = () => {
      if (token === speechTokenRef.current && mountedRef.current) setSpeaking(false);
    };
    setSpeaking(true);
    Speech.speak(translatedText.slice(0, Speech.maxSpeechInputLength), {
      language: speechTarget.language,
      voice: speechTarget.voice,
      onDone: finished,
      onStopped: finished,
      onError: () => {
        if (token !== speechTokenRef.current || !mountedRef.current) return;
        setSpeaking(false);
        setSpeechNote("Couldn't play the audio on this device.");
      },
    });
  }, [result, speaking, stopSpeech, languageName]);

  const onSave = useCallback(async () => {
    if (result.kind !== "done" || saveStatus.kind === "saving") return;
    const shown = result.result;
    setSaveStatus({ kind: "saving" });
    try {
      await savePhrase({
        sourceLang: shown.sourceLang,
        targetLang: shown.targetLang,
        sourceText: shown.sourceText,
        translatedText: shown.translatedText,
        transliteration: shown.transliteration,
      });
      if (!mountedRef.current) return;
      setSavedRefreshKey((k) => k + 1);
      // The card may have moved on to another result while this was saving.
      if (shownResultRef.current !== shown) return;
      setSaveStatus({ kind: "saved" });
      announce("Phrase saved");
    } catch (err) {
      if (!mountedRef.current || shownResultRef.current !== shown) return;
      const error = describeApiError(err);
      setSaveStatus(error ? { kind: "error", error } : { kind: "idle" });
    }
  }, [result, saveStatus.kind]);

  const onSwap = () => {
    setSource(target);
    setTarget(source);
  };

  // Picking the language already on the other side swaps them instead.
  const onPick = (code: string) => {
    if (picker === "source") {
      if (code === target) setTarget(source);
      setSource(code);
    } else if (picker === "target") {
      if (code === source) setSource(target);
      setTarget(code);
    }
    setPicker(null);
  };

  const onMicPress = () => {
    stopSpeech();
    voice.toggle();
  };

  const sourceName = languageName(source);
  const targetName = languageName(target);
  const trimmed = input.trim();
  const samePair = source === target;
  const translating = result.kind === "loading";
  const voiceBusy =
    voice.state.kind === "recording" ||
    voice.state.kind === "starting" ||
    voice.state.kind === "requesting" ||
    voice.state.kind === "processing";
  const canTranslate = trimmed.length > 0 && !samePair && !translating && !voiceBusy && capability.data?.supported === true;

  const onTranslate = () => {
    if (!canTranslate) return;
    void run({ kind: "text", text: trimmed, source, target });
  };

  const shown = result.kind === "done" ? result.result : null;
  const activeQuickId = shown?.origin === "offline" ? shown.refId : null;
  const activeSavedId = shown?.origin === "saved" ? shown.refId : null;

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        showsVerticalScrollIndicator={false}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <PressableScale accessibilityLabel="Back" style={{ justifyContent: "center", alignItems: "center" }}
            onPress={() => router.canGoBack() ? router.back() : router.replace("/tools")}>
            <ArrowLeft size={24} color={COLORS.text} />
          </PressableScale>
          <Text style={[styles.heading, { flexShrink: 1 }]} accessibilityRole="header">Translate</Text>
        </View>
        <Text style={styles.subheading}>
          Type or speak a phrase and hear it in another Indian language. Online
          translations by Bhashini.
        </Text>

        <View style={{ padding: 16, borderRadius: 16, backgroundColor: COLORS.surface, gap: 8, marginVertical: 12 }} accessibilityLiveRegion="polite">
          <Text style={{ color: COLORS.secondary, fontFamily: FONT_FAMILY.sansBold }}>
            {capability.loading ? 'Checking this language pair…' : capability.data?.status ?? 'Pair availability could not be checked'}
          </Text>
          <Text style={{ color: COLORS.subtitle, lineHeight: 22 }}>
            {capability.data?.detail ?? 'Check your connection and try again. The phrasebook below remains available.'}
          </Text>
          <Text style={{ color: COLORS.subtitle, lineHeight: 22 }}>Language choices are candidates, not a guarantee of all 22-language coverage. Device voices and speech recognition have separate availability.</Text>
          {!capability.loading && !capability.data?.supported ? <PressableScale onPress={capability.refetch} accessibilityRole="button" style={{padding:12}}><Text style={{color:COLORS.secondary}}>Check pair again</Text></PressableScale> : null}
        </View>
        <LanguageBar
          sourceName={sourceName}
          targetName={targetName}
          pickersEnabled={languages.length > 0}
          onPickSource={() => setPicker("source")}
          onPickTarget={() => setPicker("target")}
          onSwap={onSwap}
        />

        {languagesQuery.loading && !languagesQuery.data ? (
          <StatusMessage tone="loading" message="Loading languages…" />
        ) : languagesError ? (
          <StatusMessage
            tone="error"
            message="Couldn’t load languages. You can still use the Hindi phrasebook below."
            action={{
              label: "Retry",
              onPress: languagesQuery.refetch,
              accessibilityHint: "Loads the language list again",
            }}
          />
        ) : languagesQuery.data && languages.length === 0 ? (
          <StatusMessage
            tone="empty"
            message="No languages are available right now."
            action={{
              label: "Retry",
              onPress: languagesQuery.refetch,
              accessibilityHint: "Loads the language list again",
            }}
          />
        ) : null}

        <View style={styles.card}>
          <TextInput
            style={styles.input}
            value={input}
            onChangeText={setInput}
            placeholder={`Type in ${sourceName}…`}
            placeholderTextColor={COLORS.subtitle}
            multiline
            maxLength={MAX_INPUT_LENGTH}
            accessibilityLabel={`Text to translate, in ${sourceName}`}
            accessibilityHint="Type a phrase, then tap Translate"
          />

          <View style={styles.inputFooter}>
            <Text
              style={styles.counter}
              accessibilityLabel={`${input.length} of ${MAX_INPUT_LENGTH} characters`}
            >
              {input.length}/{MAX_INPUT_LENGTH}
            </Text>
            {input.length > 0 ? (
              <PressableScale
                style={styles.clear}
                onPress={() => setInput("")}
                accessibilityRole="button"
                accessibilityLabel="Clear text"
              >
                <X color={COLORS.subtitle} size={18} />
                <Text style={styles.clearText}>Clear</Text>
              </PressableScale>
            ) : null}
          </View>

          {samePair ? (
            <Text style={styles.hint}>Pick two different languages to translate.</Text>
          ) : null}

          <PressableScale
            style={[styles.translate, !canTranslate && styles.translateDisabled]}
            onPress={onTranslate}
            disabled={!canTranslate}
            accessibilityRole="button"
            accessibilityLabel={`Translate to ${targetName}`}
            accessibilityState={{
              disabled: !canTranslate,
              busy: result.kind === "loading" && result.via === "text",
            }}
          >
            <Languages color={COLORS.background} size={20} />
            <Text style={styles.translateText}>Translate</Text>
          </PressableScale>
        </View>

        <View style={styles.section}>
          <VoiceInputPanel
            supported={VOICE_INPUT_SUPPORTED}
            state={voice.state}
            sourceName={sourceName}
            disabled={samePair || translating}
            onToggle={onMicPress}
            onAllow={voice.allow}
            onDismiss={voice.dismiss}
          />
        </View>

        <View
          style={styles.section}
          onLayout={(e) => {
            resultYRef.current = e.nativeEvent.layout.y;
          }}
        >
          <ResultPanel
            state={result}
            languageName={languageName}
            speaking={speaking}
            speechNote={speechNote}
            onToggleSpeak={() => void onToggleSpeak()}
            onRetry={onRetry}
            isSignedIn={authLoaded ? isSignedIn : null}
            saveStatus={saveStatus}
            onSave={() => void onSave()}
            onSignIn={goToSignIn}
          />
        </View>

        <View onLayout={event => setPhraseTop(event.nativeEvent.layout.y)}>
        <QuickPhrasesSection
          phrases={QUICK_PHRASES}
          activeId={activeQuickId}
          onSelect={onQuickPhrase}
        />
        </View>

        <SavedPhrasesSection
          refreshKey={savedRefreshKey}
          activeId={activeSavedId}
          languageName={languageName}
          onSelect={onSavedPhrase}
        />
      </ScrollView>

      <LanguagePickerModal
        visible={picker !== null}
        title={picker === "target" ? "Translate to" : "Translate from"}
        languages={languages}
        selected={picker === "target" ? target : source}
        onSelect={onPick}
        onClose={() => setPicker(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    paddingHorizontal: 20,
    paddingBottom: 120,
  },
  heading: {
    color: COLORS.white,
    fontSize: FONT_SIZE.hero,
    marginTop: SPACING.sm,
    ...editorialStyles.title,
  },
  subheading: {
    marginTop: SPACING.sm,
    marginBottom: SPACING.lg,
    color: COLORS.subtitle,
    fontSize: FONT_SIZE.body,
    ...editorialStyles.subtitle,
  },
  section: {
    marginTop: SPACING.md,
  },
  card: {
    marginTop: SPACING.md,
    padding: SPACING.md,
    gap: SPACING.sm,
    ...editorialStyles.travelCard,
  },
  // System font: the source can be any of 23 scripts and the brand sans is Latin-only.
  input: {
    minHeight: 112,
    color: COLORS.text,
    fontSize: FONT_SIZE.subHeading,
    lineHeight: 26,
    padding: 0,
    textAlignVertical: "top",
  },
  inputFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: SPACING.sm,
  },
  counter: {
    color: COLORS.subtitle,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.small,
  },
  clear: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.xs,
    minHeight: TOUCH_TARGET,
    minWidth: TOUCH_TARGET,
    paddingHorizontal: SPACING.sm,
    justifyContent: "center",
  },
  clearText: {
    color: COLORS.subtitle,
    fontFamily: FONT_FAMILY.sansSemiBold,
    fontSize: FONT_SIZE.caption,
  },
  hint: {
    color: COLORS.accent,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.caption,
  },
  translate: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: SPACING.sm,
    minHeight: TOUCH_TARGET + SPACING.xs,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
    borderRadius: 24,
    backgroundColor: COLORS.primary,
  },
  translateDisabled: {
    opacity: 0.4,
  },
  // Near-black on saffron is ~5.5:1; white would fail AA for body text.
  translateText: {
    color: COLORS.background,
    fontFamily: FONT_FAMILY.sansExtraBold,
    fontSize: FONT_SIZE.body + 1,
  },
});
