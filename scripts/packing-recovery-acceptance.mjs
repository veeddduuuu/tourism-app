/** Authenticated packing error/retry UI. Only the named faults are simulated. */
import {createRequire} from 'node:module';import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE_PATH||'/tmp/aaroh-browser-tools/node_modules/playwright');
const accounts=JSON.parse(readFileSync(process.env.M20_ACCOUNTS_FILE||'/tmp/aaroh-m20-accounts.json'));
const reference=JSON.parse(readFileSync(process.env.M20_TRIP_REFERENCE||'project-tracking/evidence/m20/account-accepted/trip-reference.json'));
const base=process.env.DEMO_WEB_URL||'http://localhost:8084',out='project-tracking/evidence/m20/packing-recovery';mkdirSync(out,{recursive:true});
const c=await chromium.launchPersistentContext(accounts[0].profile,{headless:true,viewport:{width:390,height:844},reducedMotion:'reduce',args:['--no-sandbox']});const p=await c.newPage();p.setDefaultTimeout(30000);const errors=[];p.on('pageerror',e=>errors.push(e.message));const results=[];
const btn=name=>p.getByRole('button',{name,exact:true}).filter({visible:true}).first();const pattern='**/api/trips/'+reference.id+'/packing-list';
try{
 await p.route(pattern,r=>r.abort('internetdisconnected'));await p.goto(base+'/packing-list/'+reference.id);await p.getByRole('alert').waitFor();await btn('Reload checklist').waitFor();await p.unroute(pattern);await btn('Reload checklist').focus();await p.keyboard.press('Enter');await p.getByRole('checkbox').first().waitFor();results.push({name:'Authenticated packing network error and keyboard reload',status:'PASS',fixture:'aborted packing requests only',recoveredFromRealBackend:true});
 const original=await p.getByRole('checkbox').first().getAttribute('aria-checked');
 await p.route(pattern,r=>r.request().method()==='PATCH'?r.fulfill({status:409,contentType:'application/json',body:JSON.stringify({error:'Checklist changed. Reload and try again.',code:'conflict'})}):r.continue());
 await p.getByRole('checkbox').first().click();await p.getByText('Checklist changed. Reload and try again.',{exact:true}).waitFor();assert.equal(await p.getByRole('checkbox').first().getAttribute('aria-checked'),original);
 await p.unroute(pattern);await btn('Reload checklist').click();await p.getByRole('checkbox').first().waitFor();await p.waitForFunction(()=>!document.querySelector('[role=progressbar]'));
 await p.getByRole('checkbox').first().click();await p.waitForFunction(value=>document.querySelector('[role=checkbox]')?.getAttribute('aria-checked')!==value,original);await p.reload();await p.getByRole('checkbox').first().waitFor();assert.notEqual(await p.getByRole('checkbox').first().getAttribute('aria-checked'),original);
 results.push({name:'Packing conflict preserves saved state and recovers after reload',status:'PASS',fixture:'one simulated 409 PATCH; successful retry/reload use real backend'});
 await p.addStyleTag({content:'[dir="auto"] {font-size:200% !important;line-height:1.5 !important;}'});assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth)<=390);await p.screenshot({path:out+'/packing-mobile-large-text.png'});assert.equal(errors.length,0);
}catch(e){results.push({name:'Packing recovery',status:'FAIL',error:e.message});process.exitCode=1;}finally{writeFileSync(out+'/results.json',JSON.stringify({at:new Date().toISOString(),results,runtimeErrors:errors},null,2));console.log(JSON.stringify(results));await c.close();}
