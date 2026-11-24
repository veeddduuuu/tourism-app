/** Real planner/editor acceptance. Weather fixture is explicitly separate from live acceptance. */
import {createRequire} from 'node:module';
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE_PATH||'/tmp/aaroh-browser-tools/node_modules/playwright');
const out=resolve(process.env.TRIP_REVIEW_EVIDENCE_DIR||'project-tracking/evidence/trip-review');mkdirSync(out,{recursive:true});
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const context=await browser.newContext({viewport:{width:1280,height:1000}});const page=await context.newPage();
page.setDefaultTimeout(20000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
const base=process.env.DEMO_WEB_URL||'http://localhost:8082';
const go=path=>page.goto(base+path,{waitUntil:'domcontentloaded'});
const text=t=>page.getByText(t,{exact:true}).filter({visible:true}).first();
const stored=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('aaroh.active-trip.v1')));
const shot=name=>page.screenshot({path:resolve(out,name+'.png'),fullPage:true});
try {
 await go('/trip-preferences');
 await page.getByPlaceholder('City or region').fill('Jaipur');
 await page.getByPlaceholder('Departure city').fill('Delhi');
 await page.getByPlaceholder('2026-09-10').fill('2026-11-12');await page.getByPlaceholder('2026-09-14').fill('2026-11-14');
 await page.getByPlaceholder('40000').fill('24000');await page.getByPlaceholder('2',{exact:true}).fill('2');
 const responsePromise=page.waitForResponse(r=>r.url().includes('/ai/trip/plan')&&r.request().method()==='POST',{timeout:200000});
 await text('Plan My Trip ✨').click();const response=await responsePromise;const generated=await response.json();
 assert.equal(response.status(),200,JSON.stringify(generated));writeFileSync(resolve(out,'live-plan.json'),JSON.stringify(generated,null,2));
 await text('YOUR AI ITINERARY').waitFor();const original=await stored();assert.ok(original?.itinerary.days.length===3);
 await go('/trip-chat');await page.getByPlaceholder('e.g. make day 2 more relaxed').waitFor();
 await text('Make day two cheaper').click();await text('Apply proposal').waitFor({timeout:30000});
 assert.deepEqual((await stored()).itinerary,original.itinerary);await shot('edit-proposal');
 await text('Apply proposal').click();await page.waitForFunction(total=>JSON.parse(localStorage.getItem('aaroh.active-trip.v1')).budget.total<total,original.budget.total);
 const applied=await stored();assert.ok(applied.itinerary.days[1].places.length<original.itinerary.days[1].places.length);
 await page.reload();await text('Undo last applied edit').waitFor();assert.equal((await stored()).budget.total,applied.budget.total);
 await text('Undo last applied edit').click();await page.waitForFunction(total=>JSON.parse(localStorage.getItem('aaroh.active-trip.v1')).budget.total===total,original.budget.total);
 await page.reload();assert.deepEqual((await stored()).itinerary,original.itinerary);
 await text('Less walking').click();await text('Apply proposal').waitFor();assert.deepEqual((await stored()).itinerary,original.itinerary);
 await text('Apply proposal').click();await page.waitForFunction(count=>JSON.parse(localStorage.getItem('aaroh.active-trip.v1')).itinerary.days[1].places.length<count,original.itinerary.days[1].places.length);
 await text('Undo last applied edit').click();await page.waitForFunction(count=>JSON.parse(localStorage.getItem('aaroh.active-trip.v1')).itinerary.days[1].places.length===count,original.itinerary.days[1].places.length);
 // Labelled rainy-weather fixture using a real museum catalog row. No live-weather acceptance implied.
 const placesResponse=await context.request.get('http://localhost:3000/api/places?city=Jaipur&category=museum&limit=20');const payload=await placesResponse.json();
 const rows=Array.isArray(payload)?payload:payload.data??[];
 const museum=rows.find(p=>!(original.itinerary.days[1].places??[]).includes(p.name));assert.ok(museum,'Need a catalog museum outside current day');
 const fixture={date:original.itinerary.days[1].date,city:'Jaipur',center:null,radius_km:15,weather:{source:'assumed',provider:'AUTOMATED WEATHER FIXTURE — not live',fetched_at:new Date().toISOString(),date:original.itinerary.days[1].date,condition:'rain fixture',precipitation_chance:90,high_c:28,weather_code:63,stressed:true,reasons:['AUTOMATED WEATHER FIXTURE — not live provider acceptance']},outdoor_activities:[],alternatives:[{rank:1,kind:'place',from_catalog:true,place_id:museum.id,food_id:null,name:museum.name,category:'museum',lat:null,lng:null,distance_km:null,reason:'Automated rain fixture: museum galleries offer indoor alternatives; confirm hours.',replaces:''}],ranking:'deterministic',notes:['AUTOMATED WEATHER FIXTURE']};
 await page.route('**/ai/trip/weather-alternatives',route=>route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(fixture)}));
 await go('/rain-plan?day=1');await text('Review this swap').click();await text('Accept weather change').waitFor();assert.deepEqual((await stored()).itinerary,original.itinerary);
 await text('Reject weather change').click();assert.deepEqual((await stored()).itinerary,original.itinerary);
 await text('Review this swap').click();await shot('weather-fixture-proposal');await text('Accept weather change').click();
 await page.waitForFunction(name=>JSON.parse(localStorage.getItem('aaroh.active-trip.v1')).itinerary.days[1].places.includes(name),museum.name);
 await page.reload();assert.ok((await stored()).itinerary.days[1].places.includes(museum.name));
 await text('Undo last applied change').click();assert.deepEqual((await stored()).itinerary,original.itinerary);
 await page.unroute('**/ai/trip/weather-alternatives');
 // Live read-only acceptance, independently fetched and saved.
 const live=await context.request.post('http://localhost:3000/api/ai/trip/weather-alternatives',{data:{destination:'Jaipur',day:{...original.itinerary.days[1],city:'Jaipur'}}});
 const liveWeather=await live.json();assert.equal(live.status(),200);assert.ok(liveWeather.weather.provider);assert.ok(liveWeather.weather.fetched_at);writeFileSync(resolve(out,'live-weather.json'),JSON.stringify(liveWeather,null,2));
 const outside=await context.request.post('http://localhost:3000/api/ai/trip/weather-alternatives',{data:{destination:'Jaipur',day:{...original.itinerary.days[1],date:'2027-06-15',city:'Jaipur'}}});
 const unavailable=await outside.json();assert.equal(unavailable.weather.source,'unavailable');assert.equal(unavailable.alternatives.length,0);writeFileSync(resolve(out,'weather-outside-horizon.json'),JSON.stringify(unavailable,null,2));
 await page.setViewportSize({width:390,height:844});await go('/trip-chat');await page.getByPlaceholder('e.g. make day 2 more relaxed').waitFor();assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth)<=390);await shot('editor-mobile');
 assert.deepEqual(errors,[]);writeFileSync(resolve(out,'results.json'),JSON.stringify({status:'PASS',livePlanner:true,editApplyUndoReload:true,lessWalking:true,weatherFixture:{label:'AUTOMATED WEATHER FIXTURE; not live provider acceptance',accept:true,reject:true,undoReload:true,catalogPlaceId:museum.id},liveWeather:{source:liveWeather.weather.source,provider:liveWeather.weather.provider},outsideHorizon:'unavailable',mobile:true,runtimeErrors:errors},null,2));console.log('PASS: live plan → proposal → apply → undo → reload; weather approval fixture; independent live provider and horizon checks.');
} finally {await browser.close();}
