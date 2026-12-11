import { EDITORIAL } from "../constants/colors";
import React,{useCallback,useEffect,useState} from 'react';
import { Platform, Text, View } from 'react-native';
import { TextInput } from "../components/common/EditorialControls";
import JourneyScreen,{Action,QueryFeedback,journeyStyles as s} from '../components/common/JourneyScreen';
import {useApiQuery} from '../hooks/useApiQuery';
import {apiGet} from '../services/http';
import {getCatalogStates} from '../services/endpoints/catalog';
import {addPack,decodePacks,OFFLINE_STORAGE_KEY,recipeLines,type OfflinePack} from '../lib/offlinePacks';
type Group='places'|'foods'|'festivals'|'history';
export default function OfflineScreen(){
 const catalog=useApiQuery(getCatalogStates);
 const [packs,setPacks]=useState<OfflinePack[]>([]);const [ready,setReady]=useState(false);const [error,setError]=useState<string|null>(null);
 const [busy,setBusy]=useState<string|null>(null);const [selected,setSelected]=useState<string|null>(null);const [group,setGroup]=useState<Group>('places');const [query,setQuery]=useState('');
 const [storageError,setStorageError]=useState(false);
 const web=Platform.OS==='web';
 const readStorage=useCallback(()=>{try{const next=decodePacks(localStorage.getItem(OFFLINE_STORAGE_KEY));setPacks(next);setStorageError(false);setError(null);}catch(e){setStorageError(true);setError(e instanceof Error?e.message:'Device storage is unavailable.');}finally{setReady(true);}},[]);
 useEffect(()=>{if(web)readStorage();else setReady(true);},[web,readStorage]);
 const save=(next:OfflinePack[])=>{localStorage.setItem(OFFLINE_STORAGE_KEY,JSON.stringify(next));setPacks(next);};
 const download=async(name:string)=>{
   if(!web||busy||storageError)return;setBusy(name);setError(null);
   try{const pack=await apiGet<OfflinePack>('/catalog/pack',{state:name},{timeoutMs:30000});save(addPack(packs,pack));setSelected(pack.region.id);}
   catch(e){setError(e instanceof Error?e.message:'Could not download. Your existing snapshots are kept.');}
   finally{setBusy(null);}
 };
 const current=packs.find(pack=>pack.region.id===selected);
 const entries=current?.[group].filter(item=>`${item.title} ${item.description??''}`.toLowerCase().includes(query.toLowerCase()))??[];
 return <JourneyScreen title="Take a little India offline" intro="Download text-only regional snapshots while connected, then read them here without the API. Saved content has its own timestamp and never pretends to be live.">
 {!web?<View style={s.panel}><Text style={s.tag}>MOBILE OFFLINE PACKS · INTEGRATION PENDING</Text><Text style={s.muted}>This snapshot reader currently supports web browser storage. Native file storage and airplane-mode testing are still required. The bundled translator phrasebook is separate.</Text></View>:<>
 <View style={s.panel}><Text style={s.tag}>WEB SNAPSHOT READER · {packs.length} / 5 SAVED</Text><Text style={s.muted}>Text only. Photos, maps, live weather and private trips are not downloaded. Browser storage can be cleared by your browser; keep important plans separately. This five-snapshot demo limit is not a paid subscription tier.</Text><Text style={s.muted}>To verify offline reading: download a region, keep this app tab open, disconnect the network, and switch saved regions below. A fresh app launch without network is not supported by this snapshot cache.</Text></View>
 {!ready?<Text style={s.muted}>Reading device snapshots…</Text>:null}
 {error?<View style={s.panel}><Text style={s.muted} accessibilityLiveRegion="polite">{error}</Text>{storageError?<Action title="Retry device storage" onPress={readStorage}/>:null}</View>:null}
 <Text style={s.heading}>Saved on this browser</Text><View style={s.row}>{packs.map(pack=><Action key={pack.region.id} title={`${current?.region.id===pack.region.id?'✓ ':''}${pack.region.name}`} onPress={()=>{setSelected(pack.region.id);setQuery('');}}/>)}</View>
 {!packs.length&&ready?<Text style={s.muted}>No snapshots yet. Choose a region to download while connected.</Text>:null}
 {current?<View style={s.panel}><Text style={s.heading}>{current.region.name}</Text><Text style={s.tag}>OFFLINE SNAPSHOT · {new Date(current.downloadedAt).toLocaleString()}</Text><Text style={s.muted}>{current.region.description}</Text><Text style={s.muted}>{current.note}</Text>{current.truncated?<Text style={s.muted}>This snapshot includes up to 200 entries per category; some catalog records are not included.</Text>:null}<View style={s.row}>{(['places','foods','festivals','history'] as Group[]).map(value=><Action key={value} title={`${group===value?'✓ ':''}${value} (${current[value].length})`} onPress={()=>setGroup(value)}/>)}</View>
 <TextInput style={s.input} value={query} onChangeText={setQuery} placeholder="Search this saved category" placeholderTextColor={EDITORIAL.muted} accessibilityLabel="Search offline snapshot"/>
 <View style={{gap:16}}>{entries.map(entry=><View key={entry.id} style={s.panel}><Text style={s.heading}>{entry.title}</Text>{entry.year!=null?<Text style={s.tag}>{entry.year<0?`${Math.abs(entry.year)} BCE`:entry.year}</Text>:null}<Text style={s.muted}>{entry.description??'More editorial details are expanding soon.'}</Text>{entry.month?<Text style={s.muted}>Usually during month {entry.month}; exact annual dates are not provided.</Text>:null}{entry.traditions?<Text style={s.muted}>{entry.traditions}</Text>:null}
 {recipeLines(entry.ingredients,'ingredients').length?<><Text style={s.tag}>INGREDIENTS</Text>{recipeLines(entry.ingredients,'ingredients').map((line,i)=><Text key={i} style={s.muted}>• {line}</Text>)}</>:null}{recipeLines(entry.steps,'steps').map((line,i)=><Text key={i} style={s.muted}>{i+1}. {line}</Text>)}
 <Text style={s.muted}>Catalog source: {entry.source??'Source review pending'}</Text></View>)}</View>{!entries.length?<Text style={s.muted}>No entries in this snapshot category.</Text>:null}
 <Action disabled={busy!==null} title={`Remove ${current.region.name} snapshot`} onPress={()=>{try{save(packs.filter(pack=>pack.region.id!==current.region.id));setSelected(null);}catch{setError('Could not remove this snapshot. Device storage may be unavailable.');}}}/></View>:null}
 <Text style={s.heading}>Download or refresh a region</Text><QueryFeedback loading={catalog.loading} error={catalog.error} retry={catalog.refetch}/>{catalog.error?<Text style={s.muted}>Your saved snapshots above remain readable. Downloads need a connection.</Text>:null}
 <View style={s.row}>{!catalog.loading&&!catalog.error&&catalog.data?.map(state=><Action disabled={busy!==null||storageError} key={state.id} title={busy===state.name?'Downloading…':`${packs.some(p=>p.region.id===state.id)?'Refresh':'Download'} ${state.name}`} onPress={()=>{void download(state.name);}}/>)}</View>
 </>}
 </JourneyScreen>;
}
