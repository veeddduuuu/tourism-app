import { DEVICE_ACCESS } from "../../lib/deviceAccess";
import { getPref } from "../../lib/prefs";
import { useTourVisit } from "../../components/tour/TourProvider";
import Text from "@/components/common/ReadableText";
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
import CameraInput from "../../components/translate/CameraInput";
import LanguageBar from "../../components/translate/LanguageBar";
import LanguagePickerModal from "../../components/translate/LanguagePickerModal";
import QuickPhrasesSection from "../../components/translate/QuickPhrasesSection";
import ResultPanel from "../../components/translate/ResultPanel";
import SavedPhrasesSection from "../../components/translate/SavedPhrasesSection";
import StatusMessage from "../../components/translate/StatusMessage";
import VoiceInputPanel from "../../components/translate/VoiceInputPanel";
import { describeApiError } from "../../components/translate/errors";
import { isRtlCode, prepareSpeechOutput, resolveSpeechTarget } from "../../components/translate/speech";
import type { DisplayResult, ResultState, SaveStatus } from "../../components/translate/types";
import {
  useVoiceInput,
  VOICE_INPUT_SUPPORTED,
  VOICE_SAMPLE_RATE,
  type RecordedAudio,
} from "../../components/translate/useVoiceInput";
import COLORS from "../../constants/utilityColors";
import {
  QUICK_PHRASES,
  QUICK_PHRASE_SOURCE,
  QUICK_PHRASE_TARGET,
  type QuickPhrase,
} from "../../constants/quickPhrases";
import SPACING, { TOUCH_TARGET } from "../../constants/spacing";
import { FONT_FAMILY, FONT_SIZE } from "../../constants/typography";
import { useApiQuery } from "../../hooks/useApiQuery";
import { useAppLanguage } from "../../providers/AppLanguageProvider";
import { useAppAuth } from "../../providers/authContext";
import {
  getTranslationCapability,
  getTranslationLanguages,
  savePhrase,
  translateSpeech,
  translateText,
  type SavedPhrase,
} from "../../services/endpoints";

const DEFAULT_SOURCE = "en";
const DEFAULT_TARGET = "hi";
const MAX_INPUT_LENGTH = 1000;

const FALLBACK_NAMES: Record<string, string> = {
  auto: "Detect language",
  en: "English",
  hi: "Hindi",
};

type PendingRequest =
  | { kind: "text"; text: string; source: string; target: string }
  | { kind: "voice"; audio: RecordedAudio; source: string; target: string; reply?: boolean };

function announce(message: string) {
  if (Platform.OS !== "web") AccessibilityInfo.announceForAccessibility(message);
}

function goToSignIn() {
  router.push("/(auth)/login" as any);
}

/**
 * D04 Translate and Pocket Phrasebook: pick languages (English + 22 scheduled
 * Indian languages, with auto-detect source), type or speak, review/edit
 * transcription, hear native device speech, save phrases, and use bundled
 * offline Hindi phrases. Online translation routes through our backend to
 * OpenRouter.
 */
export default function TranslateScreen() {
  const { draftId, context, suggestedTarget } = useLocalSearchParams<{
    draftId?: string;
    context?: string;
    suggestedTarget?: string;
  }>();
  const { userId, isLoaded } = useAppAuth();
  const travelContext = typeof context === "string" ? context.trim().slice(0, 200) : undefined;
  if (!isLoaded)
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: COLORS.background, padding: 24 }}>
        <Text accessibilityLiveRegion="polite" style={{ color: COLORS.text }}>
          Checking your phrase account…
        </Text>
      </SafeAreaView>
    );
  return (
    <TranslateContent
      key={JSON.stringify([userId, draftId, suggestedTarget, travelContext])}
      initial={translationDraft(draftId)}
      travelContext={travelContext}
      suggestedTarget={typeof suggestedTarget === "string" ? suggestedTarget : undefined}
    />
  );
}

