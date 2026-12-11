import React, { useEffect, useRef, useState } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { Image, Platform, Share, Text, View } from 'react-native';
import { TextInput } from "../common/EditorialControls";
import { Action, useJourneyStyles } from '../common/JourneyScreen';
import { randomUUID } from 'expo-crypto';
import { generateJournalNarrative, JournalEntry, JournalPhoto, JournalTrip, journalText, validJournalDate } from '../../lib/journal';
import { loadMemories, removeMemory, saveMemory } from '../../lib/memoryStorage';

import { openJournalPrint } from '../../lib/journalExport';
import { importJournalPhoto } from '../../lib/journalPhoto';
import { useAppStore } from '../../stores/appStore';

const localDate = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };
export default function TravelJournal() {
  const params = useLocalSearchParams<{ place?: string; date?: string; memory?: string; trip?: string }>();
  const openedMemory = useRef<string | undefined>(undefined);
  const photoInput = useRef<HTMLInputElement>(null);
  const s = useJourneyStyles();
  const plan = useAppStore(s => s.activePlan);
  const [photos, setPhotos] = useState<JournalPhoto[]>([]);
  const [consent, setConsent] = useState(false);
  const [trip, setTrip] = useState<JournalTrip | undefined>(() => plan && params.trip === plan.trip_id
    ? { id: plan.trip_id, destination: plan.destination, startDate: plan.start_date, endDate: plan.end_date } : undefined);
  const [narrative, setNarrative] = useState<string | undefined>();
  const [selected, setSelected] = useState<string[]>([]);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [writing, setWriting] = useState(false);
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState('');
  const [place, setPlace] = useState(typeof params.place === 'string' ? params.place.slice(0,120) : '');
  const [date, setDate] = useState(typeof params.date === 'string' && validJournalDate(params.date) ? params.date : localDate());
  const [note, setNote] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [feedback, setFeedback] = useState(''); const [deleting, setDeleting] = useState<string | null>(null);
  const [filter, setFilter] = useState('');
  const web = Platform.OS === 'web';
  const canPickPhoto = consent && !photoBusy && photos.length < 3;
  const load = async () => {
    try { setEntries(await loadMemories()); setStorageError(''); }
    catch (error) { setStorageError(error instanceof Error ? error.message : 'Device storage is unavailable.'); }
    setReady(true);
  };
  useEffect(() => {
    void load();
    if (!web) return;
    window.addEventListener('storage', load);
    return () => window.removeEventListener('storage', load);
  }, [web]);
  const edit = (entry: JournalEntry) => {
    setEditing(entry.id); setPlace(entry.place); setDate(entry.date); setNote(entry.note);
    setPhotos(entry.photos || []); setTrip(entry.trip); setNarrative(entry.narrative); setDeleting(null);
  };
  useEffect(() => {
    if (!ready || storageError || !params.memory || params.memory === openedMemory.current) return;
    openedMemory.current = params.memory;
    const entry = entries.find((item) => item.id === params.memory);
    if (entry) edit(entry);
    else setFeedback('This saved memory could not be found.');
  }, [entries, params.memory, ready, storageError]);
  const clear = () => { setEditing(null); setPlace(''); setNote(''); setDate(localDate()); setFeedback(''); setPhotos([]); setTrip(undefined); setNarrative(undefined); setConsent(false); };
  const fail = (error: unknown) => setFeedback(error instanceof Error ? error.message : 'Unable to save. Your draft is still here.');
  const save = async () => {
    setWriting(true);
    try {
      const entry: JournalEntry = { id: editing ?? randomUUID(), place: place.trim(), date, note: note.trim(), updatedAt: new Date().toISOString(), photos, trip, narrative };
      setEntries(await saveMemory(entry)); clear(); setFeedback(web ? 'Saved on this browser.' : 'Saved on this device.');
    } catch (error) { fail(error); }
    finally { setWriting(false); }
  };
  const choosePhoto = async () => {
    if (web) { photoInput.current?.click(); return; }
    setPhotoBusy(true);
    try {
      const { pickJournalPhoto } = await import('../../lib/pickJournalPhoto');
      const photo = await pickJournalPhoto();
      if (photo) setPhotos((current) => [...current, photo].slice(0, 3));
    } catch (error) { fail(error); }
    finally { setPhotoBusy(false); }
  };
  const remove = async (id: string) => {
    setWriting(true);
    try {
      setEntries(await removeMemory(id));
      if (editing === id) clear();
      setDeleting(null);
      setFeedback(web ? 'Memory deleted from this browser.' : 'Memory deleted from this device.');
    } catch (error) { fail(error); }
    finally { setWriting(false); }
  };
  const share = (entry: Pick<JournalEntry, 'place' | 'date' | 'note'>) => {
    void Share.share({ message: journalText(entry) }).then(result => setFeedback(result.action === Share.sharedAction ? 'Share request completed.' : 'Sharing dismissed.')).catch(() => setFeedback('Sharing is unavailable here. Select and copy the note text.'));
  };
  const shown = entries.filter(e => `${e.place} ${e.date} ${e.note}`.toLowerCase().includes(filter.trim().toLowerCase()));
  return <View style={s.panel}>
    <Text style={s.tag}>SAFARNAMA / YOUR JOURNEY, IN YOUR WORDS</Text>
    <Text style={s.heading}>{editing ? 'Edit your memory' : 'Keep a moment from your travels'}</Text>
    <Text style={s.muted}>Saved memories stay {web ? 'in this browser' : 'on this device'}. Keep a copy of memories you want to take with you. Photos are resized here and saved with your note.</Text>
    <TextInput style={s.input} value={place} onChangeText={v=>{setPlace(v);setNarrative(undefined);}} maxLength={120} placeholder="Where did you travel?" placeholderTextColor="#A1A1AA" accessibilityLabel="Journal location"/>
    <TextInput style={s.input} value={date} onChangeText={v=>{setDate(v);setNarrative(undefined);}} maxLength={10} placeholder="YYYY-MM-DD" placeholderTextColor="#A1A1AA" accessibilityLabel="Memory date"/>
    <TextInput style={[s.input,{minHeight:150,textAlignVertical:'top'}]} multiline value={note} onChangeText={v=>{setNote(v);setNarrative(undefined);}} maxLength={5000} placeholder="What made this journey memorable?" placeholderTextColor="#A1A1AA" accessibilityLabel="Your travel memory"/>
    <Text style={s.muted}>{note.length} / 5,000 characters · Drafts are saved only when you press Save.</Text>
    <View style={s.panel}>
      <Text style={s.tag}>OPTIONAL PHOTOS · UP TO THREE PER MEMORY</Text>
      <Action title={consent ? '✓ Allow local photo import' : 'Allow local photo import'} onPress={()=>setConsent(v=>!v)}/>
      <Text style={s.muted}>Choose photos you have permission to use. {web ? 'Printed memories include your saved photos and captions.' : 'Saved photos appear in your Passport album.'}</Text>
      <Action title={photoBusy ? 'Preparing photo…' : 'Choose a travel photo'} disabled={!canPickPhoto} onPress={() => void choosePhoto()} />
      {web && <input ref={photoInput} hidden type="file" aria-label="Import a travel photo" accept="image/jpeg,image/png,image/webp"
        disabled={!canPickPhoto} onChange={async event => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = '';
          if (!file || !canPickPhoto) return;
          setPhotoBusy(true);
          try {
            const photo = await importJournalPhoto(file);
            setPhotos(current => [...current, photo].slice(0,3));
          } catch (error) { fail(error); }
          finally { setPhotoBusy(false); }
        }} />}
      {photos.map((photo,i)=><View key={i} style={s.panel}><Image source={{uri:photo.dataUrl}} accessibilityLabel={photo.caption || 'Your travel photo'} style={{width:'100%',height:200}} resizeMode="contain"/><TextInput style={s.input} accessibilityLabel={`Photo ${i+1} caption`} value={photo.caption} maxLength={200} onChangeText={caption=>setPhotos(p=>p.map((v,j)=>j===i?{...v,caption}:v))}/><Action title={`Remove photo ${i+1}`} onPress={()=>setPhotos(p=>p.filter((_,j)=>j!==i))}/></View>)}
      <Text style={s.tag}>OPTIONAL TRIP CONTEXT</Text>
      {plan && <Action title={`Use selected trip: ${plan.destination}`} onPress={()=>{setTrip({id:plan.trip_id,destination:plan.destination,startDate:plan.start_date,endDate:plan.end_date});setNarrative(undefined);}}/>}
      {!plan && <Text style={s.muted}>Open or generate a trip first to attach its context. Your journal works without a trip.</Text>}
      {trip && <><Text style={s.muted}>Selected plan: {trip.destination} · {trip.startDate} – {trip.endDate}. This does not prove a visit.</Text><Action title="Remove trip context" onPress={()=>{setTrip(undefined);setNarrative(undefined);}}/></>}
      <Action title="Generate a local narrative" disabled={!trip || !note.trim()} onPress={()=>setNarrative(generateJournalNarrative({place,date,note,trip}))}/>
      {narrative && <><Text style={s.tag}>GENERATED LOCALLY · TEMPLATE, NOT AI · ORIGINAL NOTE PRESERVED</Text><Text selectable style={s.muted}>{narrative}</Text><Action title="Remove generated text" onPress={()=>setNarrative(undefined)}/></>}
    </View>
    <View style={s.row}>
      <Action variant="primary" title={editing ? 'Save changes' : web ? 'Save memory on this browser' : 'Save memory on this device'} disabled={!ready || photoBusy || writing || !!storageError || !place.trim() || !note.trim()} onPress={() => void save()}/>
      {editing && <Action title="Cancel editing" disabled={photoBusy} onPress={clear}/>}
      <Action title="Share my travel note" disabled={!note.trim()} onPress={()=>share({place:place.trim() || 'My journey',date,note:note.trim()})}/>
    </View>
    {!!note.trim() && <Text selectable style={s.muted}>{journalText({place:place.trim() || 'My journey',date,note:note.trim()})}</Text>}
    {!!feedback && <Text accessibilityLiveRegion="polite" style={s.tag}>{feedback}</Text>}
    {!!storageError && <View style={s.panel}><Text accessibilityRole="alert" style={s.muted}>{storageError} Saving and deleting are disabled. You can still copy or share your draft.</Text><Action title="Retry reading saved notes" onPress={load}/></View>}
    <>
      <Text style={s.heading}>Your saved memories · {entries.length}</Text>
      {web && <>
        <Text style={s.muted}>Select saved memories for a printable journal. The print tab offers your browser’s Save as PDF option.</Text>
        <View style={s.row}><Action title="Select all memories for export" disabled={!entries.length} onPress={()=>setSelected(entries.map(e=>e.id))}/><Action title="Clear export selection" onPress={()=>setSelected([])}/><Action title={`Print / PDF selected memories (${entries.filter(e=>selected.includes(e.id)).length})`} disabled={!entries.some(e=>selected.includes(e.id))} onPress={()=>{try{openJournalPrint(entries.filter(e=>selected.includes(e.id)).sort((a,b)=>a.date.localeCompare(b.date)));}catch(error){fail(error);}}}/></View>
      </>}
      <TextInput style={s.input} value={filter} onChangeText={setFilter} placeholder="Search location, date or memory" placeholderTextColor="#A1A1AA" accessibilityLabel="Search saved memories"/>
      {!entries.length && !storageError && ready && <Text style={s.muted}>Your journal is waiting for its first memory.</Text>}
      {entries.length > 0 && !shown.length && <Text style={s.muted}>No memories match this search.</Text>}
      {shown.map(entry=><View key={entry.id} style={[s.panel,{borderColor:'#5A422C'}]}>
        <Text style={s.tag}>{entry.date} · WRITTEN BY YOU</Text><Text style={s.heading}>{entry.place}</Text><Text selectable style={s.muted}>{entry.note}</Text>
        {(entry.photos || []).map((p,i)=><View key={i}><Image source={{uri:p.dataUrl}} accessibilityLabel={p.caption || 'Saved travel photo'} style={{width:'100%',height:200}} resizeMode="contain"/><Text style={s.muted}>{p.caption}</Text></View>)}
        {entry.narrative && <><Text style={s.tag}>GENERATED LOCALLY · TEMPLATE, NOT AI</Text><Text selectable style={s.muted}>{entry.narrative}</Text></>}
        {web && <Action title={`${selected.includes(entry.id)?'✓ ':''}Export ${entry.place} · ${entry.date}`} onPress={()=>setSelected(ids=>ids.includes(entry.id)?ids.filter(id=>id!==entry.id):[...ids,entry.id])}/>}
        <View style={s.row}><Action title={`Edit ${entry.place}`} disabled={photoBusy || !!storageError} onPress={()=>{edit(entry);setFeedback('Editing your saved memory above.');}}/>
          <Action title={`Share ${entry.place}`} onPress={()=>share(entry)}/><Action title={`Delete ${entry.place}`} disabled={!!storageError} onPress={()=>setDeleting(entry.id)}/></View>
        {deleting === entry.id && <View style={s.panel}><Text style={s.muted}>Permanently delete this memory {web ? 'from this browser' : 'from this device'}?</Text><View style={s.row}><Action variant="danger" title="Confirm delete memory" disabled={writing} onPress={() => void remove(entry.id)}/><Action title="Keep memory" onPress={()=>setDeleting(null)}/></View></View>}
      </View>)}
    </>
  </View>;
}
