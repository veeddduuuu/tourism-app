import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deleteJournalEntry, JOURNAL_KEY, JournalEntry, readJournal, saveJournalEntry } from './journal';
const entry: JournalEntry = {id:'one',place:'Jaipur',date:'2026-11-09',note:'An evening at Hawa Mahal.',updatedAt:'2026-11-09T12:00:00Z'};
function storage(initial: string | null = null) { let raw = initial; return { getItem: (_key:string)=>raw, setItem: (key:string,value:string)=>{assert.equal(key,JOURNAL_KEY);raw=value;}, raw:()=>raw }; }
test('save, edit, reload and delete preserve unrelated memories', () => {
  const store = storage(); saveJournalEntry(store,entry); saveJournalEntry(store,{...entry,id:'two',place:'Agra'});
  saveJournalEntry(store,{...entry,note:'Edited memory'});
  assert.equal(readJournal(store).length,2); assert.equal(readJournal(store)[0].note,'Edited memory');
  assert.equal(deleteJournalEntry(store,'one')[0].place,'Agra'); assert.equal(readJournal(store).length,1);
});
test('corrupt or future-version data blocks mutation and is preserved', () => {
  for (const raw of ['{bad','{"version":2}',JSON.stringify([{...entry,date:'2026-02-30'}]),JSON.stringify([entry,entry])]) {
    const store = storage(raw);
    assert.throws(()=>saveJournalEntry(store,entry),/preserved/); assert.throws(()=>deleteJournalEntry(store,'one'),/preserved/); assert.equal(store.raw(),raw);
  }
});
test('blank memory, excessive text and invalid calendar dates are rejected', () => {
  for(const invalid of [{...entry,note:' '},{...entry,note:'x'.repeat(5001)},{...entry,date:'2026-02-29'},{...entry,place:''}]) assert.throws(()=>saveJournalEntry(storage(),invalid));
});
test('storage quota failure leaves the previous saved journal intact', () => {
  const raw=JSON.stringify([entry]); const store={getItem:()=>raw,setItem:()=>{throw new Error('Storage full');}};
  assert.throws(()=>saveJournalEntry(store,{...entry,id:'two'}),/Storage full/); assert.equal(readJournal(store).length,1);
});
test('fifty-note limit permits edits and rejects additions without data loss', () => {
  const store=storage(JSON.stringify(Array.from({length:50},(_,i)=>({...entry,id:String(i)}))));
  assert.throws(()=>saveJournalEntry(store,{...entry,id:'new'}),/50/); saveJournalEntry(store,{...entry,id:'0',note:'Edited'}); assert.equal(readJournal(store).length,50);
});

test('legacy notes and new photos, trip context and generated text round-trip together', () => {
  const store = storage(JSON.stringify([entry]));
  const enhanced = {...entry,id:'photo',photos:[{dataUrl:'data:image/jpeg;base64,/9j/AA==',caption:'My photo'}],trip:{id:'plan',destination:'Jaipur',startDate:'2026-11-09',endDate:'2026-11-12'},narrative:'Generated locally'};
  saveJournalEntry(store,enhanced); assert.deepEqual(readJournal(store)[0],enhanced); assert.equal(readJournal(store)[1].note,entry.note);
  for (const photos of [[{dataUrl:'https://example.com/photo',caption:''}],Array(4).fill(enhanced.photos[0]),[{...enhanced.photos[0],caption:'x'.repeat(201)}]]) assert.throws(()=>saveJournalEntry(store,{...enhanced,photos}));
});
