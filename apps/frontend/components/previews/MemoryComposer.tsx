import Text from '../common/ReadableText';
import React, { useRef, useState } from 'react';
import { Image, Platform, View } from 'react-native';
import { ImagePlus, ArrowLeft, ArrowRight, Trash2, Check } from 'lucide-react-native';
import { randomUUID } from 'expo-crypto';
import { JournalEntry, JournalPhoto, PHOTO_LIMIT, validJournalDate } from '../../lib/journal';
import { importJournalPhoto } from '../../lib/journalPhoto';
import { useAppStore } from '../../stores/appStore';
import { TextInput, Pressable } from '../common/EditorialControls';
import { useSuvidha } from '../../stores/suvidhaStore';
import { Button, j, green } from './JournalControls';

export default function MemoryComposer({
  initial,
  onSave,
  onCancel,
  blocked,
}: {
  initial: Partial<JournalEntry>;
  onSave: (entry: JournalEntry) => Promise<void>;
  onCancel: () => void;
  blocked: boolean;
}) {
  const plan = useAppStore((s) => s.activePlan);
  const today = new Date();
  const [place, setPlace] = useState(initial.place || '');
  const [date, setDate] = useState(
    initial.date || new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10),
  );
  const trip =
    initial.trip ??
    (plan
      ? {
          id: plan.trip_id,
          destination: plan.destination,
          startDate: plan.start_date,
          endDate: plan.end_date,
        }
      : undefined);
  const [linked, setLinked] = useState(!!initial.trip);
  const [note, setNote] = useState(initial.note || '');
  const [photos, setPhotos] = useState(initial.photos || []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const input = useRef<HTMLInputElement>(null);
  const remaining = PHOTO_LIMIT - photos.length;
  const {largeText} = useSuvidha();
  const field = [j.input, {fontSize:largeText ? 20 : 16}];
  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setBusy(false);
    }
  }
  async function add(files?: File[]) {
    const tasks = files
      ? files.map((file) => () => importJournalPhoto(file))
      : await import('../../lib/pickJournalPhoto')
        .then(picker => picker.pickJournalPhotos(remaining))
        .catch(() => {
          throw new Error('Photo access is unavailable. You can save your note without a photo or try again.');
        });
    const messages = [];
    if (tasks.length > remaining) messages.push('Only the first ' + remaining + ' selected photos fit.');
    for (const prepare of tasks.slice(0, remaining)) {
      try {
        const photo = await prepare();
        setPhotos((current) => [...current, photo]);
      } catch (e) {
        messages.push(e instanceof Error && /^(Choose a JPEG|This photo is too)/.test(e.message)
          ? e.message : 'Could not read this photo. Choose another or save just your note.');
      }
    }
    setError(messages.join(' '));
  }
  function move(index: number, target: number) {
    const next = photos.slice();
    next.splice(target, 0, ...next.splice(index, 1));
    setPhotos(next);
  }
  function save() {
    if (!validJournalDate(date)) {
      setError('Enter a valid date in YYYY-MM-DD format.');
      return;
    }
    void run(() =>
      onSave({
        ...initial,
        id: initial.id ?? randomUUID(),
        place: place.trim(),
        date,
        note: note.trim(),
        photos,
        visit: linked && place.trim()===initial.place && date===initial.date ? initial.visit : undefined,
        trip: linked ? trip : undefined,
        updatedAt: new Date().toISOString(),
      }),
    );
  }
  return (
    <>
      <View style={[j.row, { alignItems: 'flex-start', gap: 24 }]}>
        <View style={j.column}>
          <Text style={j.text}>Photos are optional. Only photos you select are saved with this memory.</Text>
          {remaining > 0 && (
            <Pressable
              accessibilityLabel="Add photos"
              accessibilityHint="Choose up to three photos to save on this device"
              disabled={busy}
              onPress={() => (Platform.OS === 'web' ? input.current?.click() : void run(() => add()))}
              style={{
                minHeight: photos.length ? 90 : 132,
                alignItems: 'center',
                justifyContent: 'center',
                borderWidth: 1,
                borderStyle: 'dashed',
                borderColor: green,
                borderRadius: 16,
                backgroundColor: '#e7efe7',
                gap: 8,
              }}
            >
              <ImagePlus color={green} size={30} />
              <Text style={j.label}>{busy ? 'Preparing…' : 'Add photos'}</Text>
              <Text style={j.text}>
                {photos.length} / {PHOTO_LIMIT}
              </Text>
            </Pressable>
          )}
          {Platform.OS === 'web' && (
            <input
              hidden
              ref={input}
              type="file"
              multiple
              aria-label="Import travel photos"
              accept="image/jpeg,image/png,image/webp"
              disabled={busy || !remaining}
              onChange={(event) => {
                const files = Array.from(event.currentTarget.files || []);
                event.currentTarget.value = '';
                void run(() => add(files));
              }}
            />
          )}
          {photos.map((photo: JournalPhoto, i) => (
            <View key={i} style={j.panel}>
              <Image
                source={{ uri: photo.dataUrl }}
                style={j.photo}
                resizeMode="contain"
                accessibilityLabel={photo.caption || 'Photo ' + (i + 1)}
              />
              <TextInput
                style={field}
                placeholder="Add a caption"
                accessibilityLabel={'Photo ' + (i + 1) + ' caption'}
                maxLength={200}
                value={photo.caption}
                onChangeText={(caption) =>
                  setPhotos((current) =>
                    current.map((item, index) => (index === i ? { ...item, caption } : item)),
                  )
                }
              />
              <View style={j.row}>
                {i === 0 ? (
                  <Text style={j.label}>Cover</Text>
                ) : (
                  <Button title="Make cover" onPress={() => move(i, 0)} />
                )}
                {i > 1 && <Button title="Earlier" icon={ArrowLeft} onPress={() => move(i, i - 1)} />}
                {i < photos.length - 1 && (
                  <Button title="Later" icon={ArrowRight} onPress={() => move(i, i + 1)} />
                )}
                <Button
                  title="Remove"
                  label={'Remove photo ' + (i + 1)}
                  icon={Trash2}
                  onPress={() => setPhotos((current) => current.filter((_, index) => index !== i))}
                />
              </View>
            </View>
          ))}
        </View>
        <View style={j.column}>
          <Text style={j.label}>Place</Text>
          <TextInput
            style={field}
            accessibilityLabel="Journal location"
            placeholder="Where were you?"
            value={place}
            onChangeText={setPlace}
            maxLength={120}
          />
          <Text style={j.label}>Date</Text>
          <TextInput
            style={field}
            accessibilityLabel="Memory date"
            accessibilityHint="Year, month and day, for example 2026-12-18"
            placeholder="YYYY-MM-DD"
            value={date}
            onChangeText={setDate}
            maxLength={10}
          />
          <Text style={j.label}>Your note</Text>
          <TextInput
            style={[...field, { minHeight: 140, textAlignVertical: 'top' }]}
            multiline
            accessibilityLabel="Your travel memory"
            placeholder="What do you want to remember?"
            value={note}
            onChangeText={setNote}
            maxLength={5000}
          />
          {trip && (
            <View style={j.row}>
              <Button
                title={(linked ? 'Unlink ' : 'Link to ') + trip.destination}
                icon={linked ? Check : undefined}
                onPress={() => setLinked(!linked)}
              />
            </View>
          )}
          {!!error && (
            <Text accessibilityRole="alert" style={j.text}>
              {error}
            </Text>
          )}
          <View style={j.row}>
            <Button
              primary
              title={initial.id ? 'Save changes' : 'Save memory'}
              disabled={blocked || busy || !place.trim() || (!note.trim() && !photos.length)}
              onPress={save}
            />
            <Button title="Cancel" disabled={busy} onPress={onCancel} />
          </View>
        </View>
      </View>
    </>
  );
}
