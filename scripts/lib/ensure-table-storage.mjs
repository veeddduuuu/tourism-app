/** Shared narrow additive alignment; caller supplies a fixed, reviewed SQL file. */
import 'dotenv/config';
import {readFileSync} from 'node:fs';import{createHash}from'node:crypto';
import net from 'node:net';import dns from'node:dns';import{neon}from'@neondatabase/serverless';
export async function ensureTableStorage({table,columns:expected,indexes:expectedIndexes,sqlFile,scope}){
 net.setDefaultAutoSelectFamily(false);dns.setDefaultResultOrder('ipv4first');
 const url=new URL(process.env.DATABASE_URL),query=neon(process.env.DATABASE_URL);
 const fingerprint=createHash('sha256').update(url.hostname+url.pathname).digest('hex').slice(0,16);
 const inspect=async()=>{
  const [columns,indexes]=await Promise.all([query`select column_name from information_schema.columns where table_schema='public' and table_name=${table} order by ordinal_position`,query`select indexname from pg_indexes where schemaname='public' and tablename=${table}`]);
  const missing=[...expected.filter(n=>!columns.some(c=>c.column_name===n)),...expectedIndexes.filter(n=>!indexes.some(i=>i.indexname===n))];
  return{exists:columns.length>0,ready:!missing.length,missing,columns:columns.map(c=>c.column_name)};
 };
 const before=await inspect();
 if(before.exists){console.log(JSON.stringify({operation:'existing table check; no mutation',table,targetFingerprint:fingerprint,...before},null,2));if(!before.ready)process.exitCode=2;return;}
 const sql=readFileSync(sqlFile,'utf8'),apply=process.argv.includes('--apply');
 const manifest={operation:apply?'apply narrow additive storage':'read-only dry run',table,targetFingerprint:fingerprint,tableAbsent:true,sqlSha256:createHash('sha256').update(sql).digest('hex'),scope};
 if(apply){
  const i=process.argv.indexOf('--target-fingerprint');if(i<0||process.argv[i+1]!==fingerprint)throw new Error('Apply requires the exact target fingerprint from a fresh dry run.');
  await query.transaction(sql.split(';').map(s=>s.trim()).filter(Boolean).map(statement=>query.query(statement)));
  const after=await inspect();if(!after.ready)throw new Error('Post-apply check failed. Inspect schema before further changes.');
  console.log(JSON.stringify({...manifest,...after},null,2));
 }else console.log(JSON.stringify(manifest,null,2));
}
