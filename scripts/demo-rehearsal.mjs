/** Two timed browser rehearsals of the professor tour, using the dated AI fallback.
 * Screens remain open for the narration window; no live planning or account writes.
 * This verifies navigation/timing, not a human presenter's delivery or speaker audio.
 */
import {createRequire} from 'node:module';
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE_PATH||'playwright');
const out=resolve(process.env.REHEARSAL_EVIDENCE_DIR||'project-tracking/evidence/m19-rehearsals');mkdirSync(out,{recursive:true});
const base=process.env.DEMO_WEB_URL||'http://localhost:8082';
const results=[];
for(let run=1;run<=2;run++){
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});const page=await browser.newPage({viewport:{width:1440,height:1000}});page.setDefaultTimeout(20000);const errors=[];page.on('pageerror',e=>errors.push(e.message));const started=Date.now();const steps=[];
 const button=name=>page.getByRole('button',{name,exact:true}).filter({visible:true}).first();
 const visible=text=>page.getByText(text,{exact:true}).filter({visible:true}).first();
 async function stop(name,path,seconds,action){const t=Date.now();await page.goto(base+path,{waitUntil:'domcontentloaded'});await action();await page.screenshot({path:join(out,`run-${run}-${name}.png`)});const remaining=seconds*1000-(Date.now()-t);if(remaining>0)await page.waitForTimeout(remaining);steps.push({name,path,elapsedMs:Date.now()-t});console.log(`Run ${run}: ${name} complete`);}
 try{
  await stop('discover','/explore',35,async()=>{await button('Explore Taj Mahal').click();await visible('♡ Save on this device').waitFor();});
  await stop('recipe','/food/27c9995d-4e17-4861-a1a6-de09ddf90c46',35,async()=>{await button('Double quantities').click();await visible('Amounts multiplied by 2.').waitFor();await button('Step by step').click();await button('Next step').click();});
  await stop('dated-plan','/example-trip',55,async()=>{await visible('EXAMPLE, NOT A LIVE PLAN').waitFor();});
  await stop('journal','/feature/safarnama',35,async()=>{await page.getByRole('textbox',{name:'Journal location',exact:true}).fill('Jaipur rehearsal');await page.getByRole('textbox',{name:'Your travel memory',exact:true}).fill('A quiet evening by the palace.');await button('Save memory on this browser').click();await visible('Saved on this browser.').waitFor();await page.reload({waitUntil:'domcontentloaded'});await visible('A quiet evening by the palace.').waitFor();});
  await stop('wardrobe','/feature/wardrobe',35,async()=>{await button('Choose indigo').click();await button('phulkari').click();await button('XL').click();});
  await stop('monument','/monument-time',35,async()=>{await button('Show more of then').click();await button('Half & half').click();await button('Show more of now').click();});
  await stop('gallery','/cinema',35,async()=>{await button('Play motion').click();await button('Pause motion').click();await button('Next').click();await visible('Hawa Mahal').waitFor();});
  await stop('roadmap','/showcase',35,async()=>{await page.getByText('Safarnama',{exact:true}).filter({visible:true}).waitFor();});
  assert.equal(errors.length,0,errors.join('\n'));results.push({run,status:'PASS',elapsedMs:Date.now()-started,steps,runtimeErrors:errors});
 }catch(error){results.push({run,status:'FAIL',elapsedMs:Date.now()-started,error:error.message,steps,runtimeErrors:errors});await page.screenshot({path:join(out,`run-${run}-failure.png`)});}
 await browser.close();writeFileSync(join(out,'results.json'),JSON.stringify({executedAt:new Date().toISOString(),mode:'automated timed navigation with narration dwell; dated AI fallback; no human or audible delivery claim',results},null,2));
}
if(results.some(r=>r.status==='FAIL'))process.exitCode=1;
