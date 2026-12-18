import assert from 'node:assert/strict';
import test from 'node:test';
import type { ItineraryDay } from '../services/contracts';
import { arrivalCandidate, indiaDate, mapsDirections, nextTripStop, tripStops } from './tripCompanion';

const palace = { lat: 26.9239, lng: 75.8267 };
const day: ItineraryDay = {
  date: '2026-12-15', city: 'Jaipur', theme: 'Old city', morning: '', afternoon: '', evening: '',
  estimated_cost: 0, weather_note: '', meals: [], places: ['Palace', 'Bazaar'],
  stops: [{ name: 'Palace', place_id: 'place-id', from_catalog: true, category: 'heritage', ...palace }],
};

test('catalog stops retain order and suggestions do not get fabricated coordinates', () => {
  assert.deepEqual(tripStops(day), [
    { key: '2026-12-15:place-id', name: 'Palace', placeId: 'place-id', point: palace },
    { key: '2026-12-15:bazaar', name: 'Bazaar', placeId: undefined, point: undefined },
  ]);
  assert.equal(tripStops({ ...day, stops: undefined }).length, 2);
});

test('an arrival prompt requires a recent, accurate fix at a planned stop', () => {
  const now = 100_000;
  const fix = { ...palace, accuracy: 12, timestamp: now - 1000 };
  assert.equal(arrivalCandidate(tripStops(day), fix, now)?.name, 'Palace');
  assert.equal(arrivalCandidate(tripStops(day), { ...fix, accuracy: 250 }, now), undefined);
  assert.equal(arrivalCandidate(tripStops(day), { ...fix, timestamp: 100 }, now), undefined);
  assert.equal(arrivalCandidate(tripStops(day), { ...fix, lng: 75.89 }, now), undefined);
});

test('directions hand off the destination without putting the traveler origin in the link', () => {
  const url = new URL(mapsDirections(palace));
  assert.equal(url.origin, 'https://www.google.com');
  assert.equal(url.searchParams.get('destination'), '26.9239,75.8267');
  assert.equal(url.searchParams.has('origin'), false);
  assert.equal(indiaDate(Date.parse('2026-12-14T21:00:00Z')), '2026-12-15');
});

test('Home skips past dates and recorded visits, including completed days', () => {
  const days = [day, { ...day, date: '2026-12-16' }];
  const visits = { '2026-12-15:place-id': 'visited' };
  assert.equal(nextTripStop(days, visits, day.date)?.name, 'Bazaar');
  assert.deepEqual(nextTripStop(days, { ...visits, '2026-12-15:bazaar': 'visited' }, day.date),
    { name: 'Palace', date: '2026-12-16' });
  assert.equal(nextTripStop(days, {}, '2026-12-16')?.date, '2026-12-16');
  assert.equal(nextTripStop(days, {}, '2026-12-17'), undefined);
});

import { updateManualPassport } from './manualPassport';
test('stamp retries and repeat visits retain one collectible and distinct trip links',()=>{
 let value:string|null=null;
 const storage={getItem:()=>value,setItem:(_:string,v:string)=>{value=v}};
 const place={id:'dc74ef89-3076-44ec-9c3d-961ffc6373ff',name:'Hawa Mahal',region:'Rajasthan'};
 const link={trip:'one',stop:'2026-11-12:'+place.id,date:'2026-11-12T10:00:00Z'};
 updateManualPassport(storage,place);
 updateManualPassport(storage,place,false,link);
 updateManualPassport(storage,place,false,link);
 const stamps=updateManualPassport(storage,place,false,{...link,trip:'two'});
 assert.equal(stamps.length,1);
 assert.equal(stamps[0].links?.length,2);
});

import { schedule, timingRevision } from './daySchedule';
import type { TripPlan } from '../services/contracts';
test('late departure preserves visits, flags the remaining conflict and expires on route changes',()=>{
 const plan={trip_id:'a',budget:{total:1200}} as TripPlan;
 const timing={from:1170,completed:['Palace'],revision:timingRevision(plan,day)};
 const revised=schedule(plan,day,new Map(),timing);
 assert.equal(revised[0].start,540);
 assert.equal(revised[1].conflict,'Outside available time');
 assert.equal(revised[1].start,null);
 const changed={...day,places:['Palace','Museum']};
 assert.ok(schedule(plan,changed,new Map(),timing)[1].start);
 assert.ok(schedule(plan,day,new Map())[1].start);
});

import { tripRecap, recapText } from './tripRecap';
test('only confirmed visits and exactly associated memories link to trip stamps',()=>{
 const trip={trip_id:'t',itinerary:{days:[day]}} as TripPlan;
 const stop=tripStops(day)[0].key;
 const at='2026-12-15T07:00:00Z';
 const entry={place:'Palace',id:'1',date:day.date,note:'Courtyard',updatedAt:at};
 const linked={...entry,trip:{id:'t',destination:'Jaipur',startDate:day.date,endDate:day.date},visit:{stop,at}};
 const stamp={id:'place-id',name:'Palace',region:'Rajasthan',method:'manual' as const,recordedAt:at,links:[{trip:'scope',stop,date:at}]};
 const pages=tripRecap(trip,{[stop]:at},[stamp],[entry,linked],'scope');
 assert.deepEqual(pages[0].seals[0].notes,[linked]);
 assert.equal(pages[0].memories.length,1);
 assert.ok(!recapText(pages).includes('Bazaar'));
 assert.equal(tripRecap(trip,{},[stamp],[entry,linked],'scope')[0].seals.length,0);
 assert.equal(tripRecap(trip,{[stop]:at},[stamp],[linked],'other')[0].seals.length,0);
});
