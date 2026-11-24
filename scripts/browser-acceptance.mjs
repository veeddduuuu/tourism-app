/** Real Chromium acceptance; no API response mocks or authentication bypasses.
 * PLAYWRIGHT_MODULE_PATH may point to an isolated Playwright installation.
 * BROWSER_AI=1 includes real provider generation and OS speech playback checks.
 */
import { createRequire } from 'node:module';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');
const base = process.env.DEMO_WEB_URL || 'http://localhost:8082';
const out = resolve(process.env.BROWSER_EVIDENCE_DIR || 'project-tracking/evidence/browser');
mkdirSync(out,{recursive:true});
const profile = mkdtempSync(join(tmpdir(),'aaroh-acceptance-'));
const launch = () => chromium.launchPersistentContext(profile,{headless:true,viewport:{width:1440,height:1000},args:['--no-sandbox','--enable-speech-dispatcher']});
let context = await launch(); let page = await context.newPage();
const results=[],runtimeErrors=[];
const observe=()=>{page.setDefaultTimeout(15000);page.on('pageerror',error=>runtimeErrors.push(error.message));};observe();
const visible=(text)=>page.getByText(text,{exact:true}).filter({visible:true}).first();
const button=(name)=>page.getByRole('button',{name,exact:true}).filter({visible:true}).first();
const goto=async(path)=>{await page.goto(base+path,{waitUntil:'domcontentloaded',timeout:45000});};
const shot=async(name)=>page.screenshot({path:join(out,name+'.png')});
async function check(name,run){if(process.env.BROWSER_MATCH&&!new RegExp(process.env.BROWSER_MATCH).test(name))return;const started=Date.now();try{const evidence=await run();results.push({name,status:'PASS',elapsedMs:Date.now()-started,evidence});console.log('PASS',name);}catch(error){results.push({name,status:'FAIL',elapsedMs:Date.now()-started,error:error.message});console.error('FAIL',name,error.message);await shot('failure-'+results.length).catch(()=>{});}}
const taj='7fbb4af3-2850-41cc-92b4-92ed6240f971';
if(!['ai','failures'].includes(process.env.BROWSER_ONLY)){
await check('Welcome fits the viewport and browsing handoff is clean',async()=>{
 await goto('/welcome');await page.getByRole('link',{name:'Explore first, without signing in'}).waitFor();await page.waitForTimeout(1200);await shot('welcome-desktop');const width=await page.evaluate(()=>document.documentElement.scrollWidth);assert.ok(width<=1440);await page.getByRole('link',{name:'Explore first, without signing in'}).click();await page.getByText('Explore Now →',{exact:true}).filter({visible:true}).first().waitFor();await page.waitForTimeout(500);return {handoff:true};
});
await check('Desktop editorial cards have full image layouts',async()=>{
 await goto('/explore');await button('Explore Taj Mahal').waitFor();const box=await button('Explore Taj Mahal').boundingBox();assert.ok(box.width>400&&box.height>=280,JSON.stringify(box));await shot('explore-desktop');
 await button('Explore Taj Mahal').click();await visible('♡ Save on this device').waitFor();assert.ok(page.url().includes(taj));return {card:box,placeRoute:page.url()};
});
await check('Device wishlist survives reload and browser restart',async()=>{
 await goto('/destination/'+taj);await visible('♡ Save on this device').click();await visible('♥ Remove from device wishlist').waitFor();await page.reload({waitUntil:'domcontentloaded'});await visible('♥ Remove from device wishlist').waitFor();
 await context.close();context=await launch();page=await context.newPage();observe();await goto('/wishlist');await visible('Taj Mahal').waitFor();await shot('wishlist-persisted');return {reload:true,browserRestart:true};
});
await check('Search opens actual catalog places and handles empty results',async()=>{
 await goto('/search');await page.getByRole('textbox',{name:'Search all content'}).fill('Taj Mahal');await button('Search catalog').click();await button('Open Taj Mahal').click();await visible('♥ Remove from device wishlist').waitFor();
 await goto('/search?q=zzzxxyy-no-match');await page.getByText(/No matches for/).filter({visible:true}).waitFor();return {resultDetail:true,emptyState:true};
});
await check('Reviewed recipe scaling and guided steps',async()=>{
 await goto('/food/27c9995d-4e17-4861-a1a6-de09ddf90c46');await visible('Ingredients').waitFor();await page.getByRole('button',{name:'Double quantities'}).click();await visible('Amounts multiplied by 2.').waitFor();await page.getByRole('button',{name:'Step by step'}).click();await page.getByRole('button',{name:'Next step'}).click();await page.getByText('Step 2 of 4',{exact:true}).waitFor();await page.getByRole('link',{name:/Recipe inspiration/}).waitFor();await shot('recipe-guided');return {scale:2,step:2};
});
await check('Safarnama saves, reloads, edits, searches and deletes dated memories',async()=>{
 await goto('/feature/safarnama');await page.getByRole('textbox',{name:'Journal location',exact:true}).fill('Jaipur acceptance memory');await page.getByRole('textbox',{name:'Memory date',exact:true}).fill('2026-11-09');await page.getByRole('textbox',{name:'Your travel memory',exact:true}).fill('Evening light at Hawa Mahal.');await button('Save memory on this browser').click();await visible('Saved on this browser.').waitFor();
 await context.close();context=await launch();page=await context.newPage();observe();await goto('/feature/safarnama');await visible('Evening light at Hawa Mahal.').waitFor();await button('Edit Jaipur acceptance memory').click();await page.getByRole('textbox',{name:'Your travel memory',exact:true}).fill('A revised memory of Jaipur.');await button('Save changes').click();await visible('A revised memory of Jaipur.').waitFor();
 await page.getByRole('textbox',{name:'Search saved memories',exact:true}).fill('no-such-memory');await visible('No memories match this search.').waitFor();await page.getByRole('textbox',{name:'Search saved memories',exact:true}).fill('Jaipur');await shot('safarnama-desktop');
 await page.setViewportSize({width:390,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth)<=390);await shot('safarnama-mobile');await page.setViewportSize({width:1440,height:1000});await button('Delete Jaipur acceptance memory').click();await button('Keep memory').click();await visible('A revised memory of Jaipur.').waitFor();await button('Delete Jaipur acceptance memory').click();await button('Confirm delete memory').click();await page.reload({waitUntil:'domcontentloaded'});await visible('Your journal is waiting for its first memory.').waitFor();return {browserRestart:true,edited:true,searched:true,deleteConfirmed:true,mobile:true};
});
await check('Safarnama preserves corrupt saved data and offers recovery without overwrite',async()=>{
 await goto('/feature/safarnama');await page.evaluate(()=>localStorage.setItem('aaroh.journal.v1','{invalid'));await page.reload({waitUntil:'domcontentloaded'});await page.getByRole('alert').filter({visible:true}).waitFor();await page.getByRole('textbox',{name:'Journal location',exact:true}).fill('Draft remains shareable');await page.getByRole('textbox',{name:'Your travel memory',exact:true}).fill('Do not overwrite my saved data.');assert.equal(await button('Save memory on this browser').isDisabled(),true);assert.equal(await page.evaluate(()=>localStorage.getItem('aaroh.journal.v1')),'{invalid');await shot('safarnama-storage-error');
 // Only remove the corruption fixture written by this isolated test profile.
 await page.evaluate(()=>localStorage.removeItem('aaroh.journal.v1'));await button('Retry reading saved notes').click();assert.equal(await button('Save memory on this browser').isEnabled(),true);return {fixture:'simulated corrupt browser storage',preserved:true,retry:true};
});
await check('Wardrobe colour, pattern and size controls change preview',async()=>{
 await goto('/feature/wardrobe');await button('Choose indigo').click();await button('Choose indigo').getByText('✓',{exact:true}).waitFor();await button('phulkari').click();await button('✓ phulkari').waitFor();await button('XL').click();await page.getByText(/Concept size: XL/).filter({visible:true}).waitFor();await shot('wardrobe-interactive');return {colour:'indigo',pattern:'phulkari',size:'XL'};
});
await check('Historic/current Taj comparison controls and live history',async()=>{
 await goto('/monument-time');await button('Show more of then').click();await button('Half & half').click();await button('Show more of now').click();await visible('Stories behind the marble').waitFor();await page.getByText(/Taj Mahal.*commission|commission.*Taj Mahal/i).filter({visible:true}).first().waitFor();await shot('monument-comparison');return {controls:[75,50,25],liveHistory:true};
});
await check('Photo motion gallery play, pause and next frame',async()=>{
 await goto('/cinema');await button('Play motion').click();await button('Pause motion').click();await button('Next').click();await visible('Hawa Mahal').waitFor();await shot('cinema-gallery');return {motionControls:true,next:'Hawa Mahal'};
});
await check('Planner entry and clearly dated example',async()=>{
 await goto('/ai-plan');await button('View previously generated Jaipur example').click();await visible('EXAMPLE, NOT A LIVE PLAN').waitFor();await page.getByText(/5 November 2026/).filter({visible:true}).first().waitFor();await shot('example-trip');return {datedExample:true};
});
await check('Offline regional snapshot reads with network disconnected',async()=>{
 await goto('/offline');await button('Download Rajasthan').click();await page.getByText(/OFFLINE SNAPSHOT ·/).filter({visible:true}).waitFor({timeout:35000});await context.setOffline(true);await page.getByRole('textbox',{name:'Search offline snapshot'}).fill('Hawa');await visible('Hawa Mahal').waitFor();await shot('snapshot-offline');await context.setOffline(false);return {region:'Rajasthan',network:'offline',search:'Hawa Mahal'};
});
await check('State discovery opens its real place catalog',async()=>{
 await goto('/states');await page.getByRole('textbox',{name:'Filter states'}).fill('Rajasthan');await button('Discover Rajasthan').click();await page.getByText('VIEW PLACE →',{exact:true}).filter({visible:true}).first().click();await page.waitForURL(/\/destination\//);await page.getByText(/Save on this device/).filter({visible:true}).waitFor();return {place:page.url()};
});
await check('Festival month filter opens a cultural guide',async()=>{
 await goto('/festivals');await button('October').click();await page.getByRole('button',{name:/^Diwali,/}).click();await page.waitForURL(/\/festival\//);await visible('Diwali').waitFor();await shot('festival-detail');return {festival:'Diwali',month:'October'};
});
await check('Modern history filter opens a real event',async()=>{
 await goto('/history');const response=page.waitForResponse(r=>r.url().includes('/history?period=modern')&&r.status()===200);await button('Modern period').click();const data=await (await response).json();assert.ok(data.data.length>0);const event=data.data[0];await page.getByRole('button').filter({hasText:event.eventTitle}).first().click();await page.waitForURL(new RegExp('/history/'+event.id));return {event:event.eventTitle,id:event.id};
});
await check('Weather city search returns an actual forecast',async()=>{
 await goto('/weather');await page.getByRole('textbox',{name:'Find a forecast city'}).fill('Jaipur');await button('Jaipur').click();await page.getByText(/Open-Meteo · (Fetched|Cached) forecast/).filter({visible:true}).waitFor({timeout:25000});await page.getByText(/Rain chance:/).filter({visible:true}).first().waitFor();await shot('weather-jaipur');return {city:'Jaipur',provider:'Open-Meteo'};
});
await check('Mobile Home, Explore and Planner fit the viewport',async()=>{
 await page.setViewportSize({width:390,height:844});const evidence=[];
 for(const [path,name,text] of [['/(tabs)','home-mobile','Explore Incredible India'],['/explore','explore-mobile','Start somewhere unforgettable.'],['/ai-plan','planner-mobile','A little wonder.\nA journey of your own.']]){
  await goto(path);await visible(text).waitFor();if(name==='home-mobile')await page.getByText('Explore Now →',{exact:true}).filter({visible:true}).first().waitFor();await page.waitForTimeout(1100);await shot(name);const width=await page.evaluate(()=>({viewport:innerWidth,document:document.documentElement.scrollWidth}));assert.ok(width.document<=width.viewport+1,JSON.stringify(width));evidence.push({path,...width});
 }await page.setViewportSize({width:1440,height:1000});return evidence;
});
await check('Professor demo tour links to the dated itinerary',async()=>{
 await goto('/explore');await button('Seven-minute demo').click();await visible('Seven minutes. Many Indias.').waitFor();await button('Open the dated Jaipur example').click();await visible('EXAMPLE, NOT A LIVE PLAN').waitFor();return {tour:true,datedExample:true};
});
await check('Sign-in form renders without bypassing authentication',async()=>{
 await goto('/login');await page.getByRole('textbox').first().waitFor();await shot('signin');return {url:page.url(),note:'No credentials supplied; successful sign-in remains unverified'};
});
}
if(process.env.BROWSER_FAILURES==='1'){
 await check('Planner rejects fractional travelers, nonpositive budget and reversed dates without requests',async()=>{
  let requests=0;const listener=r=>{if(r.url().includes('/ai/trip/plan')&&r.method()==='POST')requests++;};page.on('request',listener);await goto('/trip-preferences');
  await page.getByPlaceholder('2',{exact:true}).fill('1.5');await visible('Travelers must be a whole number of at least 1.').waitFor();assert.equal(await button('Plan My Trip').isDisabled(),true);await page.getByPlaceholder('2',{exact:true}).fill('2');
  await page.getByPlaceholder('40000').fill('0');await visible('Enter a budget greater than zero.').waitFor();assert.equal(await button('Plan My Trip').isDisabled(),true);await page.getByPlaceholder('40000').fill('20000');
  await page.getByPlaceholder('2026-09-10').fill('2026-12-20');await page.getByPlaceholder('2026-09-14').fill('2026-12-18');assert.equal(await button('Plan My Trip').isDisabled(),true);assert.equal(requests,0);page.off('request',listener);return {fractionalTravelersRejected:true,zeroBudgetRejected:true,reversedDatesRejected:true,providerRequests:requests};
 });
 await check('Planner cancellation keeps preferences with a held-response fixture',async()=>{
  let held;await page.route('**/api/ai/trip/plan',route=>{held=route;});
  await goto('/trip-preferences');await page.getByPlaceholder('City or region').fill('Jaipur');await page.getByPlaceholder('Departure city').fill('Delhi');await page.getByPlaceholder('2026-09-10').fill('2026-11-14');await page.getByPlaceholder('2026-09-14').fill('2026-11-16');await page.getByPlaceholder('40000').fill('20000');await page.getByPlaceholder('2',{exact:true}).fill('2');await page.getByText('Plan My Trip ✨',{exact:true}).click();await button('Stop waiting and edit preferences').click();await page.waitForURL(/trip-preferences/);assert.equal(await page.getByPlaceholder('City or region').inputValue(),'Jaipur');assert.equal(await page.getByPlaceholder('40000').inputValue(),'20000');await held?.abort().catch(()=>{});await page.unroute('**/api/ai/trip/plan');return {fixture:'held planner response; no provider call',preferencesKept:true};
 });
 await check('Planner failure retries explicitly and opens the dated fallback with a 503 fixture',async()=>{
  let requests=0;await page.route('**/api/ai/trip/plan',route=>{requests++;return route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:'Planner unavailable in failure fixture',code:'provider_unavailable'})});});
  await goto('/trip-preferences');await page.getByText('Plan My Trip ✨',{exact:true}).click();await visible('Planner unavailable in failure fixture').waitFor();await visible('Try Again').click();await visible('Planner unavailable in failure fixture').waitFor();assert.equal(requests,2);await visible('View previously generated Jaipur example →').click();await visible('EXAMPLE, NOT A LIVE PLAN').waitFor();await shot('planner-failure-fallback');await page.unroute('**/api/ai/trip/plan');return {fixture:'503 provider failure; no provider call',requests,datedFallback:true};
 });
}
if(process.env.BROWSER_AI==='1'){
 await check('Live catalog story and honest device speech capability',async()=>{
  await goto('/story?state=Rajasthan');await button('Read aloud').waitFor({timeout:90000});
  await button('Read aloud').click();
  await Promise.race([button('Stop audio').waitFor({timeout:12000}),visible('Audio is unavailable on this device. The story text remains available above.').waitFor({timeout:12000})]);
  const voices=await page.evaluate(()=>speechSynthesis.getVoices().filter(v=>v.lang.startsWith('en')).slice(0,3).map(v=>({name:v.name,language:v.lang})));
  if(await button('Stop audio').isVisible()){
   assert.ok(voices.length>0,'Speech started without an enumerated English voice');const speaking=await page.evaluate(()=>speechSynthesis.speaking);assert.equal(speaking,true);await shot('story-speaking');await button('Stop audio').click();await button('Read aloud').waitFor();const stopped=await page.evaluate(()=>!speechSynthesis.speaking);await page.evaluate(()=>{speechSynthesis.getVoices=()=>[];});await button('Read aloud').click();await visible('Audio is unavailable on this device. The story text remains available above.').waitFor({timeout:12000});await shot('story-unavailable-voice-fixture');return {voices,speaking,stopped,unavailableVoiceFixture:true,note:'Real device synthesis state verified after async voices loaded; absent voices simulated separately; physical audio quality requires a person'};
  }
  await shot('story-voice-unavailable');return {voices,speech:'unavailable',fallback:'Story text remains readable',note:'Audible narration not verified'};
 });
 await check('Live planner exposes elapsed time and renders a real response',async()=>{
  await goto('/trip-preferences');await page.getByPlaceholder('City or region').fill('Jaipur');await page.getByPlaceholder('Departure city').fill('Delhi');await page.getByPlaceholder('2026-09-10').fill('2026-11-14');await page.getByPlaceholder('2026-09-14').fill('2026-11-16');await page.getByPlaceholder('40000').fill('20000');await page.getByPlaceholder('2',{exact:true}).fill('2');
  const responsePromise=page.waitForResponse(r=>r.url().includes('/ai/trip/plan')&&r.request().method()==='POST',{timeout:200000});const started=Date.now();await page.getByText('Plan My Trip ✨',{exact:true}).click();await page.getByText(/Elapsed 0:/).filter({visible:true}).waitFor();await shot('planner-progress');const response=await responsePromise;const data=await response.json();assert.equal(response.status(),200);await visible('YOUR AI ITINERARY').waitFor({timeout:15000});writeFileSync(join(out,'live-planner.json'),JSON.stringify(data,null,2));await shot('planner-result');let duplicateRequests=0;page.on('request',r=>{if(r.url().includes('/ai/trip/plan')&&r.method()==='POST')duplicateRequests++;});await page.getByText(/^Start Exploring /).filter({visible:true}).click();await page.getByRole('tab',{name:'AI Plan',exact:true}).click();await page.getByRole('button',{name:'Continue your Jaipur plan',exact:true}).click();await visible('YOUR AI ITINERARY').waitFor();assert.equal(duplicateRequests,0);return {elapsedMs:Date.now()-started,status:response.status(),grounding:data.meta?.grounding,total:data.budget?.total,resumeWithoutRegeneration:true};
 });
}
await context.close();
writeFileSync(join(out,'results.json'),JSON.stringify({executedAt:new Date().toISOString(),base,results,runtimeErrors},null,2));
console.log(JSON.stringify({passed:results.filter(r=>r.status==='PASS').length,failed:results.filter(r=>r.status==='FAIL').length,runtimeErrors},null,2));
if(!results.length){console.error('No checks selected. Set BROWSER_FAILURES=1 for failure checks or BROWSER_AI=1 for provider checks.');process.exitCode=1;}
if(results.some(r=>r.status==='FAIL')||runtimeErrors.length)process.exitCode=1;
