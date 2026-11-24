import React, { useEffect, useState } from 'react';
import { Image, Platform, Share, Text, TextInput, View } from 'react-native';
import { Action, useJourneyStyles } from '../common/JourneyScreen';
import { deleteJournalEntry, generateJournalNarrative, JournalEntry, JournalPhoto, JournalTrip, journalText, readJournal, saveJournalEntry } from '../../lib/journal';

import { openJournalPrint } from '../../lib/journalExport';
import { importJournalPhoto } from '../../lib/journalPhoto';
import { useAppStore } from '../../stores/appStore';

const localDate = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };
export default function TravelJournal() {
  const s = useJourneyStyles();
  const plan = useAppStore(s => s.activePlan);
  const [photos, setPhotos] = useState<JournalPhoto[]>([]);
  const [consent, setConsent] = useState(false);
  const [trip, setTrip] = useState<JournalTrip | undefined>();
  const [narrative, setNarrative] = useState<string | undefined>();
  const [selected, setSelected] = useState<string[]>([]);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState('');
  const [place, setPlace] = useState(''); const [date, setDate] = useState(localDate);
  const [note, setNote] = useState(''); const [editing, setEditing] = useState<string | null>(null);
  const [feedback, setFeedback] = useState(''); const [deleting, setDeleting] = useState<string | null>(null);
  const [filter, setFilter] = useState('');
  const web = Platform.OS === 'web';
  const load = () => {
    try { setEntries(readJournal(window.localStorage)); setStorageError(''); }
    catch (error) { setStorageError(error instanceof Error ? error.message : 'Browser storage is unavailable.'); }
    setReady(true);
  };
  useEffect(() => { if (web) { load(); window.addEventListener('storage', load); return () => window.removeEventListener('storage', load); } setReady(true); }, [web]);
  const clear = () => { setEditing(null); setPlace(''); setNote(''); setDate(localDate()); setFeedback(''); setPhotos([]); setTrip(undefined); setNarrative(undefined); setConsent(false); };
  const fail = (error: unknown) => setFeedback(error instanceof Error ? error.message : 'Unable to save. Your draft is still here.');
  const save = () => {
    try {
      const entry: JournalEntry = { id: editing ?? globalThis.crypto.randomUUID(), place: place.trim(), date, note: note.trim(), updatedAt: new Date().toISOString(), photos, trip, narrative };
      setEntries(saveJournalEntry(window.localStorage, entry)); clear(); setFeedback('Saved on this browser.');
    } catch (error) { fail(error); }
  };
  const share = (entry: Pick<JournalEntry, 'place' | 'date' | 'note'>) => {
    void Share.share({ message: journalText(entry) }).then(result => setFeedback(result.action === Share.sharedAction ? 'Share request completed.' : 'Sharing dismissed.')).catch(() => setFeedback('Sharing is unavailable here. Select and copy the note text.'));
  };
  const shown = entries.filter(e => `${e.place} ${e.date} ${e.note}`.toLowerCase().includes(filter.trim().toLowerCase()));
  return <View style={s.panel}>
    <Text style={s.tag}>SAFARNAMA / YOUR JOURNEY, IN YOUR WORDS</Text>
    <Text style={s.heading}>{editing ? 'Edit your memory' : 'Keep a moment from your travels'}</Text>
    <Text style={s.muted}>{web ? 'Saved notes stay on this browser, including after reload. They are not account-synced or encrypted; anyone using this browser can read them. Clearing browser data removes them. Share or copy a backup.' : 'Native persistence is not available in this slice. Share or copy your session draft before leaving.'} Photos are imported only with your consent, resized and stripped of file metadata on this device. Nothing is uploaded or analyzed. Generated writing uses an optional local template, not AI.</Text>
    <TextInput style={s.input} value={place} onChangeText={v=>{setPlace(v);setNarrative(undefined);}} maxLength={120} placeholder="Where did you travel?" placeholderTextColor="#A1A1AA" accessibilityLabel="Journal location"/>
    <TextInput style={s.input} value={date} onChangeText={v=>{setDate(v);setNarrative(undefined);}} maxLength={10} placeholder="YYYY-MM-DD" placeholderTextColor="#A1A1AA" accessibilityLabel="Memory date"/>
    <TextInput style={[s.input,{minHeight:150,textAlignVertical:'top'}]} multiline value={note} onChangeText={v=>{setNote(v);setNarrative(undefined);}} maxLength={5000} placeholder="What made this journey memorable?" placeholderTextColor="#A1A1AA" accessibilityLabel="Your travel memory"/>
    <Text style={s.muted}>{note.length} / 5,000 characters · Drafts are saved only when you press Save.</Text>
    {web && <View style={s.panel}>
      <Text style={s.tag}>OPTIONAL PHOTOS · UP TO THREE PER MEMORY</Text>
      <Action title={consent ? '✓ Allow local photo import' : 'Allow local photo import'} onPress={()=>setConsent(v=>!v)}/>
      <Text style={s.muted}>Only choose photos you have permission to use. Photos are stored with saved notes on this shared browser and included in exports. Removing consent disables new imports; remove existing photos below to delete them from your draft, then save.</Text>
      <input style={{width:'100%',maxWidth:'100%',color:'#D1D5DB'}} aria-label="Import a travel photo" type="file" accept="image/jpeg,image/png,image/webp" disabled={!consent || photoBusy || photos.length>=3} onChange={async e=>{const file=e.target.files?.[0];e.target.value='';if(!file)return;setPhotoBusy(true);try{const photo=await importJournalPhoto(file);setPhotos(p=>[...p,photo].slice(0,3));}catch(error){fail(error);}finally{setPhotoBusy(false);}}}/>
      {photos.map((photo,i)=><View key={i} style={s.panel}><Image source={{uri:photo.dataUrl}} accessibilityLabel={photo.caption || 'Your travel photo'} style={{width:'100%',height:200}} resizeMode="contain"/><TextInput style={s.input} accessibilityLabel={`Photo ${i+1} caption`} value={photo.caption} maxLength={200} onChangeText={caption=>setPhotos(p=>p.map((v,j)=>j===i?{...v,caption}:v))}/><Action title={`Remove photo ${i+1}`} onPress={()=>setPhotos(p=>p.filter((_,j)=>j!==i))}/></View>)}
      <Text style={s.tag}>OPTIONAL TRIP CONTEXT</Text>
      {plan && <Action title={`Use selected trip: ${plan.destination}`} onPress={()=>{setTrip({id:plan.trip_id,destination:plan.destination,startDate:plan.start_date,endDate:plan.end_date});setNarrative(undefined);}}/>}
      {!plan && <Text style={s.muted}>Open or generate a trip first to attach its context. Your journal works without a trip.</Text>}
      {trip && <><Text style={s.muted}>Selected plan: {trip.destination} · {trip.startDate} – {trip.endDate}. This does not prove a visit.</Text><Action title="Remove trip context" onPress={()=>{setTrip(undefined);setNarrative(undefined);}}/></>}
      <Action title="Generate a local narrative" disabled={!trip || !note.trim()} onPress={()=>setNarrative(generateJournalNarrative({place,date,note,trip}))}/>
      {narrative && <><Text style={s.tag}>GENERATED LOCALLY · TEMPLATE, NOT AI · ORIGINAL NOTE PRESERVED</Text><Text selectable style={s.muted}>{narrative}</Text><Action title="Remove generated text" onPress={()=>setNarrative(undefined)}/></>}
    </View>}
    <View style={s.row}>
      {web && <Action title={editing ? 'Save changes' : 'Save memory on this browser'} disabled={!ready || photoBusy || !!storageError || !place.trim() || !note.trim()} onPress={save}/>}
      {editing && <Action title="Cancel editing" disabled={photoBusy} onPress={clear}/>}
      <Action title="Share my travel note" disabled={!note.trim()} onPress={()=>share({place:place.trim() || 'My journey',date,note:note.trim()})}/>
    </View>
    {!!note.trim() && <Text selectable style={s.muted}>{journalText({place:place.trim() || 'My journey',date,note:note.trim()})}</Text>}
    {!!feedback && <Text accessibilityLiveRegion="polite" style={s.tag}>{feedback}</Text>}
    {!!storageError && <View style={s.panel}><Text accessibilityRole="alert" style={s.muted}>{storageError} Saving and deleting are disabled. You can still copy or share your draft.</Text><Action title="Retry reading saved notes" onPress={load}/></View>}
    {web && <>
      <Text style={s.heading}>Your saved memories · {entries.length}</Text>
      <Text style={s.muted}>Select saved memories for a printable journal. Your draft and search filter do not change the selection. The print tab offers your browser’s Save as PDF option.</Text>
      <View style={s.row}><Action title="Select all memories for export" disabled={!entries.length} onPress={()=>setSelected(entries.map(e=>e.id))}/><Action title="Clear export selection" onPress={()=>setSelected([])}/><Action title={`Print / PDF selected memories (${entries.filter(e=>selected.includes(e.id)).length})`} disabled={!entries.some(e=>selected.includes(e.id))} onPress={()=>{try{openJournalPrint(entries.filter(e=>selected.includes(e.id)).sort((a,b)=>a.date.localeCompare(b.date)));}catch(error){fail(error);}}}/></View>
      <TextInput style={s.input} value={filter} onChangeText={setFilter} placeholder="Search location, date or memory" placeholderTextColor="#A1A1AA" accessibilityLabel="Search saved memories"/>
      {!entries.length && !storageError && ready && <Text style={s.muted}>Your journal is waiting for its first memory.</Text>}
      {entries.length > 0 && !shown.length && <Text style={s.muted}>No memories match this search.</Text>}
      {shown.map(entry=><View key={entry.id} style={[s.panel,{borderColor:'#5A422C'}]}>
        <Text style={s.tag}>{entry.date} · WRITTEN BY YOU</Text><Text style={s.heading}>{entry.place}</Text><Text selectable style={s.muted}>{entry.note}</Text>
        {(entry.photos || []).map((p,i)=><View key={i}><Image source={{uri:p.dataUrl}} accessibilityLabel={p.caption || 'Saved travel photo'} style={{width:'100%',height:200}} resizeMode="contain"/><Text style={s.muted}>{p.caption}</Text></View>)}
        {entry.narrative && <><Text style={s.tag}>GENERATED LOCALLY · TEMPLATE, NOT AI</Text><Text selectable style={s.muted}>{entry.narrative}</Text></>}
        <Action title={`${selected.includes(entry.id)?'✓ ':''}Export ${entry.place} · ${entry.date}`} onPress={()=>setSelected(ids=>ids.includes(entry.id)?ids.filter(id=>id!==entry.id):[...ids,entry.id])}/>
        <View style={s.row}><Action title={`Edit ${entry.place}`} disabled={photoBusy || !!storageError} onPress={()=>{setEditing(entry.id);setPlace(entry.place);setDate(entry.date);setNote(entry.note);setPhotos(entry.photos || []);setTrip(entry.trip);setNarrative(entry.narrative);setFeedback('Editing your saved memory above.');setDeleting(null);}}/>
          <Action title={`Share ${entry.place}`} onPress={()=>share(entry)}/><Action title={`Delete ${entry.place}`} disabled={!!storageError} onPress={()=>setDeleting(entry.id)}/></View>
        {deleting === entry.id && <View style={s.panel}><Text style={s.muted}>Delete this memory from this browser? This cannot be undone.</Text><View style={s.row}><Action title="Confirm delete memory" onPress={()=>{try{setEntries(deleteJournalEntry(window.localStorage,entry.id));if(editing===entry.id)clear();setDeleting(null);setFeedback('Memory deleted from this browser.');}catch(error){fail(error);}}}/><Action title="Keep memory" onPress={()=>setDeleting(null)}/></View></View>}
      </View>)}
    </>}
  </View>;
}
