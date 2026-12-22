import { useAppLanguage } from "../../providers/AppLanguageProvider";
import LocalizedTravelText from "../language/LocalizedTravelText";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Image, Linking, Platform, StyleSheet, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { Audio } from "expo-av";
import * as Speech from "expo-speech";
import { BookOpen, Captions, CheckCircle2, ChevronDown, ChevronUp, Compass, Volume2 } from "lucide-react-native";
import { Action, guideStyles as s } from "../common/JourneyScreen";
import PressableScale from "../common/PressableScale";
import Text from "../common/ReadableText";
import TranslateAction from "../common/TranslateAction";
import { GUIDE as G } from "../../constants/colors";
import { CURATED_BY_ID } from "../../constants/curatedMedia";
import { typeStyles } from "../../constants/typography";
import { readDevice, writeDevice } from "../../lib/deviceStorage";
import {
  getStoryProgressForId,
  relatedTextileForState,
  saveStoryProgress,
  type StorageAdapter,
  type StoryDeck,
  type StoryProgress,
} from "../../lib/historyReader";

const deviceAdapter: StorageAdapter = {
  getItem: readDevice,
  setItem: writeDevice,
};

interface Props {
  deck: StoryDeck;
  route: string;
  extraActions?: React.ReactNode;
}

export default function VisualStoryReader({ deck, route, extraActions }: Props) {
  const { t } = useAppLanguage();
  const [sceneIndex, setSceneIndex] = useState(0);
  const [savedProgress, setSavedProgress] = useState<StoryProgress | null>(null);
  const [dismissedResume, setDismissedResume] = useState(false);
  const [showTranscript, setShowTranscript] = useState(false);
  const [showSources, setShowSources] = useState(false);
  const [failedImage, setFailedImage] = useState<string | null>(null);
  const [linkFailed, setLinkFailed] = useState<string | null>(null);
  const [audioState, setAudioState] = useState<"idle" | "loading" | "playing" | "error">("idle");

  const sound = useRef<Audio.Sound | null>(null);
  const generation = useRef(0);
  const audioTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const scenes = deck.scenes;
  const safeIndex = Math.max(0, Math.min(sceneIndex, Math.max(0, scenes.length - 1)));
  const current = scenes[safeIndex];
  const isCompleted = scenes.length > 0 && safeIndex === scenes.length - 1;

  const clearAudioTimer = () => {
    if (audioTimer.current) clearTimeout(audioTimer.current);
    audioTimer.current = null;
  };

  const stopAudio = useCallback(async () => {
    clearAudioTimer();
    generation.current += 1;
    await Speech.stop().catch(() => {});
    const activeSound = sound.current;
    sound.current = null;
    if (activeSound) await activeSound.unloadAsync().catch(() => {});
    setAudioState("idle");
  }, []);

  useFocusEffect(
    useCallback(() => {
      setAudioState("idle");
      return () => {
        void stopAudio();
      };
    }, [stopAudio])
  );

  // Load saved resume checkpoint on mount / deck change
  useEffect(() => {
    let active = true;
    setSceneIndex(0);
    setDismissedResume(false);
    setFailedImage(null);
    getStoryProgressForId(deviceAdapter, deck.id)
      .then((found) => {
        if (active) setSavedProgress(found);
      })
      .catch(() => {
        if (active) setSavedProgress(null);
      });
    return () => {
      active = false;
    };
  }, [deck.id]);

  const persistProgress = useCallback(
    (nextIndex: number) => {
      if (!scenes.length) return;
      saveStoryProgress(deviceAdapter, {
        storyId: deck.id,
        title: deck.title,
        route,
        currentScene: nextIndex,
        totalScenes: scenes.length,
        completed: nextIndex >= scenes.length - 1,
      })
        .then((all) => {
          const updated = all.find((item) => item.storyId === deck.id) ?? null;
          setSavedProgress(updated);
        })
        .catch(() => {
          // Preserve corrupt device storage without breaking reading flow.
        });
    },
    [deck.id, deck.title, route, scenes.length]
  );

  const goToScene = useCallback(
    (nextIndex: number) => {
      if (!scenes.length) return;
      const clamped = Math.max(0, Math.min(scenes.length - 1, nextIndex));
      setSceneIndex(clamped);
      setDismissedResume(true);
      persistProgress(clamped);
      if (audioState === "playing") {
        void stopAudio();
      }
    },
    [audioState, persistProgress, scenes.length, stopAudio]
  );

  const playNarration = async () => {
    if (!current || audioState === "loading") return;
    const textToSpeak = `${current.label}. ${current.title}. ${current.body}`;
    setAudioState("loading");
    const startedIn = ++generation.current;
    audioTimer.current = setTimeout(() => {
      if (startedIn !== generation.current) return;
      generation.current += 1;
      void Speech.stop().catch(() => {});
      const activeSound = sound.current;
      sound.current = null;
      if (activeSound) void activeSound.unloadAsync().catch(() => {});
      setAudioState("error");
    }, 8000);

    try {
      if (deck.audioUrl && safeIndex === 0) {
        const { sound: playback } = await Audio.Sound.createAsync({ uri: deck.audioUrl });
        if (startedIn !== generation.current) {
          await playback.unloadAsync();
          return;
        }
        sound.current = playback;
        playback.setOnPlaybackStatusUpdate((status) => {
          if (startedIn !== generation.current || sound.current !== playback) return;
          if (status.isLoaded ? status.didJustFinish : status.error) {
            sound.current = null;
            clearAudioTimer();
            void playback.unloadAsync().catch(() => {});
            setAudioState(status.isLoaded ? "idle" : "error");
          }
        });
        await playback.playAsync();
        clearAudioTimer();
        if (startedIn === generation.current && sound.current === playback) setAudioState("playing");
      } else {
        const voices = await Promise.race([
          Speech.getAvailableVoicesAsync(),
          new Promise<Speech.Voice[]>((resolve) => setTimeout(() => resolve([]), 1500)),
        ]);
        if (startedIn !== generation.current) return;
        const voice =
          voices.find((v) => v.language.toLowerCase() === "en-in") ??
          voices.find((v) => v.language.toLowerCase().startsWith("en"));
        if (!voice) {
          clearAudioTimer();
          setAudioState("error");
          return;
        }
        const update = (state: "idle" | "playing" | "error") => {
          if (startedIn !== generation.current) return;
          clearAudioTimer();
          setAudioState(state);
        };
        Speech.speak(textToSpeak, {
          rate: 0.92,
          language: "en-IN",
          voice: voice.identifier,
          onStart: () => update("playing"),
          onDone: () => update("idle"),
          onStopped: () => update("idle"),
          onError: () => update("error"),
        });
      }
    } catch {
      clearAudioTimer();
      if (startedIn === generation.current) setAudioState("error");
    }
  };

  const sceneImageSource = useMemo(() => {
    if (!current?.media) return null;
    if (current.media.curatedId) {
      return CURATED_BY_ID.get(current.media.curatedId)?.image ?? null;
    }
    if (current.media.uri) return { uri: current.media.uri };
    return null;
  }, [current]);

  const showResumeBanner =
    !dismissedResume &&
    savedProgress !== null &&
    savedProgress.currentScene > 0 &&
    savedProgress.currentScene < scenes.length &&
    safeIndex === 0;

  if (!current) return null;

  const progressPct = Math.round(((safeIndex + 1) / scenes.length) * 100);
  const webKeyboardProps =
    Platform.OS === "web"
      ? ({
          tabIndex: 0,
          onKeyDown: (e: { key?: string; preventDefault?: () => void }) => {
            if (e.key === "ArrowRight" && safeIndex < scenes.length - 1) {
              e.preventDefault?.();
              goToScene(safeIndex + 1);
            } else if (e.key === "ArrowLeft" && safeIndex > 0) {
              e.preventDefault?.();
              goToScene(safeIndex - 1);
            }
          },
        } as Record<string, unknown>)
      : {};

  return (
    <View style={styles.container} {...webKeyboardProps}>
      {/* Grounding & scope notice */}
      <View style={styles.headerMeta}>
        <Text style={styles.scopeBadge}>{deck.scopeLabel}</Text>
        <Text style={s.secondary}>
          {deck.grounded
            ? deck.isShortTruthful
              ? t("screenConciseSourcedStoryOnlyVerifiedCatalogDetails")
              : `${scenes.length} sourced scenes`
            : deck.notice || "AI narration without verified supporting sources."}
        </Text>
      </View>

      {/* Resume banner when returning to a partially read story */}
      {showResumeBanner && savedProgress && (
        <View style={styles.resumeCard} accessibilityLiveRegion="polite">
          <Text style={styles.resumeTitle}>
            Continue where you left off · Scene {savedProgress.currentScene + 1} of {scenes.length}
          </Text>
          <View style={s.row}>
            <Action
              variant="primary"
              title={`Resume scene ${savedProgress.currentScene + 1}`}
              onPress={() => goToScene(savedProgress.currentScene)}
            />
            <Action
              title={t("screenStartFromScene1")}
              onPress={() => {
                setDismissedResume(true);
                persistProgress(0);
              }}
            />
          </View>
        </View>
      )}

      {/* Scene progress indicator + chapter selector */}
      <View style={styles.progressWrap}>
        <View style={[s.row, { justifyContent: "space-between", alignItems: "center" }]}>
          <Text accessibilityLiveRegion="polite" style={styles.sceneCounter}>
            Scene {safeIndex + 1} of {scenes.length} · {current.label}
          </Text>
          {isCompleted && (
            <View style={styles.completedPill}>
              <CheckCircle2 color={G.success} size={16} />
              <Text style={styles.completedText}>{t("screenStoryCompleted")}</Text>
            </View>
          )}
        </View>
        <View style={styles.track} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: progressPct }}>
          <View style={[styles.fill, { width: `${progressPct}%` }]} />
        </View>
        <View style={s.row}>
          {scenes.map((scene, idx) => {
            const active = idx === safeIndex;
            return (
              <PressableScale
                key={scene.id}
                accessibilityRole="button"
                accessibilityLabel={`Scene ${idx + 1}: ${scene.label}`}
                accessibilityState={{ selected: active }}
                onPress={() => goToScene(idx)}
                style={[styles.chapterChip, active && styles.chapterChipActive]}
              >
                <Text style={[styles.chapterChipText, active && styles.chapterChipTextActive]}>
                  {idx + 1}. {scene.label}
                </Text>
              </PressableScale>
            );
          })}
        </View>
      </View>

      {/* Main visual scene card */}
      <View style={styles.sceneCard}>
        {sceneImageSource && failedImage !== current.id ? (
          <View style={styles.mediaBox}>
            <Image
              source={sceneImageSource}
              accessibilityLabel={current.media?.caption || current.title}
              resizeMode="cover"
              onError={() => setFailedImage(current.id)}
              style={styles.mediaImage}
            />
          </View>
        ) : (
          <View style={styles.mediaFallback}>
            <BookOpen color={G.action} size={22} />
            <Text style={s.secondary}>
              {current.media
                ? t("screenImageUnavailableStoryTextAndCaptionsRemain")
                : t("screenTextLedHistoricalSceneNoArchivalPhotograph")}
            </Text>
          </View>
        )}

        {/* Captions & credits */}
        <View style={styles.captionBar}>
          <Captions color={G.emphasis} size={16} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.captionText}>{current.caption}</Text>
            {!!current.media?.credit && (
              <Text style={s.secondary}>
                Photo: {current.media.credit}
                {current.media.license ? ` · ${current.media.license}` : ""}
              </Text>
            )}
            {current.media?.isReconstruction && (
              <Text style={styles.reconstructionNote}>
                {t("screenSchematicReconstructionIllustrativeHistoricalView")}</Text>
            )}
          </View>
        </View>

        <Text accessibilityRole="header" style={s.heading}>
          {current.title}
        </Text>
        <LocalizedTravelText text={current.body} style={s.body} automatic />

        {/* Regional narration + translation */}
        <View style={s.row}>
          {audioState === "playing" ? (
            <Action title={t("screenStopAudio")} icon={<Volume2 color={G.action} size={18} />} onPress={stopAudio} />
          ) : (
            <Action
              title={t("screenReadSceneAloud")}
              loading={audioState === "loading"}
              icon={<Volume2 color={G.action} size={18} />}
              onPress={playNarration}
            />
          )}
          <TranslateAction text={`${current.title}. ${current.body}`} />
        </View>

        {audioState === "error" && (
          <Text accessibilityLiveRegion="polite" style={s.secondary}>
            {t("screenAudioIsUnavailableOnThisDeviceCaptions")}</Text>
        )}

        {/* Touch & keyboard scene navigation */}
        <View style={[s.row, { justifyContent: "space-between", alignItems: "center" }]}>
          <Action
            title={t("screenPreviousScene")}
            disabled={safeIndex === 0}
            onPress={() => goToScene(safeIndex - 1)}
          />
          <Action
            variant="primary"
            title={safeIndex === scenes.length - 1 ? t("screenCompleted") : t("screenNextScene")}
            disabled={safeIndex === scenes.length - 1}
            onPress={() => goToScene(safeIndex + 1)}
          />
        </View>
        {Platform.OS === "web" && (
          <Text style={s.secondary}>{t("screenTipUseLeftAndRightArrowKeys")}</Text>
        )}
      </View>

      {/* Accessible full text transcript */}
      <Action
        title={showTranscript ? t("screenHideFullTranscript") : t("screenReadFullTranscript")}
        icon={showTranscript ? <ChevronUp color={G.action} size={18} /> : <ChevronDown color={G.action} size={18} />}
        onPress={() => setShowTranscript(!showTranscript)}
      />
      {showTranscript && (
        <View style={styles.drawer}>
          <Text accessibilityRole="header" style={s.heading}>
            {t("screenFullAccessibleTranscript")}</Text>
          <Text selectable style={s.body}>
            {deck.transcript}
          </Text>
        </View>
      )}

      {/* Source drawer */}
      <Action
        title={showSources ? t("screenHideSourcesProvenance") : `Sources & provenance (${deck.sources.length})`}
        icon={showSources ? <ChevronUp color={G.action} size={18} /> : <ChevronDown color={G.action} size={18} />}
        onPress={() => setShowSources(!showSources)}
      />
      {showSources && (
        <View style={styles.drawer}>
          <Text accessibilityRole="header" style={s.heading}>
            {t("screenSourcesAttribution")}</Text>
          {deck.sources.map((src) => (
            <View key={src.id} style={styles.sourceRow}>
              <Text style={styles.sourceTitle}>{src.title}</Text>
              {!!src.detail && <Text style={s.secondary}>{src.detail}</Text>}
              {src.route && (
                <Action title={t("screenOpenInCatalog")} onPress={() => router.push(src.route as never)} />
              )}
              {src.url && (
                <Action
                  title={t("screenOpenSource")}
                  onPress={() => {
                    setLinkFailed(null);
                    void Linking.openURL(src.url!).catch(() => setLinkFailed(src.id));
                  }}
                />
              )}
              {linkFailed === src.id && (
                <Text selectable style={s.secondary}>
                  Couldn&apos;t open link: {src.url}
                </Text>
              )}
            </View>
          ))}
        </View>
      )}

      {/* Direct place action & contextual questions */}
      {!!deck.placeId && (
        <Action
          variant="primary"
          title={deck.placeName ? `Explore ${deck.placeName}` : t("screenExploreThisPlace")}
          icon={<Compass color={G.inverse} size={18} />}
          onPress={() => router.push(`/destination/${deck.placeId}`)}
        />
      )}

      {deck.questions.length > 0 && (
        <View style={styles.drawer}>
          <Text accessibilityRole="header" style={s.heading}>
            {t("screenContextualQuestions")}</Text>
          <Text style={s.secondary}>
            Explore local customs, food, and verified context for {deck.placeName || deck.scopeLabel}.
          </Text>
          <View style={s.row}>
            {deck.questions.map((q) => (
              <Action
                key={q.id}
                title={q.prompt}
                onPress={() => router.push({ pathname: q.route, params: q.params })}
              />
            ))}
          </View>
        </View>
      )}

      {(() => {
        const textile = relatedTextileForState(deck.stateName);
        if (!textile) return null;
        return (
          <Action
            title={textile.label}
            onPress={() =>
              router.push({
                pathname: "/feature/[id]",
                params: {
                  id: "wardrobe",
                  ...(textile.garment ? { garment: textile.garment } : {}),
                  ...(textile.state ? { state: textile.state } : {}),
                  ...(deck.cityName ? { city: deck.cityName } : {}),
                },
              })
            }
          />
        );
      })()}

      {extraActions}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 14 },
  headerMeta: { gap: 4 },
  scopeBadge: {
    ...typeStyles.secondary,
    color: G.emphasis,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  resumeCard: {
    backgroundColor: G.subtle,
    borderRadius: 16,
    padding: 14,
    gap: 10,
    borderWidth: 1,
    borderColor: G.action,
  },
  resumeTitle: { ...typeStyles.action, color: G.text },
  progressWrap: { gap: 8 },
  sceneCounter: { ...typeStyles.secondary, color: G.text, fontWeight: "600" },
  completedPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: G.subtle,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  completedText: { ...typeStyles.secondary, color: G.success, fontWeight: "700" },
  track: { height: 6, backgroundColor: G.line, borderRadius: 3, overflow: "hidden" },
  fill: { height: 6, backgroundColor: G.action },
  chapterChip: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: G.edge,
    backgroundColor: G.surface,
  },
  chapterChipActive: { backgroundColor: G.action, borderColor: G.action },
  chapterChipText: { ...typeStyles.secondary, color: G.action, fontWeight: "600" },
  chapterChipTextActive: { color: G.inverse },
  sceneCard: {
    backgroundColor: G.surface,
    borderRadius: 20,
    padding: 16,
    gap: 12,
    borderWidth: 1,
    borderColor: G.line,
  },
  mediaBox: {
    width: "100%",
    aspectRatio: 16 / 10,
    maxHeight: 360,
    borderRadius: 14,
    overflow: "hidden",
    backgroundColor: G.subtle,
  },
  mediaImage: { width: "100%", height: "100%" },
  mediaFallback: {
    backgroundColor: G.subtle,
    borderRadius: 14,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  captionBar: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    backgroundColor: G.canvas,
    padding: 10,
    borderRadius: 12,
  },
  captionText: { ...typeStyles.secondary, color: G.text, fontWeight: "600" },
  reconstructionNote: { ...typeStyles.secondary, color: G.emphasis, fontStyle: "italic" },
  drawer: {
    backgroundColor: G.surface,
    borderRadius: 16,
    padding: 16,
    gap: 10,
    borderWidth: 1,
    borderColor: G.line,
  },
  sourceRow: {
    gap: 6,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: G.line,
  },
  sourceTitle: { ...typeStyles.body, fontWeight: "700", color: G.text },
});
