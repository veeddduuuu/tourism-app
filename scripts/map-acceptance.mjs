/** Real API/map/list consistency, accessible selection and paging. */
import{createRequire}from'node:module';import{mkdirSync,writeFileSync}from'node:fs';import assert from'node:assert/strict';
const{chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE_PATH||'/tmp/aaroh-browser-tools/node_modules/playwright');const out='project-tracking/evidence/m21/map';mkdirSync(out,{recursive:true});const b=await chromium.launch({headless:true,args:['--no-sandbox']});const c=await b.newContext({viewport:{width:1440,height:1000}});const p=await c.newPage();p.setDefaultTimeout(25000);const errors=[],results=[];p.on('pageerror',e=>errors.push(e.message));const base=process.env.DEMO_WEB_URL||'http://localhost:8082';const btn=n=>p.getByRole('button',{name:n,exact:true});
const pending=()=>p.waitForResponse(r=>new URL(r.url()).pathname.endsWith('/api/places')&&r.status()===200);
let region,first,next;
const check=async(name,fn)=>{try{await fn();results.push({name,status:'PASS'});console.log('PASS',name);}catch(e){results.push({name,status:'FAIL',error:e.message});throw e;}};
async function verify(data){for(const place of data.data)await btn('Open map place '+place.name).waitFor();assert.equal(await p.getByRole('button',{name:/^Open map place /}).count(),data.data.length);assert.equal(await p.locator('svg circle').count(),data.data.filter(x=>x.lat!==null&&x.lng!==null).length);}
try{
await check('Keyboard region selection and actual map/list records agree',async()=>{
 const states=p.waitForResponse(r=>r.url().includes('/catalog/states')&&r.status()===200);await p.goto(base+'/map');const directory=(await(await states).json()).data;region=[...directory].sort((a,b)=>b.placeCount-a.placeCount)[0];const r=pending();await btn('Map region '+region.name).focus();await p.keyboard.press('Enter');first=await(await r).json();await verify(first);const plotted=first.data.find(x=>x.lat!==null&&x.lng!==null);assert.ok(plotted);await btn('Select '+plotted.name+' on map').focus();await p.keyboard.press('Enter');await p.waitForFunction(name=>Array.from(document.querySelectorAll('[role=button]')).some(e=>e.getAttribute('aria-label')===name&&e.getAttribute('aria-pressed')==='true'),'Select '+plotted.name+' on map');await p.getByText('Open place →',{exact:true}).waitFor();
});
await check('Pagination uses the same actual page for dots and list',async()=>{
 assert.ok(first.total>50,'Choose region with actual second page');const r=pending();await btn('Next map page').click();next=await(await r).json();assert.equal(next.page,2);await verify(next);assert.ok(next.data.every(x=>!first.data.some(y=>y.id===x.id)));const back=pending();await btn('Previous map page').click();await verify(await(await back).json());
});
await check('Map request error retains region and retries real API',async()=>{
 await p.route('**/api/places?**',r=>r.abort('internetdisconnected'));await btn('Next map page').click();await p.getByText('Retry loading places',{exact:true}).click();await p.unroute('**/api/places?**');const r=pending();await p.getByText('Retry loading places',{exact:true}).click();const data=await(await r).json();assert.equal(data.page,2);assert.ok(data.data.every(x=>x.stateName===region.name));await verify(data);
});
await check('320px layout and region-to-detail fallback remain usable',async()=>{
 await p.setViewportSize({width:320,height:844});assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth)<=320);await p.screenshot({path:out+'/map-mobile.png'});const place=next.data[0];await btn('Open map place '+place.name).click();await p.waitForURL(new RegExp('/destination/'+place.id));await p.getByText(/Save on this device/).filter({visible:true}).waitFor();assert.equal(errors.length,0);
});
}catch(e){console.error(e.message);await p.screenshot({path:out+'/failure.png'}).catch(()=>{});process.exitCode=1;}finally{writeFileSync(out+'/results.json',JSON.stringify({at:new Date().toISOString(),results,runtimeErrors:errors,region:region?.name,note:'Actual catalog paging and responsive Chromium. GPS/device location, boundary authority and native maps remain unaccepted.'},null,2));await b.close();}
