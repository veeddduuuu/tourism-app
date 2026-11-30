/** Start the demo against the API URL already configured for the frontend.
 * Does not edit .env files or stop processes it did not start.
 */
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parse } from 'dotenv';
const root=resolve(fileURLToPath(new URL('..',import.meta.url)));
const readEnv=(path)=>existsSync(path)?parse(readFileSync(path)):{};
const rootEnv=readEnv(resolve(root,'.env'));
const frontendEnv=readEnv(resolve(root,'apps/frontend/.env'));
const apiUrl=frontendEnv.EXPO_PUBLIC_API_URL || rootEnv.EXPO_PUBLIC_API_URL || process.env.EXPO_PUBLIC_API_URL || 'http://localhost:3000/api';
const api=new URL(apiUrl);
if(!['localhost','127.0.0.1','[::1]'].includes(api.hostname))throw new Error('demo:start only starts a local development API. Configure a localhost URL in apps/frontend/.env.');
const apiPort=api.port||'3000'; const webPort=process.env.DEMO_WEB_PORT||'8082';
const children=[];
const stop=()=>{for(const child of children){try{process.platform==='win32'?child.kill():process.kill(-child.pid,'SIGTERM');}catch{}}};
process.on('SIGINT',()=>{stop();process.exit(0)});process.on('SIGTERM',()=>{stop();process.exit(0)});
const start=(args,env)=>{const child=spawn('npm',args,{cwd:root,stdio:'inherit',env:{...process.env,...env},detached:process.platform!=='win32'});children.push(child);child.on('exit',code=>{if(code){stop();process.exitCode=code;}});return child;};
const request=async(url)=>{try{return await fetch(url,{signal:AbortSignal.timeout(1500)});}catch{return null;}};
const health=await request(new URL('/health',api));
if(health?.ok&&(await health.json()).status==='ok')console.log(`Using running local API on port ${apiPort}.`);
else start(['run','dev','-w','backend'],{PORT:apiPort});
const webUrl=`http://localhost:${webPort}`;
if((await request(webUrl))?.ok)console.log(`Web server already responds at ${webUrl}. Check its API configuration if you changed .env.`);
else start(['run','web','-w','frontend','--','--port',webPort,'--clear'],{EXPO_PUBLIC_API_URL:apiUrl});
console.log(`Demo: ${webUrl} · API: ${api.origin}/api`);
console.log('Start with Explore, then AI Plan → previously generated Jaipur example. See project-tracking/DEMO_GUIDE.md.');
