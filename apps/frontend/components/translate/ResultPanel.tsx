import React, { useState } from "react";
import { ActivityIndicator, Platform, Share, StyleSheet, Text, View } from "react-native";
import {
  BookmarkCheck,
  BookmarkPlus,
  Check,
  Copy,
  LogIn,
  Sparkles,
  Square,
  Volume2,
} from "lucide-react-native";

import PressableScale from "../common/PressableScale";
import StatusMessage from "./StatusMessage";
import { isRtlCode, speechLocaleFor } from "./speech";
import type { ResultOrigin, ResultState, SaveStatus } from "./types";
import COLORS from "../../constants/utilityColors";
import SPACING, { TOUCH_TARGET } from "../../constants/spacing";
import { FONT_FAMILY, FONT_SIZE } from "../../constants/typography";

/** Backend limits for POST /translation/phrases. */
const MAX_SAVED_SOURCE = 1000;
const MAX_SAVED_TRANSLATION = 2000;

const ORIGIN_BADGE: Record<ResultOrigin, string | null> = {
  text: "AI translation",
  voice: "From your voice",
  offline: "Offline phrase",
  saved: "Saved",
};

interface Props {
  state: ResultState;
  languageName: (code: string) => string;
  speaking: boolean;
  /** e.g. "Speech isn't available for Odia on this device." */
  speechNote: string | null;
  onToggleSpeak: () => void;
  onRetry: () => void;
  /** Optional "Improve translation" action when advanced model & budget exist. */
  canImprove?: boolean;
  improving?: boolean;
  improveError?: string | null;
  onImprove?: () => void;
  /** null while auth is still loading — the Save control is hidden. */
  isSignedIn: boolean | null;
  saveStatus: SaveStatus;
  onSave: () => void;
  onSignIn: () => void;
}

/** The translation card: idle hint, loading, error + retry, or the result. */
export default function ResultPanel({
  state,
  languageName,
  speaking,
  speechNote,
  onToggleSpeak,
  onRetry,
  canImprove = false,
  improving = false,
  improveError = null,
  onImprove,
  isSignedIn,
  saveStatus,
  onSave,
  onSignIn,
}: Props) {
  const [copied, setCopied] = useState(false);

  if (state.kind === "idle") {
    return (
      <View style={styles.card}>
        <StatusMessage
          tone="empty"
          message="Your translation will appear here. Type or speak a phrase, or pick a quick phrase below."
        />
      </View>
    );
  }

  if (state.kind === "loading") {
    return (
      <View style={styles.card} accessibilityLiveRegion="polite">
        <StatusMessage
          tone="loading"
          message={
            state.via === "voice"
              ? "Recognising your speech and translating…"
              : "Translating…"
          }
        />
      </View>
    );
  }

  if (state.kind === "error") {
    const { error } = state;
    return (
      <View style={styles.card}>
        <StatusMessage
          tone="error"
          message={error.message}
          detail={error.requestId ? `Reference: ${error.requestId}` : null}
          action={
            error.needsSignIn
              ? { label: "Sign in", onPress: onSignIn }
              : error.retryable
                ? {
                    label: "Retry",
                    onPress: onRetry,
                    accessibilityHint: "Sends the same translation request again",
                  }
                : null
          }
        />
      </View>
    );
  }

  const { result } = state;
  const badge =
    result.quality === "advanced" ? "Improved" : ORIGIN_BADGE[result.origin];
  const targetName = languageName(result.targetLang);
  const sourceRtl = isRtlCode(result.sourceLang);
  const targetRtl = isRtlCode(result.targetLang);
  const tooLongToSave =
    result.sourceText.length > MAX_SAVED_SOURCE ||
    result.translatedText.length > MAX_SAVED_TRANSLATION;

  const onCopy = async () => {
    try {
      if (Platform.OS === "web" && typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(result.translatedText);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
        return;
      }
      await Share.share({ message: result.translatedText });
    } catch {
      // User cancelled share or clipboard blocked — text remains selectable.
    }
  };

  return (
    <View style={styles.card} accessibilityLiveRegion="polite">
      <View style={styles.metaRow}>
        <Text style={styles.pair}>
          {languageName(result.sourceLang)} → {targetName}
        </Text>
        {badge ? <Text style={styles.badge}>{badge}</Text> : null}
      </View>

      <Text
        style={[styles.source, sourceRtl && styles.rtlText]}
        selectable
      >
        {result.sourceText}
      </Text>

      {/* System font: the brand sans has no Indic glyphs. */}
      <Text
        style={[styles.translated, targetRtl && styles.rtlText]}
        selectable
        accessibilityLanguage={speechLocaleFor(result.targetLang)}
      >
        {result.translatedText}
      </Text>

      {result.transliteration ? (
        <Text style={styles.translit} selectable>
          {result.transliteration}
        </Text>
      ) : null}

      {result.warnings && result.warnings.length > 0 ? (
        <View style={styles.warningsBox}>
          {result.warnings.map((w, idx) => (
            <Text key={idx} style={styles.note}>
              Note: {w}
            </Text>
          ))}
        </View>
      ) : null}

      <View style={styles.actions}>
        <PressableScale
          style={styles.action}
          onPress={onToggleSpeak}
          accessibilityRole="button"
          accessibilityLabel={speaking ? "Stop speaking" : `Play in ${targetName}`}
        >
          {speaking ? (
            <Square color={COLORS.text} size={18} fill={COLORS.text} />
          ) : (
            <Volume2 color={COLORS.text} size={20} />
          )}
          <Text style={styles.actionText}>{speaking ? "Stop" : "Listen"}</Text>
        </PressableScale>

        <PressableScale
          style={styles.action}
          onPress={() => void onCopy()}
          accessibilityRole="button"
          accessibilityLabel={Platform.OS === "web" ? "Copy translation" : "Share translation"}
        >
          {copied ? (
            <Check color={COLORS.success} size={18} />
          ) : (
            <Copy color={COLORS.text} size={18} />
          )}
          <Text style={styles.actionText}>
            {copied ? "Copied" : Platform.OS === "web" ? "Copy" : "Share"}
          </Text>
        </PressableScale>

        {canImprove && onImprove ? (
          <PressableScale
            style={styles.action}
            onPress={onImprove}
            disabled={improving}
            accessibilityRole="button"
            accessibilityLabel="Improve translation"
            accessibilityState={{ disabled: improving, busy: improving }}
          >
            {improving ? (
              <ActivityIndicator color={COLORS.text} size="small" />
            ) : (
              <Sparkles color={COLORS.text} size={18} />
            )}
            <Text style={styles.actionText}>
              {improving ? "Improving…" : "Improve"}
            </Text>
          </PressableScale>
        ) : null}

        <SaveControl
          origin={result.origin}
          isSignedIn={isSignedIn}
          tooLong={tooLongToSave}
          status={saveStatus}
          onSave={onSave}
          onSignIn={onSignIn}
        />
      </View>

      {improveError ? (
        <Text style={styles.note} accessibilityLiveRegion="polite">
          {improveError}
        </Text>
      ) : null}

      {speechNote ? (
        <Text style={styles.note} accessibilityLiveRegion="polite">
          {speechNote}
        </Text>
      ) : null}

      {saveStatus.kind === "error" ? (
        <Text style={styles.note} accessibilityLiveRegion="polite">
          {saveStatus.error.message}
        </Text>
      ) : null}

      {tooLongToSave && result.origin !== "saved" ? (
        <Text style={styles.note}>
          This one is too long to save. Saved phrases are limited to{" "}
          {MAX_SAVED_SOURCE} characters of source text and {MAX_SAVED_TRANSLATION} of
          translation.
        </Text>
      ) : null}
    </View>
  );
}

