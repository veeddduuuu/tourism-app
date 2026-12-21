import { useCallback, useEffect, useRef, useState } from "react";
import { Platform } from "react-native";
import { Audio } from "expo-av";

export interface RecordedAudio {
  audioBase64: string;
  audioFormat: "wav" | "m4a" | "webm";
  durationSeconds: number;
}

function webRecordingSupported(): boolean {
  if (Platform.OS !== "web") return false;
  return (
    typeof navigator !== "undefined" &&
    typeof navigator.mediaDevices?.getUserMedia === "function" &&
    typeof MediaRecorder !== "undefined"
  );
}

/**
 * Voice input is supported on iOS (WAV), Android (M4A/AAC), and Web (WebM via
 * MediaRecorder), all accepted by OpenRouter's /api/v1/audio/transcriptions.
 */
export const VOICE_INPUT_SUPPORTED =
  Platform.OS === "ios" || Platform.OS === "android" || webRecordingSupported();

export const VOICE_SAMPLE_RATE = 16000;
export const MAX_RECORDING_MS = 60_000;
const MIN_RECORDING_MS = 600;

const RECORDING_OPTIONS: Audio.RecordingOptions = {
  isMeteringEnabled: false,
  ios: {
    extension: ".wav",
    outputFormat: Audio.IOSOutputFormat.LINEARPCM,
    audioQuality: Audio.IOSAudioQuality.HIGH,
    sampleRate: VOICE_SAMPLE_RATE,
    numberOfChannels: 1,
    bitRate: VOICE_SAMPLE_RATE * 16,
    linearPCMBitDepth: 16,
    linearPCMIsBigEndian: false,
    linearPCMIsFloat: false,
  },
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
  /** Explaining why we need the mic, before the OS/browser prompt. */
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
  /** User accepted the explanation — show the OS/browser permission prompt. */
  allow: () => void;
  /** Close the explanation or a message without recording. */
  dismiss: () => void;
  /** Stop and discard any recording without sending it. */
  cancel: () => void;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read the recording"));
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== "string") {
        reject(new Error("Unexpected recording data"));
        return;
      }
      resolve(result.slice(result.indexOf(",") + 1));
    };
    reader.readAsDataURL(blob);
  });
}

function readFileAsBase64(uri: string): Promise<string> {
  return fetch(uri)
    .then((res) => res.blob())
    .then(blobToBase64);
}

async function releaseNative(recording: Audio.Recording): Promise<number> {
  let durationMs = 0;
  try {
    const status = await recording.stopAndUnloadAsync();
    durationMs = status.durationMillis;
  } catch {
    // Stopping too soon after start rejects; clip is unusable anyway.
  }
  await Audio.setAudioModeAsync({ allowsRecordingIOS: false }).catch(() => {});
  return durationMs;
}

