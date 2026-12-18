import { test } from 'node:test';
import assert from 'node:assert/strict';
import { packingContext, packingInputHash, packingMutationSchema, mutateChecklist } from './packingChecklist';
import type { PackingList } from '@aaroh/shared';
const list: PackingList = { tripId: 'trip', title: 'Trip', summary: '', items: [{id:'id',name:'ID',quantity:'1',category:'documents',essential:true}],tips:[],warnings:[],generatedAt:'date',cached:false,inputHash:'hash' };
test('check and uncheck preserve generated metadata and original list', () => {
  const checked = mutateChecklist(list, {action:'check',itemId:'id',checked:true});
  assert.equal(checked.items[0].checked,true); assert.equal(list.items[0].checked,undefined);
  assert.equal(mutateChecklist(checked,{action:'check',itemId:'id',checked:false}).items[0].checked,false);
  assert.equal(checked.generatedAt,list.generatedAt);
});
test('custom items get stable ids and survive JSON persistence', () => {
  const stored = JSON.parse(JSON.stringify(mutateChecklist(list,{action:'add',name:'Glasses',quantity:'1 pair'}))) as PackingList;
  assert.equal(stored.items[1].custom,true);
  assert.equal(mutateChecklist(stored,{action:'check',itemId:stored.items[1].id,checked:true}).items[1].checked,true);
});
test('rejects blank input, unknown actions, nonexistent items and client ownership', () => {
  for (const value of [{action:'add',name:' '},{action:'add',name:'x'.repeat(121)},{action:'check',itemId:'id',checked:'true'},{action:'remove'}, {action:'add',name:'Hat',userId:'another'}]) assert.equal(packingMutationSchema.safeParse(value).success,false);
  assert.throws(()=>mutateChecklist(list,{action:'check',itemId:'missing',checked:true}));
});
test('nested planner dates, activities and travelers reach prompt; missing forecast is explicit', () => {
  const trip = {duration:2, preferences:{travelers:2,pace:'relaxed'},generatedItinerary:{destination:'Jaipur',start_date:'2026-12-01',end_date:'2026-12-02',itinerary:{days:[{city:'Jaipur',morning:'Visit fort',afternoon:'Museum',evening:'Rest'}]},weather:{source:'llm',summary:'Seasonal context',daily:[{high_c:30}]}}};
  const context = packingContext(trip); const parsed = JSON.parse(context.prompt);
  assert.equal(parsed.dates.start,'2026-12-01'); assert.equal(parsed.travelers,2);assert.equal(parsed.days[0].activities[0],'Visit fort'); assert.equal(context.hasForecast,false);assert.deepEqual(parsed.weather.daily,[]);assert.match(context.warnings.join(),/No verified forecast/);
  const hash = packingInputHash(trip); trip.generatedItinerary.itinerary.days[0].morning='Temple';assert.notEqual(packingInputHash(trip),hash);
});
test('saved Open-Meteo forecast remains explicitly dated trip context', () => {
  const context = packingContext({duration:1,preferences:{},generatedItinerary:{weather:{source:'Open-Meteo',daily:[{date:'2026-12-01',high_c:25}]}}});
  assert.equal(context.hasForecast,true);assert.match(context.warnings[0],/not refreshed/);
});
test('traveler can remove a custom item without losing generated advice', () => {
  const added = mutateChecklist(list, {action:'add', name:'Bag', quantity:'1'});
  const remove = packingMutationSchema.parse({action:'remove', itemId:added.items[1].id});
  assert.deepEqual(mutateChecklist(added, remove), list);
  assert.throws(() => mutateChecklist(added, {action:'remove',itemId:'id'}));
});

test('Potli packing context includes cultural, festival, pilgrimage and stop categories and updates cache hash', () => {
  const trip = {
    duration: 2,
    preferences: {
      travelers: 2,
      pace: 'relaxed',
      preferences: { pilgrimage: 'amritsar', constraints: { accessibility: 'step-free routes', food: 'vegetarian' } },
    },
    generatedItinerary: {
      destination: 'Amritsar',
      start_date: '2026-11-02',
      end_date: '2026-11-03',
      accepted_festivals: [{ eventName: 'Gurpurab', choice: 'include_celebration', start: '2026-11-02', end: '2026-11-02' }],
      festival_overlay: { status: 'month_matches', items: [{ id: 'f1', name: 'Diwali', month: 11, state: 'Punjab', national: true }] },
      itinerary: { days: [{ date: '2026-11-02', city: 'Amritsar', stops: [{ name: 'Golden Temple', category: 'temple' }] }] },
      weather: { source: 'Open-Meteo', daily: [{ date: '2026-11-02', high_c: 24 }] },
    },
  };
  const context = packingContext(trip);
  const parsed = JSON.parse(context.prompt);
  assert.equal(parsed.cultural.pilgrimage, 'amritsar');
  assert.deepEqual(parsed.cultural.stopCategories, ['temple']);
  assert.equal(parsed.cultural.acceptedFestivals[0].name, 'Gurpurab');
  assert.equal(parsed.cultural.seasonalFestivals[0].name, 'Diwali');
  assert.equal(parsed.cultural.travelerNotes.accessibility, 'step-free routes');
  assert.equal(context.hasForecast, true);

  const hash1 = packingInputHash(trip);
  trip.generatedItinerary.accepted_festivals[0].choice = 'avoid_affected_areas';
  assert.notEqual(packingInputHash(trip), hash1);
});
