import { useCallback, useEffect, useRef, useState } from "react";
import { Platform } from "react-native";
import { Audio } from "expo-av";

/**
 * Voice input for the Translate tab: record a short clip with expo-av and
 * hand it over as base64 WAV.
 *
 * The backend sends audio straight to Bhashini ASR as WAV, 16 kHz, mono.
 * expo-av can only write linear-PCM WAV on iOS — Android's MediaRecorder has
 * no PCM encoder and web records WebM — so voice input is iOS-only until
 * another format is validated end to end with the backend.
 */
export const VOICE_INPUT_SUPPORTED = Platform.OS === "ios";

export const VOICE_SAMPLE_RATE = 16000;
export const MAX_RECORDING_MS = 30_000;
const MIN_RECORDING_MS = 600;

const WAV_16K_MONO: Audio.RecordingOptions = {
  isMeteringEnabled: false,
  ios: {
    // AVAudioRecorder picks the container from the extension: .wav → RIFF/WAVE.
    extension: ".wav",
    outputFormat: Audio.IOSOutputFormat.LINEARPCM,
    audioQuality: Audio.IOSAudioQuality.HIGH,
    sampleRate: VOICE_SAMPLE_RATE,
    numberOfChannels: 1,
    bitRate: VOICE_SAMPLE_RATE * 16, // ignored for PCM, required by the type
    linearPCMBitDepth: 16,
    linearPCMIsBigEndian: false,
    linearPCMIsFloat: false,
  },
  // Never used (voice input is gated to iOS) but the type requires it.
  android: {
    extension: ".m4a",
    outputFormat: Audio.AndroidOutputFormat.MPEG_4,
    audioEncoder: Audio.AndroidAudioEncoder.AAC,
    sampleRate: VOICE_SAMPLE_RATE,
    numberOfChannels: 1,
    bitRate: 64000,
  },
  web: {},
};

export type VoiceState =
  | { kind: "idle" }
  /** Explaining why we need the mic, before the OS prompt. */
  | { kind: "primer" }
  | { kind: "requesting" }
  | { kind: "denied"; canAskAgain: boolean }
  | { kind: "starting" }
  | { kind: "recording"; durationMs: number }
  | { kind: "processing" }
  | { kind: "error"; message: string };

export interface VoiceInput {
  state: VoiceState;
  /** Mic button: starts (checking permission first) or stops a recording. */
  toggle: () => void;
  /** User accepted the explanation — show the OS permission prompt. */
  allow: () => void;
  /** Close the explanation or a message without recording. */
  dismiss: () => void;
  /** Stop and discard any recording (tab blur). */
  cancel: () => void;
}

/** Reads a local file into base64 without expo-file-system. */
function readFileAsBase64(uri: string): Promise<string> {
  return fetch(uri)
    .then((res) => res.blob())
    .then(
      (blob) =>
        new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onerror = () => reject(new Error("Could not read the recording"));
          reader.onload = () => {
            const result = reader.result;
            if (typeof result !== "string") {
              reject(new Error("Unexpected recording data"));
              return;
            }
            // Data URL: "data:audio/wav;base64,<payload>"
            resolve(result.slice(result.indexOf(",") + 1));
          };
          reader.readAsDataURL(blob);
        })
    );
}

/** "RIFF" at byte 0 and "WAVE" at byte 8, checked on the base64 text. */
function looksLikeWav(base64: string): boolean {
  return base64.startsWith("UklGR") && base64.slice(12, 16) === "QVZF";
}

/** Stops the recorder and gives iOS playback back to the speaker. */
async function release(recording: Audio.Recording): Promise<number> {
  let durationMs = 0;
  try {
    const status = await recording.stopAndUnloadAsync();
    durationMs = status.durationMillis;
  } catch {
    // Stopping too soon after start rejects; the clip is unusable anyway.
  }
  await Audio.setAudioModeAsync({ allowsRecordingIOS: false }).catch(() => {});
  return durationMs;
}

