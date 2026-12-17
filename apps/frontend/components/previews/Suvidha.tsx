import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { router } from 'expo-router';
import { Action, useJourneyStyles } from '../common/JourneyScreen';
import { setSuvidha, suvidhaError, useSuvidha } from '../../stores/suvidhaStore';
export default function Suvidha() {
  const s = useJourneyStyles(); const prefs = useSuvidha(); const [feedback, setFeedback] = useState('');
  const [saving, setSaving] = useState(false);
  return <View style={s.panel}>
    <Text style={s.tag}>SUVIDHA / YOUR TRAVEL PREFERENCES</Text>
    <Text style={s.heading}>Make the journey easier to read</Text>
    <Text style={s.muted}>Preferences stay on this device. Larger text applies to Home, Explore, trip planning and travel guides. Reduced motion removes shared button scaling and planner entrance animations. Relaxed pace supplies the default for new plans; a resumed plan keeps its own pace.</Text>
    <View style={s.row}>{([
      ['largeText', 'Larger text'], ['reducedMotion', 'Reduced motion'], ['relaxedPace', 'Relaxed pace'],
    ] as const).map(([key,label]) => <Action key={key} title={`${prefs[key] ? '✓ ' : ''}${label}`} disabled={saving || !!suvidhaError()} onPress={async () => { setSaving(true); try { await setSuvidha(key, !prefs[key]); setFeedback('Preferences updated.'); } catch { setFeedback('Unable to save preferences. Your previous settings are kept.'); } finally { setSaving(false); } }}/>)}</View>
    <Text style={s.muted}>A comfortable day leaves time for breaks. Venue wheelchair and step-free access must be confirmed with each venue; preferences do not verify facilities. Other screen text and animations are still being adapted.</Text>
    {!!(feedback || suvidhaError()) && <Text accessibilityLiveRegion="polite" style={s.muted}>{suvidhaError() || feedback}</Text>}
    <Action title="Open trip planner" onPress={() => router.push('/trip-preferences')}/>
  </View>;
}
