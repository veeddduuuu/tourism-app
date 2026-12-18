import Text from '../common/ReadableText';
import React, { useEffect, useState } from 'react';
import { Image, Platform, ScrollView, Share, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { ArrowLeft, BookOpen, Plus, Printer, Share2, Pencil, Trash2, Copy, Check } from 'lucide-react-native';
import { JournalEntry, journalText, validJournalDate } from '../../lib/journal';
import { loadMemories, saveMemory, removeMemory } from '../../lib/memoryStorage';
import { openJournalPrint } from '../../lib/journalExport';
import { useAppStore } from '../../stores/appStore';
import { Pressable, TextInput } from '../common/EditorialControls';
import MemoryComposer from './MemoryComposer';
import { Button, j, green } from './JournalControls';

const web = Platform.OS === 'web';
function displayDate(date: string) {
  return new Date(date + 'T12:00:00').toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}
function EmptyJournal({ create }: { create: () => void }) {
  return (
    <View style={{ alignItems: 'center', gap: 16, paddingVertical: 36 }}>
      <View style={{ height: 185, width: 260 }}>
        {[
          require('../../assets/images/curated/kerala_backwater.jpg'),
          require('../../assets/images/curated/hawa_mahal_new.jpg'),
        ].map((src, i) => (
          <View
            key={i}
            style={{
              position: 'absolute',
              left: i ? 106 : 10,
              top: i ? 14 : 4,
              padding: 7,
              paddingBottom: 24,
              backgroundColor: 'white',
              borderWidth: 1,
              borderColor: '#e6ded1',
              transform: [{ rotate: i ? '10deg' : '-11deg' }],
            }}
          >
            <Image source={src} style={{ width: 128, height: 128 }} />
          </View>
        ))}
      </View>
      <Text style={[j.heading, { textAlign: 'center' }]}>Where did you go?</Text>
      <Text style={[j.text, { textAlign: 'center' }]}>Start with a photo or a few words. Your memories stay on this device.</Text>
      <Button title="New memory" primary icon={Plus} onPress={create} />
    </View>
  );
}

function MemoryDetail({
  entry,
  edit,
  remove,
  blocked,
}: {
  entry: JournalEntry;
  edit: () => void;
  remove: () => Promise<void>;
  blocked: boolean;
}) {
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const canShare = !web || typeof navigator.share === 'function';
  async function share() {
    const text = journalText(entry).trim();
    try {
      if (!web) await Share.share({ message: text });
      else if (canShare) await navigator.share({ text });
      else {
        await navigator.clipboard.writeText(text);
        setStatus('Copied to clipboard.');
      }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setStatus(text);
    }
  }
  return (
    <View style={j.panel}>
      <Text style={j.label}>
        {displayDate(entry.date)}
        {entry.trip ? '  ·  ' + entry.trip.destination : ''}
      </Text>
      {!!entry.note && (
        <Text selectable style={j.text}>
          {entry.note}
        </Text>
      )}
      {entry.photos?.map((photo, index) => (
        <View key={index} style={{ gap: 6 }}>
          <Image
            source={{ uri: photo.dataUrl }}
            style={j.photo}
            resizeMode="contain"
            accessibilityLabel={photo.caption || entry.place}
          />
          {!!photo.caption && <Text style={j.text}>{photo.caption}</Text>}
        </View>
      ))}
      <View style={j.row}>
        <Button
          title={canShare ? 'Share' : 'Copy text'}
          icon={canShare ? Share2 : Copy}
          onPress={() => void share()}
        />
        <Button title="Edit" icon={Pencil} disabled={blocked || busy} onPress={edit} />
        <Button title="Delete" icon={Trash2} disabled={blocked || busy} onPress={() => setConfirm(true)} />
      </View>
      {!!status && (
        <Text selectable accessibilityLiveRegion="polite" style={j.text}>
          {status}
        </Text>
      )}
      {confirm && (
        <View style={j.row}>
          <Text style={j.text}>Delete this memory permanently?</Text>
          <Button title="Keep memory" disabled={busy} onPress={() => setConfirm(false)} />
          <Button
            title="Confirm delete"
            disabled={busy || blocked}
            onPress={() => {
              setBusy(true);
              void remove().catch((e) => {
                setStatus(e.message);
                setBusy(false);
              });
            }}
          />
        </View>
      )}
    </View>
  );
}

function Timeline({
  entries,
  open,
  create,
}: {
  entries: JournalEntry[];
  open: (id: string) => void;
  create: () => void;
}) {
  const [query, setQuery] = useState('');
  const [selection, select] = useState<string[] | null>(null);
  const [error, setError] = useState('');
  const { width } = useWindowDimensions();
  const visible = entries.filter((e) =>
    [e.place, e.date, e.note, e.trip?.destination, ...(e.photos || []).map((p) => p.caption)]
      .join(' ')
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  const chosen = entries.filter((e) => selection?.includes(e.id));
  if (!entries.length) return <EmptyJournal create={create} />;
  return (
    <>
      <View style={j.row}>
        <TextInput
          style={[j.input, { flexGrow: 1, flexBasis: 190, minWidth: 0 }]}
          placeholder="Search memories"
          accessibilityLabel="Search saved memories"
          value={query}
          onChangeText={setQuery}
        />
        {!!query && <Button title="Clear search" onPress={()=>setQuery('')} />}
        {web && (
          <Button
            title={selection ? 'Cancel export' : 'Export'}
            icon={Printer}
            onPress={() => {
              select(selection ? null : []);
              setError('');
            }}
          />
        )}
      </View>
      {selection && (
        <View style={j.row}>
          <Text style={j.text}>The print preview includes notes and photos from your selection.</Text>
          <Button title={query ? "Select matches" : "Select all"} onPress={() => select(visible.map((e) => e.id))} />
          <Button title="Clear" onPress={() => select([])} />
          <Button
            title={'Print / PDF (' + chosen.length + ')'}
            primary
            disabled={!chosen.length}
            onPress={() => {
              try {
                openJournalPrint(chosen.reverse());
              } catch (e) {
                setError((e as Error).message);
              }
            }}
          />
          {!!error && <Text style={j.text}>{error}</Text>}
        </View>
      )}
      {!visible.length && <Text style={j.text}>No memories match this search.</Text>}
      <View style={[j.row, { alignItems: 'flex-start', gap: 18 }]}>
        {visible.map((entry) => {
          const cover = entry.photos?.[0];
          const selected = selection?.includes(entry.id);
          return (
            <Pressable
              key={entry.id}
              accessibilityLabel={(selection ? 'Select ' : 'Open ') + entry.place + ', ' + entry.date}
              accessibilityState={{ selected }}
              style={[
                j.panel,
                { width: width >= 960 ? '32%' : width >= 660 ? '48%' : '100%', padding: 12, gap: 9 },
                selected && { borderColor: green, backgroundColor: '#e4f1e9' },
              ]}
              onPress={() => {
                if (!selection) open(entry.id);
                else select(selected ? selection.filter((id) => id !== entry.id) : [...selection, entry.id]);
              }}
            >
              {cover && (
                <Image
                  source={{ uri: cover.dataUrl }}
                  accessibilityLabel={cover.caption || entry.place}
                  style={j.photo}
                />
              )}
              <View style={j.between}>
                <Text style={j.label}>
                  {displayDate(entry.date)}
                  {entry.photos?.length
                    ? '  ·  ' + entry.photos.length + (entry.photos.length === 1 ? ' photo' : ' photos')
                    : ''}
                </Text>
                {selection && (
                  <View
                    style={{ width: 24, height: 24, borderWidth: 1, borderRadius: 12, borderColor: green }}
                  >
                    {selected && <Check color={green} size={21} />}
                  </View>
                )}
              </View>
              <Text style={j.heading}>{entry.place}</Text>
              {!!entry.note && (
                <Text numberOfLines={cover ? 3 : 7} style={j.text}>
                  {entry.note}
                </Text>
              )}
              {!!entry.trip && <Text style={j.label}>{entry.trip.destination}</Text>}
            </Pressable>
          );
        })}
      </View>
    </>
  );
}

export default function TravelJournal() {
  const params = useLocalSearchParams<{ stop?: string; visitedAt?: string; returnToTrip?: string; place?: string; date?: string; trip?: string; compose?: string; memory?: string }>();
  const plan = useAppStore((s) => s.activePlan);
  const [id, setId] = useState(params.memory);
  const [mode, setMode] = useState<'list' | 'view' | 'new' | 'edit'>(
    params.memory ? 'view' : params.place || params.compose === '1' ? 'new' : 'list',
  );
  const [fromStop, setFromStop] = useState(!!params.place);
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  async function load() {
    try {
      setEntries(await loadMemories());
      setError('');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setReady(true);
    }
  }
  useEffect(() => {
    void load();
    if (web) {
      window.addEventListener('storage', load);
      return () => window.removeEventListener('storage', load);
    }
  }, []);
  const current = entries.find((e) => e.id === id);
  const list = () => {
    setMode('list');
    setFromStop(false);
  };
  const create = () => {
    setMode('new');
    setFromStop(false);
  };
  const cancel = () => (mode === 'edit' ? setMode('view') : list());
  const initial = fromStop
    ? {
        visit: params.stop && params.visitedAt ? { stop:params.stop,at:params.visitedAt } : undefined,
        place: params.place?.slice(0, 120),
        date: params.date && validJournalDate(params.date) ? params.date : undefined,
        trip:
          plan && params.trip === plan.trip_id
            ? {
                id: plan.trip_id,
                destination: plan.destination,
                startDate: plan.start_date,
                endDate: plan.end_date,
              }
            : undefined,
      }
    : {};
  const title =
    mode === 'list'
      ? 'Safarnama'
      : mode === 'new'
        ? 'New memory'
        : mode === 'edit'
          ? 'Edit memory'
          : current?.place;
  return (
    <SafeAreaView style={j.page}>
      <ScrollView
        automaticallyAdjustKeyboardInsets
        key={mode}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[j.body, mode !== 'list' && { maxWidth: 880 }]}
      >
        <View style={j.between}>
          {mode === 'list' ? (
            <Button
              icon={ArrowLeft}
              title="Back"
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/profile'))}
            />
          ) : (
            <Button title={mode === 'edit' ? 'Memory' : 'Safarnama'} icon={ArrowLeft} onPress={cancel} />
          )}
          {params.returnToTrip==='1' && mode==='view' && router.canGoBack() && <Button title="Return to Companion" icon={ArrowLeft} onPress={()=>router.back()}/>}
          {mode === 'list' && (
            <Button icon={BookOpen} title="Passport" onPress={() => router.push('/passport?section=memories' as never)} />
          )}
        </View>
        <View style={j.between}>
          <Text accessibilityRole="header" style={j.title}>
            {title}
          </Text>
          {mode === 'list' && !!entries.length && (
            <Button title="New memory" icon={Plus} primary onPress={create} />
          )}
        </View>
        {!!error && (
          <View style={j.row}>
            <Text style={j.text} accessibilityRole="alert">
              {error}
            </Text>
            <Button title="Retry" onPress={() => void load()} />
          </View>
        )}
        {ready && mode === 'list' && !error && (
          <Timeline
            entries={[...entries].sort(
              (a, b) => b.date.localeCompare(a.date) || b.updatedAt.localeCompare(a.updatedAt),
            )}
            open={(key) => {
              setId(key);
              setMode('view');
            }}
            create={create}
          />
        )}
        {ready && mode === 'view' && current && (
          <MemoryDetail
            entry={current}
            blocked={!!error}
            edit={() => setMode('edit')}
            remove={async () => {
              setEntries(await removeMemory(current.id));
              list();
            }}
          />
        )}
        {ready && (mode === 'edit' || mode === 'view') && !current && !error && (
          <Text style={j.text}>Memory unavailable.</Text>
        )}
        {ready && (mode === 'new' || (mode === 'edit' && current)) && (
          <MemoryComposer
            blocked={!!error}
            initial={mode === 'edit' ? current! : initial}
            onCancel={cancel}
            onSave={async (entry) => {
              setEntries(await saveMemory(entry));
              setId(entry.id);
              setMode('view');
            }}
          />
        )}
        {mode !== 'view' && (mode !== 'list' || !!entries.length) && (
          <Text style={[j.text, { fontSize: 14 }]}>
            Saved only {web ? 'in this browser' : 'on this device'}.
          </Text>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
