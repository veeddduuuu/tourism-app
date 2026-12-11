/** Stage 4 browser acceptance. Isolated profile; no account or production writes.
 * The dated plan is a declared fixture for selecting journal context only.
 */
import { createRequire } from 'node:module';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');
const base=process.env.DEMO_WEB_URL || 'http://localhost:8082';
const out=resolve(process.env.BROWSER_EVIDENCE_DIR || 'project-tracking/evidence/stage4');mkdirSync(out,{recursive:true});
const profile=mkdtempSync(join(tmpdir(),'aaroh-stage4-'));
const launch=()=>chromium.launchPersistentContext(profile,{headless:true,viewport:{width:1200,height:950},args:['--no-sandbox']});
let context=await launch(),page=await context.newPage();const results=[],errors=[];const observe=()=>{page.setDefaultTimeout(20000);page.on('pageerror',e=>errors.push(e.message));};observe();
const btn=name=>page.getByRole('button',{name,exact:true}).filter({visible:true}).first();
const text=value=>page.getByText(value,{exact:true}).filter({visible:true}).first();
const go=path=>page.goto(base+path,{waitUntil:'domcontentloaded',timeout:45000});
const check=async(name,run)=>{try{await run();results.push({name,status:'PASS'});console.log('PASS',name);}catch(e){results.push({name,status:'FAIL',error:e.message});console.error('FAIL',name,e.message);await page.screenshot({path:join(out,`failure-${results.length}.png`)}).catch(()=>{});}};
const fixture=JSON.parse(readFileSync(new URL('./fixtures/jaipur-trip-2026-11-05.json',import.meta.url),'utf8'));
const note='A test memory: tea near Hawa Mahal & a quiet evening. <script>not code</script>';
let photoPayload;
await check('Consented photo and local narrative save, edit and survive browser restart',async()=>{
 await go('/feature/safarnama');await page.evaluate(p=>localStorage.setItem('aaroh.active-trip.v1',JSON.stringify(p)),fixture);await page.reload();
 await page.getByRole('textbox',{name:'Journal location',exact:true}).fill('Jaipur');await page.getByRole('textbox',{name:'Memory date',exact:true}).fill('2026-11-09');await page.getByRole('textbox',{name:'Your travel memory',exact:true}).fill(note);
 const input=page.getByLabel('Import a travel photo',{exact:true});assert.equal(await input.isDisabled(),true);await btn('Allow local photo import').click();
 photoPayload=await page.evaluate(()=>{const canvas=document.createElement('canvas');canvas.width=64;canvas.height=64;const ctx=canvas.getContext('2d');ctx.fillStyle='#c47e3a';ctx.fillRect(0,0,64,64);return canvas.toDataURL('image/png').split(',')[1];});
 await input.setInputFiles({name:'declared-test-image.png',mimeType:'image/png',buffer:Buffer.from(photoPayload,'base64')});await page.getByRole('textbox',{name:'Photo 1 caption',exact:true}).fill('Declared acceptance test photo');
 await btn('Use selected trip: Jaipur').click();await btn('Generate a local narrative').click();await text('GENERATED LOCALLY · TEMPLATE, NOT AI · ORIGINAL NOTE PRESERVED').waitFor();await btn('Save memory on this browser').click();await text('Saved on this browser.').waitFor();
 await btn('Edit Jaipur').click();assert.equal(await page.getByRole('textbox',{name:'Your travel memory',exact:true}).inputValue(),note);await page.getByRole('textbox',{name:'Photo 1 caption',exact:true}).fill('Edited acceptance photo');await btn('Save changes').click();
 await context.close();context=await launch();page=await context.newPage();observe();await go('/feature/safarnama');await text('Edited acceptance photo').waitFor();
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('aaroh.journal.v1')));assert.equal(saved[0].note,note);assert.ok(saved[0].photos[0].dataUrl.startsWith('data:image/jpeg;base64,'));assert.ok(saved[0].narrative.includes(note));assert.equal(saved[0].trip.id,fixture.trip_id);
});
await check('Selected journal export opens printable layout and produces a PDF with escaped text and photo',async()=>{
 await btn('Select all memories for export').click();const popupPromise=context.waitForEvent('page');await btn('Print / PDF selected memories (1)').click();const popup=await popupPromise;await popup.waitForLoadState();await popup.getByText('Jaipur',{exact:true}).waitFor();
 assert.equal(await popup.locator('script').count(),0);assert.equal(await popup.locator('img').count(),1);await popup.waitForFunction(()=>Array.from(document.images).every(i=>i.complete&&i.naturalWidth>0));
 await popup.evaluate(()=>{window.print=()=>{document.body.dataset.printRequested='yes';};});await popup.getByRole('button',{name:'Print / Save as PDF',exact:true}).click();assert.equal(await popup.locator('body').getAttribute('data-print-requested'),'yes');
 await popup.emulateMedia({media:'print'});const pdf=await popup.pdf({path:join(out,'journal-export.pdf'),format:'A4',printBackground:true});assert.equal(pdf.subarray(0,4).toString(),'%PDF');await popup.screenshot({path:join(out,'journal-print.png'),fullPage:true});await popup.close();
});
await check('Suvidha survives reload, enlarges journal text, removes button scaling and defaults planner pace',async()=>{
 await go('/feature/suvidha');await btn('Larger text').click();await btn('Reduced motion').click();await btn('Relaxed pace').click();await page.reload();await btn('✓ Larger text').waitFor();await btn('✓ Reduced motion').waitFor();await btn('✓ Relaxed pace').waitFor();await page.screenshot({path:join(out,'suvidha-persisted.png')});
 await go('/feature/safarnama');assert.equal(await page.getByRole('textbox',{name:'Your travel memory',exact:true}).evaluate(e=>getComputedStyle(e).fontSize),'20px');
 const target=btn('Select all memories for export');await target.scrollIntoViewIfNeeded();const box=await target.boundingBox();await page.mouse.move(box.x+10,box.y+10);await page.mouse.down();await page.waitForTimeout(200);const transform=await target.evaluate(e=>getComputedStyle(e).transform);await page.mouse.up();assert.ok(transform==='none'||transform==='matrix(1, 0, 0, 1, 0, 0)',transform);
 await go('/trip-preferences');await text('Suvidha relaxed pace is your default. You can change it below.').waitFor();const pace=page.getByRole('button',{name:'Relaxed',exact:true}).filter({visible:true});assert.ok(await pace.count());
 // The persistent preference reaches the actual request envelope when the user submits.
 await page.route('**/ai/trip/plan',route=>route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:'Declared acceptance transport interception; no provider call'})}));
 // The untouched form defaults are valid; no provider request is allowed through.
 const request=page.waitForRequest(r=>r.method()==='POST'&&new URL(r.url()).pathname.endsWith('/ai/trip/plan'));await btn('Plan My Trip').click();assert.equal((await request).postDataJSON()?.preferences?.pace,'relaxed');await page.unroute('**/ai/trip/plan');
});
await check('Manual Passport uses real catalog place, persists across reload and groups regional progress',async()=>{
 await go('/destination/7fbb4af3-2850-41cc-92b4-92ed6240f971');await btn('Mark Taj Mahal visited manually').click();await text('Manual visit saved on this browser.').waitFor();await btn('Open my manual Passport').click();await text('Uttar Pradesh').waitFor();await text('1 place').waitFor();await page.reload();await text('Uttar Pradesh').waitFor();await text('1 place').waitFor();await page.screenshot({path:join(out,'passport-reloaded.png')});
 const visits=await page.evaluate(()=>JSON.parse(localStorage.getItem('aaroh.manual-passport.v1')));assert.equal(visits.length,1);assert.equal(visits[0].method,'manual');
 await btn('Remove manual visit to Taj Mahal').click();await btn('Keep manual visit').click();await text('Uttar Pradesh').waitFor();await text('1 place').waitFor();
});
await check('Mobile journal and preferences fit viewport',async()=>{
 await page.setViewportSize({width:390,height:844});for(const route of ['/feature/safarnama','/feature/suvidha','/passport']){await go(route);await page.waitForTimeout(500);const width=await page.evaluate(()=>({viewport:innerWidth,document:document.documentElement.scrollWidth}));assert.ok(width.document<=width.viewport+1,JSON.stringify({route,...width}));}await page.screenshot({path:join(out,'passport-mobile.png')});
});
await check('Festival recurring month stays browse-only',async()=>{
 await go('/festivals');await btn('October').click();await page.getByRole('button',{name:/^Diwali,/}).filter({visible:true}).first().click();await text('Browse festival calendar').waitFor();assert.equal(await page.getByRole('button',{name:/Plan a trip for/}).count(),0);await page.getByText(/Approximate recurring month only/).filter({visible:true}).waitFor();
});
await check('Quota failure preserves saved memory and keeps editable photo draft',async()=>{
 await go('/feature/safarnama');await btn('Edit Jaipur').click();await page.getByRole('textbox',{name:'Your travel memory',exact:true}).fill('Draft kept after quota failure');
 await page.evaluate(()=>{const original=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='aaroh.journal.v1')throw new DOMException('Quota exceeded','QuotaExceededError');return original.call(this,k,v);};});
 await btn('Save changes').click();await page.getByText(/Storage full or unavailable/).filter({visible:true}).waitFor();assert.equal(await page.getByRole('textbox',{name:'Your travel memory',exact:true}).inputValue(),'Draft kept after quota failure');assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('aaroh.journal.v1'))[0].note),note);await page.reload();
});
await check('Corrupt manual Passport and preferences remain untouched with mutations disabled',async()=>{
 await go('/passport');await page.evaluate(()=>localStorage.setItem('aaroh.manual-passport.v1','{invalid'));await page.reload();await page.getByRole('alert').filter({visible:true}).waitFor();assert.equal(await page.evaluate(()=>localStorage.getItem('aaroh.manual-passport.v1')),'{invalid');
 await go('/feature/suvidha');await page.evaluate(()=>localStorage.setItem('aaroh.suvidha.v1','{invalid'));await page.reload();await page.getByText(/Preferences could not be read/).filter({visible:true}).waitFor();assert.equal(await btn('Larger text').isDisabled(),true);assert.equal(await page.evaluate(()=>localStorage.getItem('aaroh.suvidha.v1')),'{invalid');
});
writeFileSync(join(out,'results.json'),JSON.stringify({executedAt:new Date().toISOString(),base,fixtures:'Dated example trip and generated solid-color image; actual catalog place; planner request intercepted only to inspect pace, no generation claimed',results,runtimeErrors:errors},null,2));await context.close();console.log(JSON.stringify({passed:results.filter(r=>r.status==='PASS').length,total:results.length,runtimeErrors:errors}));if(results.some(r=>r.status==='FAIL')||errors.length)process.exitCode=1;
