import {test} from 'node:test';
import assert from 'node:assert/strict';
import {checkItinerary, proposeLocalEdit, proposeWeatherSwap, readReview, writeReview} from './tripReview';
import type {TripPlan,WeatherAlternative} from '../services/contracts';
const day = (date:string) => ({date,theme:'City',morning:'Fort',afternoon:'Garden',evening:'Rest',meals:[],places:['Fort','Garden'],stops:[{name:'Fort',place_id:'fort',from_catalog:true,category:'fort',lat:null,lng:null,locked:true},{name:'Garden',place_id:'garden',from_catalog:true,category:'nature',lat:null,lng:null}],estimated_cost:1000,weather_note:''});
const plan=()=>({trip_id:'fixture',itinerary:{summary:'Test fixture',days:[day('2026-11-10'),day('2026-11-11')]},budget:{activities:1000,food:1000,lodging:0,travel:0,misc:0,total:2000,variance:0,currency:'INR',within_budget:true,suggestions:[]}} as unknown as TripPlan);
const museum={kind:'place',from_catalog:true,place_id:'museum',name:'Catalog Museum',category:'museum',lat:1,lng:2,replaces:'afternoon: Garden'} as WeatherAlternative;
test('cheaper and less walking proposals preserve original and locked stops',()=>{
 const original=plan();
 for(const request of ['make day two cheaper','less walking']){
  const proposal=proposeLocalEdit(original,request);
  assert.deepEqual(proposal.after.itinerary.days[1].places,['Fort']);
  assert.equal(proposal.after.itinerary.days[1].morning,'Fort');
  assert.equal(proposal.after.itinerary.days[1].stops?.[0].locked,true);
  assert.deepEqual(original,plan());
 }
 assert.ok(proposeLocalEdit(original,'make day two cheaper').after.budget.total<original.budget.total);
});
test('weather fixture creates a candidate, preserves locked slot and never mutates input',()=>{
 const original=plan(),proposal=proposeWeatherSwap(original,1,museum);
 assert.deepEqual(original,plan());
 assert.equal(proposal.after.itinerary.days[1].morning,'Fort');
 assert.deepEqual(proposal.after.itinerary.days[1].places,['Fort','Catalog Museum']);
 assert.throws(()=>proposeWeatherSwap(original,1,{...museum,replaces:'morning: Fort'}),/locked/);
 assert.throws(()=>proposeWeatherSwap(original,1,{...museum,from_catalog:false}),/catalog/);
});
test('verified contradictions and unsupported checks remain distinct',()=>{
 const d=day('2026-11-10');d.morning='09:00–11:00 Fort';d.afternoon='10:30–12:00 Garden';d.stops.push(d.stops[0]);
 const checks=checkItinerary([d],900,800);
 for(const code of ['overlap','duplicate','budget']) assert.ok(checks.some(c=>c.code===code&&c.status==='conflict'));
 assert.ok(checks.some(c=>c.code==='evidence'&&c.status==='unknown'));
 assert.ok(!checkItinerary([day('2026-11-11')],1000,1000).some(c=>c.status==='conflict'));
});
test('proposal and undo journal survive storage roundtrip',()=>{
 const map=new Map<string,string>();
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:(key:string)=>map.get(key)??null,setItem:(key:string,value:string)=>map.set(key,value)}});
 const original=plan(),proposal=proposeLocalEdit(original,'make day two cheaper');
 writeReview(original.trip_id,proposal,null);
 assert.deepEqual(readReview(original.trip_id).pending,proposal);
 writeReview(original.trip_id,null,original);
 assert.deepEqual(readReview(original.trip_id).undo,original);
 writeReview(original.trip_id,null,null);
 assert.equal(readReview(original.trip_id).undo,null);
});

test('critic distinguishes AM and PM and reports partial time ranges as unknown', () => {
  const itineraryDay = day('2026-11-10');
  itineraryDay.morning = '09:00 AM–11:00 AM Fort';
  itineraryDay.evening = '09:00 PM–11:00 PM Garden';
  assert.ok(!checkItinerary([itineraryDay], 1000).some(check => check.status === 'conflict'));

  itineraryDay.afternoon = '10:30 AM–12:30 PM Lunch';
  assert.ok(checkItinerary([itineraryDay], 1000).some(check => check.code === 'overlap'));

  itineraryDay.afternoon = '09:30–10:30 PM Garden';
  const checks = checkItinerary([itineraryDay], 1000);
  assert.ok(!checks.some(check => check.status === 'conflict'));
  assert.ok(checks.some(check => check.status === 'unknown' && /ambiguous/.test(check.message)));
});

test('weather swaps preserve stop order and reject duplicate catalog IDs', () => {
  const original = plan();
  const originalDay = original.itinerary.days[0];
  originalDay.stops![0].locked = false;
  const replacement = { ...museum, replaces: 'morning: Fort' };
  const updated = proposeWeatherSwap(original, 0, replacement).after.itinerary.days[0];
  assert.deepEqual(updated.places, ['Catalog Museum', 'Garden']);
  assert.deepEqual(updated.stops?.map(stop => stop.place_id), ['museum', 'garden']);
  assert.throws(() => proposeWeatherSwap(original, 0, { ...replacement, place_id: 'garden' }), /already present/);
});

import './calendarProposal.test';
import './guideTips.test';
import './tripBriefing.test';