export function useVoiceInput(
  onRecorded: (audioBase64: string) => void
): VoiceInput {
  const [state, setState] = useState<VoiceState>({ kind: "idle" });

  const recordingRef = useRef<Audio.Recording | null>(null);
  // Bumped by cancel/unmount so in-flight async steps know to bail out.
  const sessionRef = useRef(0);
  const busyRef = useRef(false);
  const mountedRef = useRef(true);
  const autoStopRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onRecordedRef = useRef(onRecorded);
  onRecordedRef.current = onRecorded;

  const clearAutoStop = useCallback(() => {
    if (autoStopRef.current) {
      clearTimeout(autoStopRef.current);
      autoStopRef.current = null;
    }
  }, []);

  const finish = useCallback(async () => {
    const recording = recordingRef.current;
    if (!recording) return;
    recordingRef.current = null;
    clearAutoStop();
    const session = sessionRef.current;
    busyRef.current = true;
    setState({ kind: "processing" });

    try {
      const durationMs = await release(recording);
      const uri = recording.getURI();
      if (session !== sessionRef.current) return;

      if (!uri || durationMs < MIN_RECORDING_MS) {
        setState({
          kind: "error",
          message: "That was too short. Tap the mic and say your phrase.",
        });
        return;
      }

      const audio = await readFileAsBase64(uri);
      if (session !== sessionRef.current) return;

      // Never send a format the backend hasn't been validated against.
      if (!looksLikeWav(audio)) {
        setState({
          kind: "error",
          message:
            "The recording wasn't in a format we can translate. Please type your phrase instead.",
        });
        return;
      }

      setState({ kind: "idle" });
      onRecordedRef.current(audio);
    } catch {
      if (session === sessionRef.current) {
        setState({
          kind: "error",
          message: "Couldn't read the recording. Please try again.",
        });
      }
    } finally {
      busyRef.current = false;
    }
  }, [clearAutoStop]);

  const begin = useCallback(async () => {
    const session = sessionRef.current;
    setState({ kind: "starting" });
    try {
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });
      const { recording } = await Audio.Recording.createAsync(
        WAV_16K_MONO,
        (status) => {
          if (!status.isRecording || !mountedRef.current) return;
          setState((prev) =>
            prev.kind === "recording"
              ? { kind: "recording", durationMs: status.durationMillis }
              : prev
          );
        },
        250
      );

      // Cancelled (tab blur / unmount) while the recorder was starting.
      if (session !== sessionRef.current) {
        await release(recording);
        return;
      }

      recordingRef.current = recording;
      setState({ kind: "recording", durationMs: 0 });
      autoStopRef.current = setTimeout(() => {
        void finish();
      }, MAX_RECORDING_MS);
    } catch {
      await Audio.setAudioModeAsync({ allowsRecordingIOS: false }).catch(() => {});
      if (session === sessionRef.current) {
        setState({
          kind: "error",
          message:
            "Couldn't start the microphone. Close other apps that may be using it and try again.",
        });
      }
    }
  }, [finish]);

  const toggle = useCallback(() => {
    if (!VOICE_INPUT_SUPPORTED) return;
    if (recordingRef.current) {
      void finish();
      return;
    }
    if (busyRef.current) return;
    busyRef.current = true;

    const session = sessionRef.current;
    void (async () => {
      try {
        // Permission is only ever asked from here, i.e. after a mic tap.
        const permission = await Audio.getPermissionsAsync();
        if (session !== sessionRef.current) return;
        if (permission.granted) {
          await begin();
        } else if (!permission.canAskAgain) {
          setState({ kind: "denied", canAskAgain: false });
        } else {
          setState({ kind: "primer" });
        }
      } catch {
        if (session === sessionRef.current) {
          setState({
            kind: "error",
            message: "Couldn't check microphone access. Please try again.",
          });
        }
      } finally {
        busyRef.current = false;
      }
    })();
  }, [begin, finish]);

  const allow = useCallback(() => {
    if (busyRef.current) return;
    busyRef.current = true;
    setState({ kind: "requesting" });

    const session = sessionRef.current;
    void (async () => {
      try {
        const permission = await Audio.requestPermissionsAsync();
        if (session !== sessionRef.current) return;
        if (permission.granted) {
          await begin();
        } else {
          setState({ kind: "denied", canAskAgain: permission.canAskAgain });
        }
      } catch {
        if (session === sessionRef.current) {
          setState({
            kind: "error",
            message: "Couldn't ask for microphone access. Please try again.",
          });
        }
      } finally {
        busyRef.current = false;
      }
    })();
  }, [begin]);

  const dismiss = useCallback(() => {
    if (recordingRef.current) return;
    setState({ kind: "idle" });
  }, []);

  const cancel = useCallback(() => {
    sessionRef.current += 1;
    clearAutoStop();
    const recording = recordingRef.current;
    recordingRef.current = null;
    if (recording) void release(recording);
    if (mountedRef.current) setState({ kind: "idle" });
  }, [clearAutoStop]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      sessionRef.current += 1;
      clearAutoStop();
      const recording = recordingRef.current;
      recordingRef.current = null;
      if (recording) void release(recording);
    };
  }, [clearAutoStop]);

  return { state, toggle, allow, dismiss, cancel };
}