function TranslateContent({
  initial,
  travelContext,
  suggestedTarget,
}: {
  initial: string;
  travelContext?: string;
  suggestedTarget?: string;
}) {
  useTourVisit("translate");
  const { t } = useAppLanguage();
  const { isLoaded: authLoaded, isSignedIn } = useAppAuth();
  const reducedMotion = useReducedMotion();

  const languagesQuery = useApiQuery((signal) => getTranslationLanguages(signal), []);
  const languages = useMemo(() => languagesQuery.data ?? [], [languagesQuery.data]);
  const languagesError = languagesQuery.error;

  const [source, setSource] = useState<string>(DEFAULT_SOURCE);
  const [target, setTarget] = useState<string>(DEFAULT_TARGET);
  const [appliedSuggestion, setAppliedSuggestion] = useState(false);

  // Respect suggested regional language from Place Hub / Companion handoffs
  // without forcing or overriding a subsequent user selection.
  useEffect(() => {
    if (appliedSuggestion || !suggestedTarget || !languages.length) return;
    const match = languages.find((l) => l.code === suggestedTarget.toLowerCase());
    if (match && match.code !== source) setTarget(match.code);
    setAppliedSuggestion(true);
  }, [appliedSuggestion, languages, source, suggestedTarget]);

  const capability = useApiQuery(
    (signal) => getTranslationCapability(source, target, signal),
    [source, target]
  );

  const [picker, setPicker] = useState<"source" | "target" | null>(null);
  const [input, setInput] = useState(initial);
  const [showCamera, setShowCamera] = useState(false);
  const [result, setResult] = useState<ResultState>({ kind: "idle" });
  const [improving, setImproving] = useState(false);
  const [improveError, setImproveError] = useState<string | null>(null);
  const [speaking, setSpeaking] = useState(false);
  const [speechNote, setSpeechNote] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>({ kind: "idle" });
  const [savedRefreshKey, setSavedRefreshKey] = useState(0);

  const mountedRef = useRef(true);
  const requestRef = useRef<AbortController | null>(null);
  const improveRef = useRef<AbortController | null>(null);
  const lastRequestRef = useRef<PendingRequest | null>(null);
  const speechTokenRef = useRef(0);
  const shownResultRef = useRef<DisplayResult | null>(null);
  const scrollRef = useRef<ScrollView>(null);
  const { section } = useLocalSearchParams<{ section?: string }>();
  const [phraseTop, setPhraseTop] = useState(0);
  const previousSection = useRef(section);
  const jumped = useRef(false);

  useFocusEffect(
    useCallback(() => {
      if (section === "phrases" && phraseTop && !jumped.current) {
        jumped.current = true;
        scrollRef.current?.scrollTo({ y: phraseTop, animated: false });
      } else if (!section && previousSection.current === "phrases") {
        scrollRef.current?.scrollTo({ y: 0, animated: false });
      }
      previousSection.current = section;
      if (!section) jumped.current = false;
    }, [section, phraseTop])
  );
  const resultYRef = useRef(0);

  const languageName = useCallback(
    (code: string) => {
      if (code === "auto") return "Detect language";
      return languages.find((l) => l.code === code)?.name ?? FALLBACK_NAMES[code] ?? code.toUpperCase();
    },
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
      improveRef.current?.abort();
      setImproving(false);
      setImproveError(null);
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
      improveRef.current?.abort();
      const controller = new AbortController();
      requestRef.current = controller;
      lastRequestRef.current = request;
      stopSpeech();
      setImproving(false);
      setImproveError(null);
      shownResultRef.current = null;
      setSpeechNote(null);
      setResult({ kind: "loading", via: request.kind });

      try {
        if (request.kind === "text") {
          const res = await translateText(
            request.text,
            request.source,
            request.target,
            controller.signal,
            { context: travelContext }
          );
          if (controller.signal.aborted) return;
          showResult({
            sourceLang: res.source,
            targetLang: res.target,
            sourceText: res.sourceText,
            translatedText: res.translatedText,
            transliteration: res.transliteration ?? null,
            warnings: res.warnings,
            model: res.model,
            quality: res.quality ?? "standard",
            origin: "text",
            refId: null,
          });
          return;
        }

        const res = await translateSpeech(
          {
            audioContent: request.audio.audioBase64,
            source: request.source,
            target: request.target,
            audioFormat: request.audio.audioFormat,
            samplingRate: VOICE_SAMPLE_RATE,
            durationSeconds: request.audio.durationSeconds,
            context: travelContext,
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
        // Put the transcript in the input box so the user can edit and retranslate.
        if (!request.reply) setInput(heard.slice(0, MAX_INPUT_LENGTH));
        showResult({
          sourceLang: res.translation.source,
          targetLang: res.translation.target,
          sourceText: heard,
          translatedText: res.translation.translatedText,
          transliteration: res.translation.transliteration ?? null,
          warnings: res.translation.warnings,
          model: res.translation.model,
          quality: res.translation.quality ?? "standard",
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
    [showResult, stopSpeech, travelContext]
  );

  // Optional "Improve translation": retains prior output on failure.
  const onImprove = useCallback(async () => {
    if (result.kind !== "done" || improving) return;
    const current = result.result;
    improveRef.current?.abort();
    const controller = new AbortController();
    improveRef.current = controller;
    setImproving(true);
    setImproveError(null);

    try {
      const res = await translateText(
        current.sourceText,
        current.sourceLang,
        current.targetLang,
        controller.signal,
        { quality: "advanced", context: travelContext }
      );
      if (controller.signal.aborted || shownResultRef.current !== current) return;
      showResult({
        ...current,
        sourceLang: res.source,
        targetLang: res.target,
        translatedText: res.translatedText,
        transliteration: res.transliteration ?? null,
        warnings: res.warnings,
        model: res.model,
        quality: "advanced",
      });
    } catch (err) {
      if (controller.signal.aborted || shownResultRef.current !== current) return;
      const friendly = describeApiError(err);
      setImproveError(
        friendly?.message ?? "Couldn't improve the translation right now. Your previous result is kept."
      );
    } finally {
      if (improveRef.current === controller) improveRef.current = null;
      if (mountedRef.current) setImproving(false);
    }
  }, [improving, result, showResult, travelContext]);

  const voicePair = useRef<{ source: string; target: string; reply: boolean } | null>(null);
  const voice = useVoiceInput((audio) => {
    const pair = voicePair.current;
    if (pair) void run({ kind: "voice", audio, ...pair });
  });
  const cancelVoice = voice.cancel;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      requestRef.current?.abort();
      improveRef.current?.abort();
      speechTokenRef.current += 1;
      Speech.stop().catch(() => {});
    };
  }, []);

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
      requestRef.current?.abort();
      improveRef.current?.abort();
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
      if (shownResultRef.current !== shown) return;
      setSaveStatus({ kind: "saved" });
      announce("Phrase saved");
    } catch (err) {
      if (!mountedRef.current || shownResultRef.current !== shown) return;
      const error = describeApiError(err);
      setSaveStatus(error ? { kind: "error", error } : { kind: "idle" });
    }
  }, [result, saveStatus.kind]);

  function resetPair() {
    requestRef.current?.abort();
    improveRef.current?.abort();
    setImproving(false);
    setImproveError(null);
    cancelVoice();
    stopSpeech();
    setResult({ kind: "idle" });
  }

  const onSwap = () => {
    const resolvedFrom =
      source === "auto"
        ? result.kind === "done" && result.result.sourceLang !== "auto"
          ? result.result.sourceLang
          : target === "en"
            ? "hi"
            : "en"
        : source;
    resetPair();
    setAppliedSuggestion(true);
    setSource(target);
    setTarget(resolvedFrom);
  };

  const onPick = (code: string) => {
    resetPair();
    setAppliedSuggestion(true);
    if (picker === "source") {
      if (code !== "auto" && code === target) {
        setTarget(source === "auto" ? (code === "en" ? "hi" : "en") : source);
      }
      setSource(code);
    } else if (picker === "target") {
      if (code === source) setSource(target);
      setTarget(code);
    }
    setPicker(null);
  };

  const onMicPress = async (reply = false) => {
    if (voice.state.kind !== "recording" && await getPref(DEVICE_ACCESS.voiceUpload) !== "on") {
      router.push("/privacy");
      return;
    }
    stopSpeech();
    if (voice.state.kind !== "recording") {
      voicePair.current = { source: reply ? target : source, target: reply ? source : target, reply };
    }
    voice.toggle();
  };

  const sourceName = languageName(source);
  const targetName = languageName(target);
  const inputRtl = isRtlCode(source);
  const trimmed = input.trim();
  const samePair = source !== "auto" && source === target;
  const translating = result.kind === "loading";
  const voiceBusy =
    voice.state.kind === "recording" ||
    voice.state.kind === "starting" ||
    voice.state.kind === "requesting" ||
    voice.state.kind === "processing";
  const canTranslate =
    trimmed.length > 0 &&
    !samePair &&
    !translating &&
    !voiceBusy &&
    !capability.loading &&
    !capability.error &&
    capability.data?.supported === true;

  const onTranslate = () => {
    if (!canTranslate) return;
    void run({ kind: "text", text: trimmed, source, target });
  };

  const shown = result.kind === "done" ? result.result : null;
  const activeQuickId = shown?.origin === "offline" ? shown.refId : null;
  const activeSavedId = shown?.origin === "saved" ? shown.refId : null;
  const canImprove = Boolean(
    shown &&
      (shown.origin === "text" || shown.origin === "voice") &&
      shown.quality !== "advanced" &&
      capability.data?.advancedAvailable === true
  );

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
          <PressableScale
            accessibilityLabel="Back"
            style={{ justifyContent: "center", alignItems: "center" }}
            onPress={() => (router.canGoBack() ? router.back() : router.replace("/tools"))}
          >
            <ArrowLeft size={24} color={COLORS.text} />
          </PressableScale>
          <Text style={[styles.heading, { flexShrink: 1 }]} accessibilityRole="header">
            {t("translate")}
          </Text>
        </View>
        {!!travelContext && <Text style={styles.subheading}>Travel context · {travelContext}</Text>}
        <PressableScale
          accessibilityLabel="Pocket phrasebook"
          onPress={() => scrollRef.current?.scrollTo({ y: phraseTop, animated: !reducedMotion })}
          style={{ justifyContent: "center", minHeight: 48 }}
        >
          <Text style={styles.clearText}>Offline Hindi phrases ↓</Text>
        </PressableScale>
        <LanguageBar
          sourceName={sourceName}
          targetName={targetName}
          pickersEnabled={languages.length > 0}
          onPickSource={() => setPicker("source")}
          onPickTarget={() => setPicker("target")}
          onSwap={onSwap}
        />

        {result.kind !== "error" &&
          (languagesQuery.loading || capability.loading ? (
            <StatusMessage tone="loading" message="Checking languages…" />
          ) : languagesError || !languages.length || capability.error || !capability.data?.supported ? (
            <StatusMessage
              tone="error"
              message={
                capability.data && !capability.error && languages.length && !languagesError
                  ? capability.data.status === "Budget Exhausted" || capability.data.status === "Temporarily Unavailable"
                    ? capability.data.detail
                    : "Try another language pair or use offline Hindi phrases."
                  : "Online translation is unavailable. You can keep typing or use offline Hindi phrases."
              }
              action={{
                label: "Retry",
                onPress: () => {
                  languagesQuery.refetch();
                  capability.refetch();
                },
                accessibilityHint: "Check available languages again",
              }}
            />
          ) : (
            <Text style={styles.subheading}>
              AI translation (experimental) · Verify critical prices, names and directions
            </Text>
          ))}

        <PressableScale
          accessibilityRole="button"
          accessibilityState={{ expanded: showCamera }}
          onPress={() => setShowCamera((visible) => !visible)}
          style={{ justifyContent: "center", minHeight: 48 }}
        >
          <Text style={styles.clearText}>{showCamera ? "Close camera translation" : t("cameraTranslation")}</Text>
        </PressableScale>
        {showCamera && <CameraInput key={source} source={source} limit={MAX_INPUT_LENGTH}
          onText={(text) => { setInput(text); setShowCamera(false); }} />}

        <View style={styles.card}>
          <TextInput
            style={[styles.input, inputRtl && styles.rtlInput]}
            value={input}
            onChangeText={setInput}
            placeholder={
              source === "auto" ? "Type any phrase to detect & translate…" : `Type in ${sourceName}…`
            }
            placeholderTextColor={COLORS.subtitle}
            multiline
            maxLength={MAX_INPUT_LENGTH}
            accessibilityLabel={`Text to translate, ${sourceName}`}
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

          {samePair ? <Text style={styles.hint}>Pick two different languages to translate.</Text> : null}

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
            <Text style={styles.translateText}>{t("translate")}</Text>
          </PressableScale>
        </View>

        <View style={styles.section}>
          <VoiceInputPanel
            supported={VOICE_INPUT_SUPPORTED}
            asrAvailable={capability.data?.asrSupported === true}
            state={voice.state}
            sourceName={sourceName}
            recordingLanguage={voicePair.current ? languageName(voicePair.current.source) : undefined}
            reply={source === "auto" ? undefined : { language: targetName, onRecord: () => void onMicPress(true) }}
            disabled={samePair || translating || !!capability.error || !capability.data?.supported}
            onToggle={() => void onMicPress()}
            onAllow={voice.allow}
            onDismiss={voice.dismiss}
            onCancel={voice.cancel}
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
            canImprove={canImprove}
            improving={improving}
            improveError={improveError}
            onImprove={() => void onImprove()}
            isSignedIn={authLoaded ? isSignedIn : null}
            saveStatus={saveStatus}
            onSave={() => void onSave()}
            onSignIn={goToSignIn}
          />
        </View>

        <View onLayout={(event) => setPhraseTop(event.nativeEvent.layout.y)}>
          <QuickPhrasesSection phrases={QUICK_PHRASES} activeId={activeQuickId} onSelect={onQuickPhrase} />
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
        allowAutoDetect={picker === "source"}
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
    color: COLORS.text,
    fontSize: FONT_SIZE.hero,
    marginTop: SPACING.sm,
    fontFamily: FONT_FAMILY.displayBold,
  },
  subheading: {
    marginTop: SPACING.sm,
    marginBottom: SPACING.lg,
    color: COLORS.subtitle,
    fontSize: FONT_SIZE.caption + 1,
  },
  section: {
    marginTop: SPACING.md,
  },
  card: {
    marginTop: SPACING.md,
    padding: SPACING.md,
    gap: SPACING.sm,
    backgroundColor: COLORS.surface,
    borderColor: COLORS.borderSoft,
    borderRadius: 16,
  },
  input: {
    minHeight: 112,
    color: COLORS.text,
    fontSize: FONT_SIZE.subHeading,
    lineHeight: 26,
    padding: 0,
    textAlignVertical: "top",
  },
  rtlInput: {
    writingDirection: "rtl",
    textAlign: "right",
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
  translateText: {
    color: COLORS.background,
    fontFamily: FONT_FAMILY.sansExtraBold,
    fontSize: FONT_SIZE.body + 1,
  },
});
