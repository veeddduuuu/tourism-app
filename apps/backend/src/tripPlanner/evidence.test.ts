import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mergeSafetyEvidence,mergeWeatherEvidence} from './evidence';
import {safetyReportSchema,weatherReportSchema,tripPlanRequestSchema} from './types';
const weather=weatherReportSchema.parse({summary:'Sunny',source:'open-meteo',resolved_place:'Jaipur'});
test('model cannot label unavailable weather as a real forecast',()=>{
 assert.equal(mergeWeatherEvidence(weather,null).source,'llm');
 const result=mergeWeatherEvidence(weather,{ok:true,place:{name:'Jaipur',latitude:26,longitude:75,country:'India',admin1:'Rajasthan'},mode:'seasonal_fallback',daily:[],source:'open-meteo',notes:[],raw_error:null,toPromptBlock:()=>''});
 assert.equal(result.source,'seasonal');assert.match(result.summary,/not a live forecast/);
});
test('model safety headlines and source claims are discarded without provider evidence',()=>{
 const proposed=safetyReportSchema.parse({summary:'Safe',risk_level:'low',safe_to_visit:true,headlines:[{title:'Invented',source:'Invented',url:'https://example.com',published_at:''}],sources_note:'Verified live'});
 const result=mergeSafetyEvidence(proposed,null);
 assert.deepEqual(result.headlines,[]);assert.equal(result.risk_level,'unknown');assert.equal(result.safe_to_visit,null);assert.match(result.sources_note,/No live/);
});
test('trip validation rejects impossible or reversed dates before calling any provider',()=>{
 const base={destination:'Jaipur',start_date:'2026-11-12',end_date:'2026-11-14',budget:{amount:20000,currency:'INR'}};
 assert.ok(tripPlanRequestSchema.safeParse(base).success);
 assert.equal(tripPlanRequestSchema.safeParse({...base,start_date:'2026-02-30'}).success,false);
 assert.equal(tripPlanRequestSchema.safeParse({...base,end_date:'2026-11-01'}).success,false);
 assert.equal(tripPlanRequestSchema.safeParse({...base,start_date:'2025-02-29'}).success,false);
 assert.ok(tripPlanRequestSchema.safeParse({...base,start_date:'2024-02-29',end_date:'2024-03-01'}).success);
});

test('unknown safety never defaults to permission to visit',()=>{
 assert.equal(safetyReportSchema.parse({summary:'No evidence'}).safe_to_visit,null);
 assert.equal(safetyReportSchema.parse({summary:'High risk',risk_level:'high'}).safe_to_visit,false);
});

test('outside forecast horizon makes no provider request; missing provider numbers stay unavailable',async()=>{
 const {fetchDailyForecast}=await import('./tools/weatherOpenMeteo');
 const savedFetch=globalThis.fetch;let calls=0;
 globalThis.fetch=async()=>{calls++;return new Response(JSON.stringify({daily:{time:[new Date().toISOString().slice(0,10)],weather_code:[null],temperature_2m_max:[30],temperature_2m_min:[20],precipitation_probability_max:[null]}}),{status:200});};
 const place={name:'Jaipur',latitude:26.9,longitude:75.8,country:'India',admin1:'Rajasthan'};
 try {
   const far=new Date(Date.now()+30*86400000).toISOString().slice(0,10);
   assert.deepEqual((await fetchDailyForecast(place,far,far)).daily,[]);assert.equal(calls,0);
   const today=new Date().toISOString().slice(0,10);
   assert.deepEqual((await fetchDailyForecast(place,today,today)).daily,[]);assert.equal(calls,1);
 } finally {globalThis.fetch=savedFetch;}
});

test('new itineraries must cover the requested calendar dates exactly once and in order', async () => {
  const { itineraryScheduleSchema } = await import('./types');
  const schema = itineraryScheduleSchema({ start_date: '2024-02-28', end_date: '2024-03-01' });
  const dates = ['2024-02-28', '2024-02-29', '2024-03-01'];
  const draft = (days: string[]) => ({ summary: 'Trip', days: days.map(date => ({ date })) });

  assert.ok(schema.safeParse(draft(dates)).success);
  assert.equal(schema.safeParse(draft([])).success, false);
  assert.equal(schema.safeParse(draft([dates[0], dates[2]])).success, false);
  assert.equal(schema.safeParse(draft([dates[0], dates[0], dates[2]])).success, false);
  assert.equal(schema.safeParse(draft([...dates].reverse())).success, false);
  assert.equal(schema.safeParse(draft([...dates, '2024-03-02'])).success, false);
  assert.ok(itineraryScheduleSchema({ start_date: dates[0], end_date: dates[0] })
    .safeParse(draft([dates[0]])).success);
});

