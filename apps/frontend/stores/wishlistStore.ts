import { useEffect, useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
const KEY='aaroh.wishlist.v1';
const MAX=40; // IDs only; stays under native SecureStore's small-value limit.
type State={ids:string[];loaded:boolean;busy:boolean;error:string|null};
let state:State={ids:[],loaded:false,busy:false,error:null};
const listeners=new Set<()=>void>();
let pending:Promise<void>|null=null;
const emit=(patch:Partial<State>)=>{state={...state,...patch};listeners.forEach(fn=>fn());};
const subscribe=(fn:()=>void)=>{listeners.add(fn);return()=>{listeners.delete(fn);};};
const snapshot=()=>state;
async function load(){
 if(state.loaded)return;
 if(pending)return pending;
 pending=(async()=>{try{
  const raw=Platform.OS==='web'?localStorage.getItem(KEY):await SecureStore.getItemAsync(KEY);
  const value:unknown=raw?JSON.parse(raw):[];
  if(!Array.isArray(value)||value.some(id=>typeof id!=='string'||!/^[0-9a-f-]{36}$/i.test(id)))throw new Error('Invalid saved list');
  emit({ids:[...new Set(value)].slice(0,MAX),loaded:true,error:null});
 }catch{emit({loaded:true,error:'Saved places could not be read on this device. Nothing has been changed.'});}})();
 return pending;
}
export async function toggleWishlist(id:string){
 await load();
 if(state.busy)return;
 if(state.error)throw new Error(state.error);
 const has=state.ids.includes(id);
 if(!has&&state.ids.length>=MAX)throw new Error(`This device list holds up to ${MAX} places. Remove one before saving another.`);
 const ids=has?state.ids.filter(item=>item!==id):[...state.ids,id];
 emit({busy:true});
 try{
  const raw=JSON.stringify(ids);
  if(Platform.OS==='web')localStorage.setItem(KEY,raw);else await SecureStore.setItemAsync(KEY,raw);
  emit({ids,busy:false});
 }catch{emit({busy:false});throw new Error('Your device could not save this change. Please check storage permissions.');}
}
export async function retryWishlist(){ pending=null;emit({loaded:false,error:null});await load(); }
export function useWishlist(){
 const value=useSyncExternalStore(subscribe,snapshot,snapshot);
 useEffect(()=>{void load();},[]);
 return value;
}
