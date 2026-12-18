import { useState } from 'react';
import { Switch, View } from 'react-native';
import { router } from 'expo-router';
import Text from '../common/ReadableText';
import { desk, DeskButton, PlanningDesk } from '../trip/PlanningDesk';
import { GUIDE as G } from '../../constants/colors';
import { setSuvidha, suvidhaError, useSuvidha } from '../../stores/suvidhaStore';

const options = [
  ['largeText', 'Larger text', 'Enlarge text in supported guides, trip planning and your library.'],
  ['reducedMotion', 'Reduced motion', 'Skip button scaling and planner entrance animations.'],
  ['relaxedPace', 'Relaxed pace', 'Allow more time for breaks in new plans. Existing trips keep their pace.'],
] as const;

export default function Suvidha() {
  const prefs = useSuvidha();
  const [feedback, setFeedback] = useState('');
  const [saving, setSaving] = useState(false);
  return (
    <PlanningDesk title="Suvidha" heading="Travel preferences"
      onBack={() => router.canGoBack() ? router.back() : router.replace('/profile')}>
      <Text style={desk.note}>Your choices are saved on this device.</Text>
      {options.map(([key,label,detail]) => (
        <View key={key} style={[desk.surface, desk.row]}>
          <View style={{ flex: 1, gap: 6 }}>
            <Text style={desk.label}>{label}</Text>
            <Text style={desk.note}>{detail}</Text>
          </View>
          <Switch accessibilityLabel={label} accessibilityHint={detail}
            trackColor={{false:G.edge,true:G.action}} value={prefs[key]}
            disabled={saving || !!suvidhaError()}
            onValueChange={async value => {
              setSaving(true);
              try {
                await setSuvidha(key,value);
                setFeedback(label + (value ? ' on' : ' off'));
              } catch {
                setFeedback('Could not save this change. Your previous settings are kept.');
              } finally { setSaving(false); }
            }} />
        </View>
      ))}
      <Text accessibilityLiveRegion="polite" style={desk.note}>{suvidhaError() || feedback}</Text>
      <DeskButton quiet title="Open trip planner" onPress={() => router.push('/trip-preferences')} />
    </PlanningDesk>
  );
}
