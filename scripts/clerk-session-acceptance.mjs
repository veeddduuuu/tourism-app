/** Real password/Device Trust UI checks, independent of database readiness. */
import {createRequire} from 'node:module';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE_PATH||'/tmp/aaroh-browser-tools/node_modules/playwright');
const base=process.env.DEMO_WEB_URL||'http://localhost:8082', api=process.env.DEMO_API_URL||'http://localhost:3000/api';
const accounts=JSON.parse(readFileSync(process.env.M20_ACCOUNTS_FILE||'/tmp/aaroh-m20-accounts.json'));
const out=process.env.CLERK_EVIDENCE_DIR||'project-tracking/evidence/m20/clerk';mkdirSync(out,{recursive:true});const results=[];
for(const [index,a] of accounts.entries()){
 const c=await chromium.launchPersistentContext(`${a.profile}-session-acceptance-${Date.now()}`,{headless:true,viewport:{width:1440,height:1000},args:['--no-sandbox']});const p=await c.newPage();p.setDefaultTimeout(35000);let bearer,acceptance,clerkComplete=false;const errors=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('request',async r=>{if(r.url().includes('/api/')){try{const h=await r.allHeaders();if(h.authorization)bearer=h.authorization;}catch{/* Context may be closing. */}}});
 p.on('response',async r=>{if(r.url().includes('/sign_ins')&&r.request().method()==='POST'){const body=await r.json().catch(()=>null);if(body?.response?.status==='complete')clerkComplete=true;}});
 const btn=name=>p.getByRole('button',{name,exact:true}).filter({visible:true}).first();
 const waitLoggedOut=()=>Promise.race([btn('Sign in').waitFor(),p.waitForURL(u=>u.pathname==='/welcome')]);
 try{
 await p.goto(base+'/profile');await p.getByText(/Sign out|Sign in/,{exact:true}).filter({visible:true}).first().waitFor();
 if(await btn('Sign out').isVisible()){await btn('Sign out').click();await waitLoggedOut();}
 await p.goto(base+'/login');await p.getByLabel('Email',{exact:true}).fill(a.email);await p.getByLabel('Password',{exact:true}).fill(a.password);await btn('Sign in').focus();await p.keyboard.press('Enter');
 await Promise.race([p.getByLabel('Email verification code').waitFor(),p.waitForURL(u=>!u.pathname.includes('login'))]);
 if(await p.getByLabel('Email verification code').isVisible()){await p.getByLabel('Email verification code').fill('424242');await btn('Verify and sign in').click();await p.waitForURL(u=>!u.pathname.includes('login'));}
 await p.goto(base+'/profile');await btn('Sign out').waitFor();assert.ok(clerkComplete);await p.goto(base+'/trips');await p.getByText(/Internal server error|No saved trips yet|Jaipur|Acceptance B|Too many requests/).first().waitFor();assert.ok(bearer);
 const claims=JSON.parse(Buffer.from(bearer.slice(7).split('.')[1],'base64url').toString());
 const r=await c.request.get(api+'/auth/me',{headers:{Authorization:bearer}});const body=await r.json();assert.equal(r.status(),200);assert.equal(errors.length,0);
 acceptance={account:index===0?'A':'B',status:'PASS',signIn:'normal password + Clerk Device Trust when required',clerkComplete,keyboardEnter:true,tokenBackedRequest:true,clerkUserId:claims.sub,backendMeStatus:r.status(),backendMeCode:body.code??null,storageAcceptance:r.status()===200?'ready':'BLOCKED - database schema',runtimeErrors:errors};
 await p.goto(base+'/profile');await btn('Sign out').click();await waitLoggedOut();await p.goto(base+'/packing-list/private-trip');await btn('Sign in').waitFor();assert.equal(await p.getByRole('checkbox').count(),0);results.push({...acceptance,signOut:true,directReloadStaysSignedOut:true});
 }catch(e){results.push({account:index===0?'A':'B',status:'FAIL',error:e.message,url:p.url(),visibleState:(await p.locator('body').innerText()).replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi,'[test email]')});process.exitCode=1;}finally{await c.close();writeFileSync(out+'/results.json',JSON.stringify({at:new Date().toISOString(),results},null,2));}
}
console.log(JSON.stringify(results,null,2));
