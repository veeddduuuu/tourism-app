import React from "react";
import { ActivityIndicator, Linking, Platform, StyleSheet, Text, View } from "react-native";
import { Mic, MicOff, Square, X } from "lucide-react-native";

import PressableScale from "../common/PressableScale";
import COLORS from "../../constants/utilityColors";
import SPACING, { TOUCH_TARGET } from "../../constants/spacing";
import { FONT_FAMILY, FONT_SIZE } from "../../constants/typography";
import { MAX_RECORDING_MS, type VoiceState } from "./useVoiceInput";

interface Props {
  supported: boolean;
  asrAvailable: boolean;
  state: VoiceState;
  /** Name of the language the user will speak, e.g. "English" or "Auto-detect". */
  sourceName: string;
  recordingLanguage?: string;
  reply?: { language: string; onRecord: () => void };
  /** A translation is in flight or the pair is invalid — mic can't start. */
  disabled: boolean;
  onToggle: () => void;
  onAllow: () => void;
  onDismiss: () => void;
  onCancel: () => void;
}

function formatClock(ms: number): string {
  const total = Math.floor(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

/**
 * Voice input card. Permission is explained before the OS/browser prompt and
 * every refusal leaves a way forward (Settings, retry, cancel, or typing instead).
 */
export default function VoiceInputPanel({
  supported,
  asrAvailable,
  state,
  sourceName,
  recordingLanguage,
  reply,
  disabled,
  onToggle,
  onAllow,
  onDismiss,
  onCancel,
}: Props) {
  if (!supported || !asrAvailable) {
    return (
      <View style={styles.card}>
        <View style={styles.infoRow} accessible>
          <MicOff color={COLORS.subtitle} size={22} />
          <View style={styles.flex}>
            <Text style={styles.title}>
              {!supported ? "Voice input is unavailable on this device" : "Voice transcription is unavailable right now"}
            </Text>
            <Text style={styles.body}>You can type your phrase above or use offline Hindi phrases below.</Text>
          </View>
        </View>
      </View>
    );
  }

  if (state.kind === "primer") {
    return (
      <View style={styles.card}>
        <Text style={styles.title} accessibilityRole="header">
          Use your microphone?
        </Text>
        <Text style={styles.body}>
          Aaroh only listens while you are recording. Your clip (up to{" "}
          {MAX_RECORDING_MS / 1000} seconds) is sent to our AI translation service to
          transcribe your speech and is not stored.
        </Text>
        <View style={styles.buttonRow}>
          <PressableScale
            style={styles.primary}
            onPress={onAllow}
            accessibilityRole="button"
            accessibilityLabel="Continue"
            accessibilityHint="Shows the system prompt for microphone access"
          >
            <Text style={styles.primaryText}>Continue</Text>
          </PressableScale>
          <PressableScale
            style={styles.secondary}
            onPress={onDismiss}
            accessibilityRole="button"
            accessibilityLabel="Not now"
          >
            <Text style={styles.secondaryText}>Not now</Text>
          </PressableScale>
        </View>
      </View>
    );
  }

  if (
    state.kind === "requesting" ||
    state.kind === "starting" ||
    state.kind === "processing"
  ) {
    const label =
      state.kind === "requesting"
        ? "Waiting for microphone access…"
        : state.kind === "starting"
          ? "Starting the microphone…"
          : "Preparing your recording…";
    return (
      <View style={styles.card}>
        <View style={styles.infoRow} accessibilityLiveRegion="polite">
          <ActivityIndicator color={COLORS.primary} />
          <Text style={[styles.body, styles.flex]}>{label}</Text>
        </View>
      </View>
    );
  }

  if (state.kind === "recording") {
    return (
      <View style={styles.card}>
        <View style={styles.micRow}>
          <PressableScale
            style={[styles.mic, styles.micRecording]}
            onPress={onToggle}
            accessibilityRole="button"
            accessibilityLabel="Stop recording"
            accessibilityHint="Stops recording and translates what you said"
          >
            <Square color={COLORS.white} size={24} fill={COLORS.white} />
          </PressableScale>
          <View style={styles.flex}>
            <Text style={styles.title}>
              Listening… {formatClock(state.durationMs)} /{" "}
              {formatClock(MAX_RECORDING_MS)}
            </Text>
            <Text style={styles.body}>
              Speak now ({recordingLanguage ?? sourceName}), then tap stop.
            </Text>
          </View>
          <PressableScale
            style={styles.cancelBtn}
            onPress={onCancel}
            accessibilityRole="button"
            accessibilityLabel="Cancel recording"
            accessibilityHint="Discards the current recording without translating"
          >
            <X color={COLORS.text} size={20} />
          </PressableScale>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.card}>
      {state.kind === "denied" ? (
        <View style={styles.notice} accessibilityLiveRegion="polite">
          <Text style={styles.body}>
            {state.canAskAgain
              ? "Aaroh needs microphone access to hear your phrase. Tap the mic to try again, or type your phrase above."
              : "Microphone access is turned off. Turn it on in your settings to speak, or type your phrase above."}
          </Text>
          {!state.canAskAgain && Platform.OS !== "web" ? (
            <PressableScale
              style={styles.secondary}
              onPress={() => {
                Linking.openSettings().catch(() => {});
              }}
              accessibilityRole="button"
              accessibilityLabel="Open Settings"
              accessibilityHint="Opens this app's settings so you can allow the microphone"
            >
              <Text style={styles.secondaryText}>Open Settings</Text>
            </PressableScale>
          ) : null}
        </View>
      ) : null}

      {state.kind === "error" ? (
        <View style={styles.notice} accessibilityLiveRegion="polite">
          <Text style={styles.body}>{state.message}</Text>
        </View>
      ) : null}

      <View style={styles.micRow}>
        <PressableScale
          style={[styles.mic, disabled && styles.micDisabled]}
          onPress={onToggle}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel={`Speak in ${sourceName}`}
          accessibilityHint="Records your voice and translates it"
          accessibilityState={{ disabled }}
        >
          <Mic color={COLORS.background} size={26} />
        </PressableScale>
        <View style={styles.flex}>
          <Text style={styles.title}>{reply ? "Conversation" : "Speak instead"}</Text>
          <Text style={styles.body}>{reply
            ? `Record in ${sourceName}, or pass the phone and tap Reply. Stop recording to translate.`
            : `Tap the mic to record (${sourceName}). You can edit the transcript afterward.`}</Text>
        </View>
      </View>
      {reply && <PressableScale style={styles.secondary} onPress={reply.onRecord} disabled={disabled}
        accessibilityRole="button" accessibilityState={{ disabled }}>
        <Text style={styles.secondaryText}>Reply in {reply.language}</Text>
      </PressableScale>}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: SPACING.md,
    gap: SPACING.sm + SPACING.xs,
    backgroundColor: COLORS.surface,
    borderColor: COLORS.borderSoft,
    borderRadius: 16,
  },
  flex: {
    flex: 1,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.sm + SPACING.xs,
  },
  micRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: SPACING.md,
  },
  mic: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.primary,
  },
  micRecording: {
    backgroundColor: COLORS.error,
  },
  micDisabled: {
    opacity: 0.4,
  },
  cancelBtn: {
    minWidth: TOUCH_TARGET,
    minHeight: TOUCH_TARGET,
    borderRadius: TOUCH_TARGET / 2,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  notice: {
    gap: SPACING.sm,
  },
  title: {
    color: COLORS.text,
    fontSize: FONT_SIZE.body,
    lineHeight: 22,
    fontFamily: FONT_FAMILY.displayBold,
  },
  body: {
    color: COLORS.subtitle,
    fontFamily: FONT_FAMILY.sans,
    fontSize: FONT_SIZE.caption + 1,
    lineHeight: 20,
  },
  buttonRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: SPACING.sm,
  },
  primary: {
    minHeight: TOUCH_TARGET,
    justifyContent: "center",
    paddingHorizontal: SPACING.lg - SPACING.xs,
    borderRadius: 22,
    backgroundColor: COLORS.primary,
  },
  primaryText: {
    color: COLORS.background,
    fontFamily: FONT_FAMILY.sansBold,
    fontSize: FONT_SIZE.body,
  },
  secondary: {
    alignSelf: "flex-start",
    minHeight: TOUCH_TARGET,
    justifyContent: "center",
    paddingHorizontal: SPACING.lg - SPACING.xs,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  secondaryText: {
    color: COLORS.text,
    fontFamily: FONT_FAMILY.sansSemiBold,
    fontSize: FONT_SIZE.body,
  },
});
