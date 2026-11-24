import React, { useState } from 'react';
import { Platform, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Action, useJourneyStyles } from '../common/JourneyScreen';
import { setSuvidha, suvidhaError, useSuvidha } from '../../stores/suvidhaStore';
export default function Suvidha() {
  const s = useJourneyStyles(); const prefs = useSuvidha(); const [feedback, setFeedback] = useState('');
  return <View style={s.panel}>
    <Text style={s.tag}>SUVIDHA / YOUR TRAVEL PREFERENCES</Text>
    <Text style={s.heading}>Make the journey easier to read</Text>
    <Text style={s.muted}>{Platform.OS === 'web' ? 'Preferences stay on this browser after reload.' : 'Preferences apply to this session; native persistence is pending.'} Larger text applies to Journey screens, including this page, Safarnama and your manual Passport. Reduced motion removes shared button scaling and planner entrance animations. Relaxed pace supplies the default for new plans; a resumed plan keeps its own pace.</Text>
    <View style={s.row}>{([
      ['largeText', 'Larger text'], ['reducedMotion', 'Reduced motion'], ['relaxedPace', 'Relaxed pace'],
    ] as const).map(([key,label]) => <Action key={key} title={`${prefs[key] ? '✓ ' : ''}${label}`} disabled={!!suvidhaError()} onPress={() => { try { setSuvidha(key, !prefs[key]); setFeedback('Preferences updated.'); } catch { setFeedback('Unable to save preferences. Your previous settings are kept.'); } }}/>)}</View>
    <Text style={s.muted}>A comfortable day leaves time for breaks. Venue wheelchair and step-free access must be confirmed with each venue; preferences do not verify facilities. Other screen text and animations are still being adapted.</Text>
    {!!(feedback || suvidhaError()) && <Text accessibilityLiveRegion="polite" style={s.muted}>{suvidhaError() || feedback}</Text>}
    <Action title="Open trip planner" onPress={() => router.push('/trip-preferences')}/>
  </View>;
}
