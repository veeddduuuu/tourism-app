import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { GUIDE as G } from '../../constants/colors';
import { CURATED_BY_ID } from '../../constants/curatedMedia';
import { useAppStore } from '../../stores/appStore';
import { useSuvidha } from '../../stores/suvidhaStore';
import { validDate, type Entry, type Item } from '../../lib/wishlist/collection';
import { Action, guideStyles as s } from '../common/JourneyScreen';
import Text from '../common/ReadableText';
import { PlacePreviewCard } from '../common/PlaceCarousel';

export function Field({ label, value, change, max = 80 }: {
  label: string; value: string; change: (value: string) => void; max?: number;
}) {
  const { largeText } = useSuvidha();
  return <View>
    <Text style={s.secondary}>{label}</Text>
    <TextInput accessibilityLabel={label} style={[s.body, styles.input, largeText && { fontSize: 21, lineHeight: 30 }]}
      value={value} multiline={max === 500} maxLength={max} onChangeText={change} />
  </View>;
}

export default function SavedCard({ item, reasons, account, busy, save, remove }: {
  item: Item; reasons?: string[]; account: boolean; busy: boolean;
  save: (entry: Entry) => Promise<boolean>; remove: () => void;
}) {
  const { entry, place, missing } = item;
  const [draft, setDraft] = useState<Entry>();
  const setDestination = useAppStore(state => state.setDestinationState);
  const media = CURATED_BY_ID.get(entry.id);
  const invalid = !!draft?.date && !validDate(draft.date);
  const state = place?.stateName ?? media?.state;
  const city = place?.cityName;
  const title = place?.name ?? media?.place;
  return <View style={styles.tile}>
    {reasons && <View style={styles.idea}>
      <Text style={[s.body, { color: G.emphasis }]}>{reasons.join(' · ')}</Text>
      <Action title="Dismiss suggestion" disabled={busy} onPress={() => save({ ...entry, dismissed: true })} />
    </View>}
    {missing || !title ? <View style={s.group}>
      <Text style={s.heading}>{title ?? 'Saved place'}</Text>
      <Text style={s.body}>{missing ? 'No longer in the catalog' : 'Details unavailable'} · {entry.id}</Text>
    </View> : <>
      <PlacePreviewCard light place={{ name: title, id: entry.id, cityName: city, category: place?.category,
        images: place?.images }} />
      {media && <Text style={s.secondary}>Photo · {media.author} · {media.license}</Text>}
      {!media && !!place?.attribution?.imageCredit && <Text style={s.secondary}>{place.attribution.imageCredit}</Text>}
    </>}
    {draft ? <>
      <Field label="Private note" value={draft.note} max={500} change={note => setDraft({ ...draft, note })} />
      <Field label="Move to theme" value={draft.theme} change={theme => setDraft({ ...draft, theme })} />
      <Field label="Move to trip collection" value={draft.trip} change={trip => setDraft({ ...draft, trip })} />
      <Field label="Visit date (YYYY-MM-DD)" value={draft.date} max={10} change={date => setDraft({ ...draft, date })} />
      {invalid && <Text style={s.body}>Enter a valid date or leave blank.</Text>}
      <View style={s.row}>
        <Action title="Save changes" variant="primary" disabled={busy || invalid} onPress={async () => {
          if (await save({ ...draft, theme: draft.theme.trim(), trip: draft.trip.trim() })) setDraft(undefined);
        }} />
        <Action title="Cancel" onPress={() => setDraft(undefined)} />
      </View>
    </> : <>
      {!!(entry.theme || entry.trip || entry.date) && <Text style={s.secondary}>
        {[entry.theme, entry.trip, entry.date].filter(Boolean).join(' · ')}
      </Text>}
      {!!entry.note && <Text style={s.body}>{entry.note}</Text>}
      {entry.visited && <Text style={s.body}>Visited · self-reported</Text>}
      <View style={s.row}>
        <Action title="Notes & move" onPress={() => setDraft(entry)} />
        <Action title={entry.visited ? 'Mark unvisited' : 'Mark visited'} disabled={busy}
          onPress={() => save({ ...entry, visited: !entry.visited })} />
        {entry.dismissed && <Action title="Allow suggestions" disabled={busy}
          onPress={() => save({ ...entry, dismissed: false })} />}
        {!missing && state && <Action title="Plan a trip" onPress={() => {
          setDestination(state);
          router.push({ pathname: '/trip-preferences', params: city ? { city } : {} });
        }} />}
        <Action variant="danger" title={account ? 'Remove from account' : 'Remove from device wishlist'}
          disabled={busy} onPress={remove} />
      </View>
    </>}
  </View>;
}

const styles = StyleSheet.create({
  tile: { flexBasis: 296, flexGrow: 1, minWidth: 0, maxWidth: '100%', gap: 10 },
  idea: { backgroundColor: G.subtle, borderRadius: 16, padding: 12, gap: 8 },
  input: { backgroundColor: G.surface, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: G.edge, minHeight: 48 },
});
