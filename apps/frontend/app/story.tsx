import TranslateAction from "../components/common/TranslateAction";
import React, { useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Audio } from 'expo-av';
import * as Speech from 'expo-speech';

import JourneyScreen, { Action, QueryFeedback, journeyStyles as s } from '../components/common/JourneyScreen';
import { getStory } from '../services/endpoints';
import { useApiQuery } from '../hooks/useApiQuery';
import { useAppStore } from '../stores/appStore';

export default function StoryScreen() {
  const params = useLocalSearchParams<{ state?: string }>();
  const destinationState = useAppStore(store => store.destinationState);
  const state = (typeof params.state === 'string' && params.state.trim()) || destinationState || 'Maharashtra';
  const { data: story, loading, error, refetch } = useApiQuery(signal => getStory(state, signal), [state]);
  const sound = useRef<Audio.Sound | null>(null);
  const generation = useRef(0);
  const audioStartTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clearAudioTimer = () => {
    if (audioStartTimer.current) clearTimeout(audioStartTimer.current);
    audioStartTimer.current = null;
  };
  const [audioState, setAudioState] = useState<'idle' | 'loading' | 'playing' | 'error'>('idle');

  useEffect(() => {
    setAudioState('idle');
    return () => {
      clearAudioTimer();
      generation.current += 1;
      Speech.stop();
      const current = sound.current;
      sound.current = null;
      if (current) void current.unloadAsync();
    };
  }, [story?.narration, story?.audioUrl]);

  const stop = async () => {
    clearAudioTimer();
    generation.current += 1;
    Speech.stop();
    const current = sound.current;
    sound.current = null;
    if (current) await current.unloadAsync();
    setAudioState('idle');
  };

  const play = async () => {
    if (!story?.narration || audioState === 'loading') return;
    setAudioState('loading');
    const startedIn = generation.current;
    audioStartTimer.current = setTimeout(() => {
      if (startedIn !== generation.current) return;
      generation.current += 1;
      void Speech.stop();
      const current = sound.current;
      sound.current = null;
      if (current) void current.unloadAsync();
      setAudioState('error');
    }, 8000);
    try {
      if (story.audioUrl) {
        const { sound: playback } = await Audio.Sound.createAsync({ uri: story.audioUrl });
        if (startedIn !== generation.current) { await playback.unloadAsync(); return; }
        sound.current = playback;
        playback.setOnPlaybackStatusUpdate(status => {
          if (startedIn === generation.current && status.isLoaded && status.didJustFinish) setAudioState('idle');
        });
        await playback.playAsync();
        clearAudioTimer();
        if (startedIn === generation.current) setAudioState('playing');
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
      if (startedIn === generation.current) setAudioState('error');
    }
  };

  return <JourneyScreen title={story?.title ?? `A story of ${state}`} intro="Listen to a cultural narration and trace the catalog sources behind it. AI storytelling may contain mistakes; check the linked records for context.">
    {state === 'Maharashtra' && !destinationState && !params.state ? <Text style={s.muted}>Showing Maharashtra as an example. Choose a state to hear another story.</Text> : null}
    <QueryFeedback loading={loading} error={error} retry={refetch} />
    {!loading && !error && story ? <>
      <View style={s.panel}>
        <Text style={s.tag}>{story.grounded ? 'AI NARRATION · CATALOG GROUNDED' : 'AI NARRATION · UNGROUNDED'}</Text>
        <Text style={s.heading}>{story.monument || state}</Text>
        {story.grounded === false ? <Text style={s.muted}>{story.notice || 'No supporting catalog record was found for this narration.'}</Text> : null}
        <Text selectable style={s.muted}>{story.narration}</Text>
        <TranslateAction text={story.narration} />
        <View style={s.row}>
          <Action title={audioState === 'loading' ? 'Preparing audio…' : 'Read aloud'} disabled={audioState === 'loading' || audioState === 'playing'} onPress={() => { void play(); }} />
          {audioState === 'playing' ? <Action title="Stop audio" onPress={() => { void stop(); }} /> : null}
        </View>
        {audioState === 'error' ? <Text accessibilityLiveRegion="polite" style={s.muted}>Audio is unavailable on this device. The story text remains available above.</Text> : null}
        {!story.audioUrl ? <Text style={s.muted}>Read aloud uses your device voice if supported. No recorded narration is attached to this story.</Text> : null}
      </View>
      <View style={s.panel}>
        <Text style={s.heading}>Catalog sources</Text>
        {story.sources?.length ? story.sources.map(source => <Action key={`${source.type}-${source.id}`} title={`${source.type === 'place' ? 'Place' : 'History'} · ${source.title} →`} onPress={() => router.push((source.type === 'place' ? `/destination/${source.id}` : `/history/${source.id}`) as never)} />) : <Text style={s.muted}>No catalog sources were provided. This narration is not a verified historical account.</Text>}
      </View>
    </> : null}
    <Action title="Browse states" onPress={() => router.push('/states' as never)} />
  </JourneyScreen>;
}
