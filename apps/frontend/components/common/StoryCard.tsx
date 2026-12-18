import { useCallback, useRef, useState } from "react";
import { View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { Audio } from "expo-av";
import * as Speech from "expo-speech";
import type { Story } from "../../services/contracts";
import { Action, guideStyles as s } from "./JourneyScreen";
import Text from "./ReadableText";
import TranslateAction from "./TranslateAction";

export default function StoryCard({ story }: { story: Omit<Story, "state"> }) {
  const sound = useRef<Audio.Sound | null>(null);
  const generation = useRef(0);
  const audioStartTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clearAudioTimer = () => {
    if (audioStartTimer.current) clearTimeout(audioStartTimer.current);
    audioStartTimer.current = null;
  };
  const [audioState, setAudioState] = useState<'idle' | 'loading' | 'playing' | 'error'>('idle');

  useFocusEffect(useCallback(() => {
    setAudioState('idle');
    return () => {
      clearAudioTimer();
      generation.current += 1;
      Speech.stop().catch(() => {});
      const current = sound.current;
      sound.current = null;
      if (current) void current.unloadAsync().catch(() => {});
    };
  }, []));

  const stop = async () => {
    clearAudioTimer();
    generation.current += 1;
    Speech.stop().catch(() => {});
    const current = sound.current;
    sound.current = null;
    if (current) await current.unloadAsync().catch(() => {});
    setAudioState('idle');
  };

  const play = async () => {
    if (!story.narration || audioState === 'loading') return;
    setAudioState('loading');
    const startedIn = ++generation.current;
    audioStartTimer.current = setTimeout(() => {
      if (startedIn !== generation.current) return;
      generation.current += 1;
      void Speech.stop().catch(() => {});
      const current = sound.current;
      sound.current = null;
      if (current) void current.unloadAsync().catch(() => {});
      setAudioState('error');
    }, 8000);
    try {
      if (story.audioUrl) {
        const { sound: playback } = await Audio.Sound.createAsync({ uri: story.audioUrl });
        if (startedIn !== generation.current) { await playback.unloadAsync(); return; }
        sound.current = playback;
        playback.setOnPlaybackStatusUpdate(status => {
          if (startedIn !== generation.current || sound.current !== playback) return;
          if (status.isLoaded ? status.didJustFinish : status.error) {
            sound.current = null;
            clearAudioTimer();
            void playback.unloadAsync().catch(() => {});
            setAudioState(status.isLoaded ? 'idle' : 'error');
          }
        });
        await playback.playAsync();
        clearAudioTimer();
        if (startedIn === generation.current && sound.current === playback) setAudioState('playing');
      } else {
        const voices = await Promise.race([
          Speech.getAvailableVoicesAsync(),
          new Promise<Speech.Voice[]>(resolve => setTimeout(() => resolve([]), 1500)),
        ]);
        if (startedIn !== generation.current) return;
        const voice = voices.find(item => item.language.toLowerCase() === 'en-in')
          ?? voices.find(item => item.language.toLowerCase().startsWith('en'));
        if (!voice) {
          clearAudioTimer();
          setAudioState('error');
          return;
        }
        const update = (state: 'idle' | 'playing' | 'error') => {
          if (startedIn !== generation.current) return;
          clearAudioTimer();
          setAudioState(state);
        };
        Speech.speak(story.narration, {
          rate: 0.92,
          language: 'en-IN',
          voice: voice?.identifier,
          onStart: () => update('playing'),
          onDone: () => update('idle'),
          onStopped: () => update('idle'),
          onError: () => update('error'),
        });
      }
    } catch {
      clearAudioTimer();
      if (startedIn === generation.current) {
        const current = sound.current;
        sound.current = null;
        if (current) void current.unloadAsync().catch(() => {});
        setAudioState('error');
      }
    }
  };

  return <View style={s.group}>
    {!!story.monument && <Text style={s.heading}>{story.monument}</Text>}
    <Text style={s.secondary}>{story.grounded && story.sources?.length ?
      "AI narration based on the sources below. Details may be inaccurate." :
      "AI narration without verified supporting sources. Treat this as an imagined account."}</Text>
    <View style={s.row}>
      {audioState === "playing" ?
        <Action title="Stop audio" onPress={stop} /> : <Action title="Read aloud" loading={audioState === "loading"} onPress={play} />}
      <TranslateAction text={story.narration} />
    </View>
    {audioState === "loading" && <Text style={s.body}>Preparing audio…</Text>}
    {audioState === "error" && <Text accessibilityLiveRegion="polite" style={s.body}>Audio is unavailable on this device. You can still read the story.</Text>}
    <Text selectable style={s.body}>{story.narration}</Text>
    {!!story.sources?.length && <Text style={s.heading}>Sources</Text>}
    {story.sources?.map(source => <Action key={source.type + source.id} title={source.title} onPress={() =>
      router.push(source.type === "place" ? `/destination/${source.id}` : `/history/${source.id}`)} />)}
  </View>;
}