test('new itinerary drafts reject negative and infinite daily estimates', async () => {
  const { itineraryScheduleSchema } = await import('./types');
  const date = '2026-11-13';
  const schema = itineraryScheduleSchema({ start_date: date, end_date: date });
  for (const estimated_cost of [-1, Infinity]) {
    assert.equal(schema.safeParse({ summary: 'Trip', days: [{ date, estimated_cost }] }).success, false);
  }
});

test('a same-day trip has no lodging nights and a three-day trip budgets across all three days', async () => {
  const { remainingDailyHint, tripNights } = await import('./budgetMath');
  const { TripMemory } = await import('./memory');
  const request = tripPlanRequestSchema.parse({
    destination: 'Jaipur',
    start_date: '2026-11-13',
    end_date: '2026-11-13',
    budget: { amount: 12000, currency: 'INR' },
  });
  assert.equal(tripNights(new TripMemory(request)), 0);
  const threeDays = new TripMemory({ ...request, end_date: '2026-11-15' });
  assert.equal(tripNights(threeDays), 2);
  assert.match(remainingDailyHint(threeDays), /4000\/day across 3 day/);
});

test('planner validates explicit intercity mode and the full lodging stay', async () => {
  const { TravelAgent, TripTransportUnmetError } = await import('./agents/travel');
  const { HotelsAgent } = await import('./agents/hotels');
  const { TripMemory } = await import('./memory');
  type Llm = import('./llm').TripPlannerLlm;
  class TravelSchema extends TravelAgent {
    schema = this.schemaFor;
  }
  class LodgingSchema extends HotelsAgent {
    schema = this.schemaFor;
  }
  const request = tripPlanRequestSchema.parse({
    destination: 'Jaipur', origin: 'Delhi',
    start_date: '2026-11-12', end_date: '2026-11-14',
    budget: { amount: 24000, currency: 'INR' },
    preferences: { transport_mode: 'train' },
  });
  const memory = new TripMemory(request);
  const travelAgent = new TravelSchema({} as Llm);
  const travel = travelAgent.schema(memory);
  const lodging = new LodgingSchema({} as Llm).schema(memory);
  assert.ok(travel.safeParse({ summary: 'Rail', to_destination: [{ mode: 'Train' }] }).success);
  assert.equal(travel.safeParse({ summary: 'Flight', to_destination: [{ mode: 'flight' }] }).success, false);
  assert.throws(
    () => travelAgent.writeToMemory(memory, travel.parse({ summary: 'No rail option' })),
    TripTransportUnmetError
  );
  assert.ok(lodging.safeParse({ summary: 'Stay', recommendations: [{ name: 'Stay', nights: 2 }] }).success);
  assert.equal(lodging.safeParse({ summary: 'Stay', recommendations: [{ name: 'Stay', nights: 1 }] }).success, false);
  assert.equal(lodging.safeParse({ summary: 'Stay', recommendations: [] }).success, false);
});

test('spending targets reserve a daily allowance and account for day trips', async () => {
  const { envelopeHint } = await import('./budgetMath');
  const request = (stay: number, travel: number, end_date = '2026-12-25') =>
    tripPlanRequestSchema.safeParse({
      destination: 'Jaipur', start_date: '2026-12-24', end_date,
      budget: { amount: 20000, currency: 'INR' },
      preferences: { constraints: { allocation: { stay, travel } } },
    }).success;
  assert.equal(request(40, 30), true);
  assert.equal(request(60, 40), false);
  assert.equal(request(0, 30), false);
  assert.equal(request(0, 30, '2026-12-24'), true);
  const hint = envelopeHint(20000, 'INR', 1, 2, {stay: 40, travel: 30});
  assert.match(hint, /lodging ≤8000/);
  assert.match(hint, /travel ≤6000/);
  assert.match(hint, /activities ≤6000/);
  assert.match(envelopeHint(20000, 'INR', 0, 1), /lodging ≤0/);
});