export function useVoiceInput(
  onRecorded: (audio: RecordedAudio) => void
): VoiceInput {
  const [state, setState] = useState<VoiceState>({ kind: "idle" });

  const recordingRef = useRef<Audio.Recording | null>(null);
  const webRecorderRef = useRef<MediaRecorder | null>(null);
  const webStreamRef = useRef<MediaStream | null>(null);
  const webChunksRef = useRef<Blob[]>([]);
  const webStartedAtRef = useRef<number>(0);
  const webTickRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const sessionRef = useRef(0);
  const busyRef = useRef(false);
  const mountedRef = useRef(true);
  const autoStopRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onRecordedRef = useRef(onRecorded);
  onRecordedRef.current = onRecorded;

  const clearTimers = useCallback(() => {
    if (autoStopRef.current) {
      clearTimeout(autoStopRef.current);
      autoStopRef.current = null;
    }
    if (webTickRef.current) {
      clearInterval(webTickRef.current);
      webTickRef.current = null;
    }
  }, []);

  const stopWebStream = useCallback(() => {
    const stream = webStreamRef.current;
    webStreamRef.current = null;
    if (stream) {
      for (const track of stream.getTracks()) {
        try {
          track.stop();
        } catch {
          // ignore
        }
      }
    }
  }, []);

  const finishWeb = useCallback(() => {
    const recorder = webRecorderRef.current;
    if (!recorder) return;
    webRecorderRef.current = null;
    clearTimers();
    const session = sessionRef.current;
    busyRef.current = true;
    setState({ kind: "processing" });

    const elapsedMs = Date.now() - webStartedAtRef.current;

    recorder.onstop = () => {
      stopWebStream();
      void (async () => {
        try {
          if (session !== sessionRef.current) return;
          if (elapsedMs < MIN_RECORDING_MS || webChunksRef.current.length === 0) {
            setState({
              kind: "error",
              message: "That was too short. Tap the mic and say your phrase.",
            });
            return;
          }
          const blob = new Blob(webChunksRef.current, { type: recorder.mimeType || "audio/webm" });
          webChunksRef.current = [];
          const audioBase64 = await blobToBase64(blob);
          if (session !== sessionRef.current) return;
          setState({ kind: "idle" });
          onRecordedRef.current({
            audioBase64,
            audioFormat: "webm",
            durationSeconds: Math.max(1, Math.round(elapsedMs / 1000)),
          });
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
      })();
    };

    try {
      if (recorder.state !== "inactive") {
        recorder.stop();
      } else {
        stopWebStream();
        busyRef.current = false;
        if (session === sessionRef.current) setState({ kind: "idle" });
      }
    } catch {
      stopWebStream();
      busyRef.current = false;
      if (session === sessionRef.current) {
        setState({ kind: "error", message: "Couldn't finish recording. Please try again." });
      }
    }
  }, [clearTimers, stopWebStream]);

  const finishNative = useCallback(async () => {
    const recording = recordingRef.current;
    if (!recording) return;
    recordingRef.current = null;
    clearTimers();
    const session = sessionRef.current;
    busyRef.current = true;
    setState({ kind: "processing" });

    try {
      const durationMs = await releaseNative(recording);
      const uri = recording.getURI();
      if (session !== sessionRef.current) return;

      if (!uri || durationMs < MIN_RECORDING_MS) {
        setState({
          kind: "error",
          message: "That was too short. Tap the mic and say your phrase.",
        });
        return;
      }

      const audioBase64 = await readFileAsBase64(uri);
      if (session !== sessionRef.current) return;

      setState({ kind: "idle" });
      onRecordedRef.current({
        audioBase64,
        audioFormat: Platform.OS === "ios" ? "wav" : "m4a",
        durationSeconds: Math.max(1, Math.round(durationMs / 1000)),
      });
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
  }, [clearTimers]);

  const beginWeb = useCallback(async () => {
    const session = sessionRef.current;
    setState({ kind: "starting" });
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (session !== sessionRef.current) {
        for (const t of stream.getTracks()) t.stop();
        return;
      }
      webStreamRef.current = stream;
      webChunksRef.current = [];
      const mimeType =
        typeof MediaRecorder.isTypeSupported === "function" &&
        MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
          ? "audio/webm;codecs=opus"
          : "audio/webm";
      const recorder = new MediaRecorder(stream, { mimeType });
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) webChunksRef.current.push(ev.data);
      };
      webRecorderRef.current = recorder;
      webStartedAtRef.current = Date.now();
      recorder.start(250);
      setState({ kind: "recording", durationMs: 0 });
      webTickRef.current = setInterval(() => {
        if (!mountedRef.current || session !== sessionRef.current) return;
        setState((prev) =>
          prev.kind === "recording"
            ? { kind: "recording", durationMs: Date.now() - webStartedAtRef.current }
            : prev
        );
      }, 250);
      autoStopRef.current = setTimeout(() => {
        finishWeb();
      }, MAX_RECORDING_MS);
    } catch (err) {
      stopWebStream();
      if (session !== sessionRef.current) return;
      const name = err instanceof Error ? err.name : "";
      if (name === "NotAllowedError" || name === "PermissionDeniedError") {
        setState({ kind: "denied", canAskAgain: false });
      } else {
        setState({
          kind: "error",
          message: "Couldn't start the microphone. Check your browser microphone settings or type your phrase.",
        });
      }
    }
  }, [finishWeb, stopWebStream]);

  const beginNative = useCallback(async () => {
    const session = sessionRef.current;
    setState({ kind: "starting" });
    try {
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });
      const { recording } = await Audio.Recording.createAsync(
        RECORDING_OPTIONS,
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

      if (session !== sessionRef.current) {
        await releaseNative(recording);
        return;
      }

      recordingRef.current = recording;
      setState({ kind: "recording", durationMs: 0 });
      autoStopRef.current = setTimeout(() => {
        void finishNative();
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
  }, [finishNative]);

  const allow = useCallback(() => {
    if (busyRef.current) return;
    busyRef.current = true;
    setState({ kind: "requesting" });

    const session = sessionRef.current;
    if (Platform.OS === "web") {
      void (async () => {
        try {
          await beginWeb();
        } finally {
          busyRef.current = false;
        }
      })();
      return;
    }

    void (async () => {
      try {
        const permission = await Audio.requestPermissionsAsync();
        if (session !== sessionRef.current) return;
        if (permission.granted) {
          await beginNative();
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
  }, [beginNative, beginWeb]);

  const toggle = useCallback(() => {
    if (!VOICE_INPUT_SUPPORTED) return;
    if (Platform.OS === "web") {
      if (webRecorderRef.current) {
        finishWeb();
        return;
      }
      if (busyRef.current) return;
      allow();
      return;
    }

    if (recordingRef.current) {
      void finishNative();
      return;
    }
    if (busyRef.current) return;
    busyRef.current = true;

    const session = sessionRef.current;
    void (async () => {
      let request = false;
      try {
        const permission = await Audio.getPermissionsAsync();
        if (session !== sessionRef.current) return;
        if (permission.granted) {
          await beginNative();
        } else if (!permission.canAskAgain) {
          setState({ kind: "denied", canAskAgain: false });
        } else {
          request = true;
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
        if (request && session === sessionRef.current) allow();
      }
    })();
  }, [allow, beginNative, finishNative, finishWeb]);


  const dismiss = useCallback(() => {
    if (recordingRef.current || webRecorderRef.current) return;
    setState({ kind: "idle" });
  }, []);

  const cancel = useCallback(() => {
    sessionRef.current += 1;
    clearTimers();
    const recording = recordingRef.current;
    recordingRef.current = null;
    if (recording) void releaseNative(recording);

    const webRec = webRecorderRef.current;
    webRecorderRef.current = null;
    webChunksRef.current = [];
    if (webRec) {
      webRec.onstop = null;
      try {
        if (webRec.state !== "inactive") webRec.stop();
      } catch {
        // ignore
      }
    }
    stopWebStream();
    busyRef.current = false;
    if (mountedRef.current) setState({ kind: "idle" });
  }, [clearTimers, stopWebStream]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      sessionRef.current += 1;
      clearTimers();
      const recording = recordingRef.current;
      recordingRef.current = null;
      if (recording) void releaseNative(recording);
      const webRec = webRecorderRef.current;
      webRecorderRef.current = null;
      if (webRec) {
        webRec.onstop = null;
        try {
          if (webRec.state !== "inactive") webRec.stop();
        } catch {
          // ignore
        }
      }
      stopWebStream();
    };
  }, [clearTimers, stopWebStream]);

  return { state, toggle, allow, dismiss, cancel };
}
