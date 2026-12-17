import {test} from 'node:test';import assert from 'node:assert/strict';
import {ROUTE_KEY,distanceKm,moveRouteStop,optimizeRoute,readRoute,routeKm,saveRoute,type RouteStop} from './routeOrder';
const point=(id:string,lng:number,locked=false):RouteStop=>({id,name:id,lat:0,lng,timings:null,locked});
test('exact shortest order reduces a backtrack and preserves original input',()=>{const stops=[point('start',0),point('far',3),point('near',1),point('middle',2)];const copy=structuredClone(stops);const next=optimizeRoute(stops);assert.deepEqual(next.map(s=>s.id),['start','near','middle','far']);assert.ok(routeKm(next)<routeKm(stops));assert.deepEqual(stops,copy);assert.ok(Math.abs(distanceKm(point('a',0),point('b',1))-111.195)<0.01);});
test('position locks and fixed start survive optimization',()=>{const stops=[point('start',0),point('fixed',3,true),point('near',1),point('middle',2)];const next=optimizeRoute(stops);assert.equal(next[0].id,'start');assert.equal(next[1].id,'fixed');assert.deepEqual(new Set(next.map(s=>s.id)),new Set(stops.map(s=>s.id)));assert.ok(routeKm(next)<=routeKm(stops));});
test('invalid coordinates, duplicates and too many stops fail without inventing positions',()=>{for(const stops of [[point('a',NaN)],[point('a',181)],[point('a',0),point('a',1)],Array.from({length:9},(_,i)=>point(String(i),i))])assert.throws(()=>optimizeRoute(stops));assert.deepEqual(optimizeRoute([]),[]);});
test('equal/coincident points keep original order and manual moves respect locks',()=>{const stops=[point('a',0),point('b',0),point('c',0)];assert.deepEqual(optimizeRoute(stops),stops);assert.equal(moveRouteStop(stops,2,-1)[1].id,'c');assert.throws(()=>moveRouteStop(stops,1,-1));assert.throws(()=>moveRouteStop([{...stops[0]}, {...stops[1],locked:true},stops[2]],2,-1));});
test('route persistence detects stale/corrupt/quota data and preserves prior value',()=>{const data=new Map<string,string>();const s={getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>{data.set(k,v);}};const first=saveRoute(s,[point('a',0)],null);assert.equal(readRoute(s)[0].id,'a');assert.throws(()=>saveRoute(s,[],null),/another tab/);assert.throws(()=>saveRoute({...s,setItem:()=>{throw new Error('quota');}},[],first),/full/);assert.equal(s.getItem(ROUTE_KEY),first);s.setItem(ROUTE_KEY,'{broken');assert.throws(()=>saveRoute(s,[],null),/preserved/);assert.equal(s.getItem(ROUTE_KEY),'{broken');});

import { schedule } from './daySchedule';
import type { ItineraryDay, Place, TripPlan } from '../services/contracts';

test('a closed stop leaves time for the next visit and a late arrival respects departure', () => {
  const day = {
    date: '2026-12-17',
    stops: ['a', 'b', 'c'].map(id => ({
      name: id, place_id: id, from_catalog: true, category: null, lat: null, lng: null,
    })),
  } as ItineraryDay;
  const plan = {
    start_date: day.date, end_date: day.date,
    request: { preferences: { constraints: { arrival: '09:00', departure: '15:00' } } },
  } as TripPlan;
  const places = new Map<string, Place>([
    ['a', { timings: 'Closed on Thursdays' } as Place],
    ['b', { timings: '10:30 – 18:00' } as Place],
    ['c', { timings: '09:00 - 12:00' } as Place],
  ]);
  const [first, second, third] = schedule(plan, day, places);
  assert.equal(first.conflict, 'Closed on this day');
  assert.equal(second.start, 630);
  assert.equal(second.transfer, 0);
  assert.equal(third.conflict, 'Outside opening hours');
  places.delete('c');
  assert.equal(schedule(plan, day, places)[2].conflict, 'Outside available time');
});
