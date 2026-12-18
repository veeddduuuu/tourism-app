import { useTripTracking } from '../../providers/TripTrackingProvider';
import { CURATED_BY_ID } from '../../constants/curatedMedia';
import { useState } from 'react';
import { router } from 'expo-router';
import { Image, View, Platform, Share } from 'react-native';
import { Landmark, Flower2, Utensils, Palette } from 'lucide-react-native';
import { desk, DeskButton } from './PlanningDesk';
import Text from '../common/ReadableText';
import { GUIDE as G } from '../../constants/colors';
import { recapText, type tripRecap } from '../../lib/tripRecap';
import { indiaDate } from '../../lib/tripCompanion';
import { openJournalPrint } from '../../lib/journalExport';

export default function TripAlbum({
  pages,
  index,
  passport,
  choose,
  switchSection,
}: {
  pages: ReturnType<typeof tripRecap>;
  index: number;
  passport: boolean;
  choose: (date: string) => void;
  switchSection: (label: string) => void;
}) {
  const { journey, remember } = useTripTracking();
  const [preview, setPreview] = useState(false);
  const [message, setMessage] = useState('');
  const { day, visited, planned, memories, seals } = pages[index];
  const text = recapText(pages);
  const entries = pages.flatMap((p) => p.memories);
  const open = (memory: string) =>
    router.push({ pathname: '/feature/[id]', params: { id: 'safarnama', memory, returnToTrip: '1' } });
  async function share() {
    try {
      if (Platform.OS !== 'web') await Share.share({ message: text });
      else if (navigator.share) await navigator.share({ text });
      else {
        await navigator.clipboard.writeText(text);
        setMessage('Recap copied.');
      }
    } catch {
      setMessage('Sharing unavailable. Select and copy the text above.');
    }
  }
  return (
    <>
      <Text style={desk.title}>{passport ? 'Cultural Passport' : 'Safarnama'}</Text>
      <Text style={desk.note}>
        Day {index + 1} · {day.date} · {day.city}
      </Text>
      {passport ? (
        <>
          <Text style={desk.text}>
            Manual stamps stay on this device. Verified check-ins and badges are in your full Passport.
          </Text>
          {!seals.length && <Text style={desk.note}>No stamps linked to this day.</Text>}
          {seals.map(({ stamp, stop, at, notes }) => {
            const category = day.stops?.find((s) => s.place_id === stamp.id)?.category ?? '';
            const [Icon, ink] = /food|restaurant/i.test(category)
              ? ([Utensils, '#963B23'] as const)
              : /craft|art/i.test(category)
                ? ([Palette, '#644885'] as const)
                : /heritage|monument/i.test(category)
                  ? ([Landmark, '#245869'] as const)
                  : ([Flower2, '#256350'] as const);
            return (
              <View style={desk.surface} key={stop.key}>
                <View
                  style={{
                    borderWidth: 2,
                    borderColor: ink,
                    borderStyle: 'dashed',
                    alignSelf: 'center',
                    maxWidth: '95%',
                    alignItems: 'center',
                    padding: 18,
                    borderRadius: 50,
                    gap: 5,
                    marginVertical: 10,
                    transform: [{ rotate: '-3deg' }],
                  }}
                >
                  <Icon color={ink} size={39} />
                  <Text style={[desk.label, { color: ink, textAlign: 'center' }]}>
                    {stamp.name.toUpperCase()}
                  </Text>
                  <Text style={[desk.note, { color: ink }]}>Manual · {indiaDate(Date.parse(at))}</Text>
                </View>
                <DeskButton
                  quiet
                  title="Place details and GPS check-in"
                  onPress={() => router.push({ pathname: '/destination/[id]', params: { id: stamp.id } })}
                />
                {journey && CURATED_BY_ID.get(stamp.id)?.place === 'Hawa Mahal' && (
                  <View style={[desk.surface, { backgroundColor: G.subtle }]}>
                    <Text style={desk.label}>Jaipur details · Optional discoveries</Text>
                    {['Pink sandstone', 'Window patterns'].map((detail) => {
                      const key = stop.key + ':' + detail;
                      const discoveries = journey.discoveries ?? [];
                      const recorded = discoveries.includes(key);
                      return (
                        <DeskButton
                          key={detail}
                          quiet
                          title={
                            recorded
                              ? detail + ' · Self-recorded · Undo'
                              : 'I noticed ' + detail.toLowerCase()
                          }
                          onPress={() =>
                            remember({
                              ...journey,
                              discoveries: recorded
                                ? discoveries.filter((k) => k !== key)
                                : [...discoveries, key],
                            })
                          }
                        />
                      );
                    })}
                  </View>
                )}
                {notes.map((e) => (
                  <DeskButton
                    key={e.id}
                    quiet
                    title={'Read memory · ' + e.place}
                    onPress={() => open(e.id)}
                  />
                ))}
              </View>
            );
          })}
          <DeskButton quiet title="Full Passport" onPress={() => router.push('/passport')} />
        </>
      ) : (
        <>
          <View style={[desk.surface, { borderLeftWidth: 4, borderLeftColor: G.action }]}>
            <Text style={desk.label}>
              {visited.length ? 'Visited · ' + visited.map((s) => s.name).join(', ') : 'No visits recorded'}
            </Text>
            {!!planned.length && (
              <Text style={desk.note}>Planned · {planned.map((s) => s.name).join(', ')}</Text>
            )}
            {!memories.length && <Text style={desk.note}>No memories saved for this day.</Text>}
            {memories.map((entry) => (
              <View key={entry.id} style={{ gap: 8, paddingVertical: 10 }}>
                <Text style={desk.label}>
                  {entry.place} · {entry.date}
                </Text>
                {entry.photos?.map((photo, i) => (
                  <View key={i}>
                    <Image
                      accessibilityLabel={photo.caption || entry.place}
                      source={{ uri: photo.dataUrl }}
                      style={{ width: '100%', height: 190, borderRadius: 8 }}
                      resizeMode="contain"
                    />
                    {!!photo.caption && <Text style={desk.note}>{photo.caption}</Text>}
                  </View>
                ))}
                {!!entry.note && (
                  <Text selectable style={desk.text}>
                    {entry.note}
                  </Text>
                )}
                <DeskButton quiet title="Open memory" onPress={() => open(entry.id)} />
                {seals.some((s) => s.notes.includes(entry)) && (
                  <DeskButton quiet title="View linked stamp" onPress={() => switchSection('Passport')} />
                )}
              </View>
            ))}
            {!!seals.length && (
              <DeskButton
                quiet
                title={'View stamps · ' + seals.length}
                onPress={() => switchSection('Passport')}
              />
            )}
          </View>
          <DeskButton
            title={preview ? 'Close preview' : 'Preview trip recap'}
            onPress={() => {
              setPreview(!preview);
              setMessage('');
            }}
          />
          {preview && (
            <View style={desk.surface}>
              <Text selectable style={desk.text}>
                {text}
              </Text>
              <DeskButton quiet title="Share or copy text" onPress={() => void share()} />
              {Platform.OS === 'web' && !!entries.length && (
                <DeskButton
                  quiet
                  title="Preview memories and photos for PDF"
                  onPress={() => {
                    try {
                      openJournalPrint(entries);
                    } catch (e) {
                      setMessage((e as Error).message);
                    }
                  }}
                />
              )}
              {!!message && <Text style={desk.note}>{message}</Text>}
            </View>
          )}
          <DeskButton quiet title="All memories" onPress={() => router.push('/feature/safarnama')} />
        </>
      )}
      <Text style={desk.label}>Across the trip</Text>
      {pages.map((page, i) => (
        <DeskButton
          key={page.day.date}
          quiet
          title={
            'Day ' +
            (i + 1) +
            ' · ' +
            (page.visited.length || page.memories.length
              ? page.visited.length +
                ' visits · ' +
                page.memories.length +
                ' memories · ' +
                page.seals.length +
                ' stamps'
              : 'Nothing recorded')
          }
          onPress={() => choose(page.day.date)}
        />
      ))}
    </>
  );
}
