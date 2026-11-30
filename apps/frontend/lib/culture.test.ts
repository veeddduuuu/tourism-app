import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateJournalNarrative, JournalEntry } from './journal';
import { journalHTML } from './journalExport';
import { PASSPORT_KEY, readManualPassport, updateManualPassport } from './manualPassport';
const entry:JournalEntry={id:'one',place:'Jaipur <script>alert(1)</script>',date:'2026-11-09',note:'We stopped for tea & watched the sunset.',updatedAt:'2026-11-09T10:00:00Z',trip:{id:'trip',destination:'Jaipur',startDate:'2026-11-09',endDate:'2026-11-12'}};
test('generated local narrative only quotes selected plan and original note',()=>{
  const note=entry.note; const result=generateJournalNarrative(entry);
  assert.ok(result.includes(note)); assert.ok(result.includes('2026-11-09 to 2026-11-12')); assert.equal(entry.note,note);
  assert.throws(()=>generateJournalNarrative({...entry,trip:undefined}),/trip/);
});
test('journal export escapes user text and labels original and generated writing separately',()=>{
  const html=journalHTML([{...entry,narrative:generateJournalNarrative(entry)}]);
  assert.ok(html.includes('&lt;script&gt;')); assert.ok(!html.includes('<script>')); assert.ok(html.includes('tea &amp; watched')); assert.ok(html.includes('WRITTEN BY YOU')); assert.ok(html.includes('NOT AI')); assert.ok(html.includes('not proof of travel')); assert.throws(()=>journalHTML([]),/Select/);
});
test('manual collection is idempotent and survives fresh reads; remove preserves other places',()=>{
  let raw:string|null=null; const storage={getItem:()=>raw,setItem:(key:string,v:string)=>{assert.equal(key,PASSPORT_KEY);raw=v;}};
  const place={id:'7fbb4af3-2850-41cc-92b4-92ed6240f971',name:'Taj Mahal',region:'Uttar Pradesh'};
  updateManualPassport(storage,place); updateManualPassport(storage,place); assert.equal(readManualPassport(storage).length,1); assert.equal(readManualPassport(storage)[0].method,'manual');
  updateManualPassport(storage,{...place,id:'7fbb4af3-2850-41cc-92b4-92ed6240f972'}); updateManualPassport(storage,place,true); assert.equal(readManualPassport(storage).length,1);
});
test('manual collection preserves corrupt data and rejects failed writes',()=>{
  const raw='{broken'; const storage={getItem:()=>raw,setItem:()=>{throw new Error('Must not write');}};
  assert.throws(()=>updateManualPassport(storage,{id:'bad',name:'Taj',region:'UP'}),/preserved/); assert.equal(storage.getItem(),raw);
  assert.throws(()=>updateManualPassport({...storage,getItem:()=>null},{id:'bad',name:'Taj',region:'UP'}),/preserved/);
});