interface SaveControlProps {
  origin: ResultOrigin;
  /** null while auth is still loading. */
  isSignedIn: boolean | null;
  tooLong: boolean;
  status: SaveStatus;
  onSave: () => void;
  onSignIn: () => void;
}

/** Save / Sign in to save / Saved, depending on auth and the last attempt. */
function SaveControl({
  origin,
  isSignedIn,
  tooLong,
  status,
  onSave,
  onSignIn,
}: SaveControlProps) {
  if (origin === "saved" || isSignedIn === null || tooLong) return null;

  if (!isSignedIn) {
    return (
      <PressableScale
        style={styles.action}
        onPress={onSignIn}
        accessibilityRole="button"
        accessibilityLabel="Sign in to save this phrase"
      >
        <LogIn color={COLORS.text} size={20} />
        <Text style={styles.actionText}>Sign in to save</Text>
      </PressableScale>
    );
  }

  if (status.kind === "saved") {
    return (
      <View style={styles.action} accessible accessibilityLabel="Phrase saved">
        <BookmarkCheck color={COLORS.success} size={20} />
        <Text style={[styles.actionText, styles.savedText]}>Saved</Text>
      </View>
    );
  }

  const saving = status.kind === "saving";
  const failed = status.kind === "error";
  const needsSignIn = status.kind === "error" && status.error.needsSignIn;
  return (
    <PressableScale
      style={styles.action}
      onPress={needsSignIn ? onSignIn : onSave}
      disabled={saving}
      accessibilityRole="button"
      accessibilityLabel={
        needsSignIn
          ? "Sign in again to save this phrase"
          : failed
            ? "Try saving the phrase again"
            : "Save phrase"
      }
      accessibilityState={{ disabled: saving, busy: saving }}
    >
      {saving ? (
        <ActivityIndicator color={COLORS.text} />
      ) : (
        <BookmarkPlus color={COLORS.text} size={20} />
      )}
      <Text style={styles.actionText}>
        {saving
          ? "Saving…"
          : needsSignIn
            ? "Sign in again"
            : failed
              ? "Try again"
              : "Save phrase"}
      </Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: SPACING.md,
    gap: SPACING.sm,
    backgroundColor: COLORS.surface,
    borderColor: COLORS.borderSoft,
    borderRadius: 16,
  },
  metaRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: SPACING.sm,
  },
  pair: {
    color: COLORS.subtitle,
    fontFamily: FONT_FAMILY.sansSemiBold,
    fontSize: FONT_SIZE.caption,
  },
  badge: {
    color: COLORS.accent,
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: FONT_SIZE.small,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 2,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.accent,
    overflow: "hidden",
  },
  source: {
    color: COLORS.subtitle,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.body,
    lineHeight: 22,
  },
  translated: {
    color: COLORS.text,
    fontSize: FONT_SIZE.heading,
    fontWeight: "600",
    lineHeight: 32,
  },
  rtlText: {
    writingDirection: "rtl",
    textAlign: "right",
  },
  translit: {
    color: COLORS.subtitle,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.body,
    fontStyle: "italic",
  },
  warningsBox: {
    gap: 4,
  },
  actions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: SPACING.sm,
    marginTop: SPACING.xs,
  },
  action: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.sm,
    minHeight: TOUCH_TARGET,
    paddingHorizontal: SPACING.md,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  actionText: {
    color: COLORS.text,
    fontFamily: FONT_FAMILY.sansSemiBold,
    fontSize: FONT_SIZE.body,
  },
  savedText: {
    color: COLORS.success,
  },
  note: {
    color: COLORS.subtitle,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.caption,
    lineHeight: 18,
  },
});
