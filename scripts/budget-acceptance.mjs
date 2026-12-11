/** Real isolated Chromium/localStorage acceptance. No provider data is fabricated. */
import { createRequire } from 'node:module';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE_PATH || '/tmp/aaroh-browser-tools/node_modules/playwright');
const base = process.env.DEMO_WEB_URL || 'http://localhost:8082', out = process.env.BUDGET_EVIDENCE_DIR || 'project-tracking/evidence/m21/budget';
mkdirSync(out, { recursive: true });
const profile = mkdtempSync(join(tmpdir(), 'aaroh-budget-'));
const launch = () => chromium.launchPersistentContext(profile, { headless: true, acceptDownloads: true, viewport: { width: 1440, height: 1000 }, args: ['--no-sandbox'] });
let c = await launch(), p = await c.newPage(); const errors = [], results = [];
const observe = () => { p.setDefaultTimeout(20000); p.on('pageerror', e => errors.push(e.message)); }; observe();
const btn = n => p.getByRole('button', { name: n, exact: true });
const text = n => p.getByText(n, { exact: true });
const field = (n,v) => p.getByRole('textbox', { name: n, exact: true }).fill(v);
const go = () => p.goto(base + '/budget');
const check = async (name, run) => { try { await run(); results.push({ name, status: 'PASS' }); console.log('PASS', name); } catch (e) { results.push({ name, status: 'FAIL', error: e.message }); throw e; } };
try {
await check('Discoverable browser-local ledger and exact totals', async () => {
 const trip = JSON.parse(readFileSync(new URL('./fixtures/jaipur-trip-2026-11-05.json', import.meta.url), 'utf8'));
 await p.addInitScript(value => localStorage.setItem('aaroh.active-trip.v1', JSON.stringify(value)), trip);
 await p.goto(base+'/itinerary');await btn('Trip tools').click();await btn('Track actual spending').click();await field('Trip name','Jaipur expenses');await field('Planned budget INR','100');await field('Travellers','3');await btn('Create trip ledger').click();await text('No expenses yet. Your planned budget has not been counted as spending.').waitFor();
 await field('Expense description','Lunch');await field('Expense amount INR','10.01');await field('Expense date YYYY-MM-DD','2026-11-09');await btn('Add expense').click();await text('Spent ₹10.01').waitFor();await text('Remaining ₹89.99').waitFor();await p.getByText(/Equal split: ₹3.33 per traveller, with 2 paise/).waitFor();
});
await check('Restart persistence, editable expense, CSV reconciliation', async () => {
 await c.close();c=await launch();p=await c.newPage();observe();await go();await btn('Jaipur expenses').click();await btn('Edit Lunch').click();await field('Expense amount INR','110.50');await btn('Save expense changes').click();await text('Over budget ₹10.50').waitFor();
 const downloaded=p.waitForEvent('download');await btn('Export expenses CSV').click();const d=await downloaded;await d.saveAs(join(out,'expenses.csv'));const csv=readFileSync(join(out,'expenses.csv'),'utf8');assert.ok(csv.includes('"110.50"'));assert.ok(csv.includes('"Lunch"'));assert.ok(csv.includes('"Food"'));
});
await check('Invalid dates/precision, separate ledgers and confirmed deletion',async()=>{
 await field('Expense description','Invalid draft');await field('Expense amount INR','1.001');await btn('Add expense').click();await p.getByRole('alert').waitFor();await field('Expense amount INR','1');await field('Expense date YYYY-MM-DD','2026-02-30');await btn('Add expense').click();await p.getByRole('alert').waitFor();assert.equal(await btn('Edit Invalid draft').count(),0);
 await btn('New trip ledger').click();await field('Trip name','Kerala expenses');await field('Planned budget INR','500');await btn('Create trip ledger').click();await text('Spent ₹0.00').waitFor();await btn('Jaipur expenses').click();await text('Spent ₹110.50').waitFor();await btn('Delete Lunch').click();await btn('Keep expense').click();await btn('Edit Lunch').waitFor();await btn('Delete Lunch').click();await btn('Confirm delete expense').click();await text('Spent ₹0.00').waitFor();
});
await check('Stale tab, quota and corrupt storage preserve prior entries and drafts',async()=>{
 await p.evaluate(()=>{const k='aaroh.expenses.v1';const b=JSON.parse(localStorage.getItem(k));b.revision++;localStorage.setItem(k,JSON.stringify(b));});await field('Expense description','Preserved draft');await field('Expense amount INR','2.99');await field('Expense date YYYY-MM-DD','2026-11-09');await btn('Add expense').click();await p.getByText(/Expenses changed in another tab/).waitFor();await btn('Reload saved expenses').click();assert.equal(await p.getByRole('textbox',{name:'Expense description',exact:true}).inputValue(),'Preserved draft');
 await p.evaluate(()=>{window.__expenseSet=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='aaroh.expenses.v1')throw new DOMException('quota','QuotaExceededError');return window.__expenseSet.call(this,k,v);};});await btn('Add expense').click();await p.getByText(/Browser storage is full/).waitFor();await text('Spent ₹0.00').waitFor();await p.evaluate(()=>{Storage.prototype.setItem=window.__expenseSet;});await btn('Add expense').click();await text('Spent ₹2.99').waitFor();
 await p.evaluate(()=>localStorage.setItem('aaroh.expenses.v1','{broken'));await p.reload();await p.getByRole('alert').waitFor();assert.equal(await btn('Create trip ledger').isDisabled(),true);assert.equal(await p.evaluate(()=>localStorage.getItem('aaroh.expenses.v1')),'{broken');await p.evaluate(()=>localStorage.removeItem('aaroh.expenses.v1'));await btn('Reload saved expenses').click();
});
await check('320px enlarged text and keyboard ledger creation',async()=>{
 await p.setViewportSize({width:320,height:844});await p.emulateMedia({reducedMotion:'reduce'});await field('Trip name','Mobile trip');await field('Planned budget INR','1000');await p.addStyleTag({content:'[dir="auto"]{font-size:200% !important;line-height:1.5 !important;}'});await btn('Create trip ledger').focus();await p.keyboard.press('Enter');await text('Spent ₹0.00').waitFor();assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth)<=320);await p.screenshot({path:join(out,'budget-mobile.png'),fullPage:true});
});
assert.equal(errors.length,0);
}catch(e){console.error(e.message);await p.screenshot({path:join(out,'failure.png')}).catch(()=>{});process.exitCode=1;}finally{writeFileSync(join(out,'results.json'),JSON.stringify({at:new Date().toISOString(),results,runtimeErrors:errors},null,2));await c.close();}
