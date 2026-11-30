/** Read-only check for the EXISTING Clerk/trip schema. Never runs DDL. */
import 'dotenv/config';
import net from 'node:net';
import dns from 'node:dns';
import {neon} from '@neondatabase/serverless';
net.setDefaultAutoSelectFamily(false);dns.setDefaultResultOrder('ipv4first');
const query=neon(process.env.DATABASE_URL);
const columns=await query`select table_name,column_name,is_nullable from information_schema.columns where table_schema='public' and table_name in ('users','ai_trips') order by table_name,ordinal_position`;
const required={users:['id','clerk_user_id','email','password_hash','updated_at'],ai_trips:['id','user_id','generated_itinerary','packing_list','packing_list_hash','packing_list_generated_at','chat_history']};
const missing=Object.entries(required).flatMap(([table,names])=>names.filter(name=>!columns.some(c=>c.table_name===table&&c.column_name===name)).map(name=>`${table}.${name}`));
const legacyConstraints=columns.filter(c=>c.table_name==='users'&&['email','password_hash'].includes(c.column_name)&&c.is_nullable==='NO').map(c=>`users.${c.column_name} is NOT NULL`);
console.log(JSON.stringify({check:'read-only schema preflight',ready:!missing.length&&!legacyConstraints.length,missing,legacyConstraints},null,2));
if(missing.length||legacyConstraints.length)process.exitCode=2;
