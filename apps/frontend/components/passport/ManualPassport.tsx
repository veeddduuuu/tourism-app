import React, { useEffect, useState } from 'react';
import { Platform, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Action, useJourneyStyles } from '../common/JourneyScreen';
import { ManualVisit, readManualPassport, updateManualPassport } from '../../lib/manualPassport';
import type { Place } from '../../services/contracts';
const useVisits = () => {
  const [visits,setVisits] = useState<ManualVisit[]>([]); const [error,setError] = useState('');
  const load = () => { if (Platform.OS !== 'web') return; try { setVisits(readManualPassport(localStorage));setError(''); } catch(e) { setError(e instanceof Error ? e.message : 'Browser storage is unavailable.'); } };
  useEffect(()=>{load();if(Platform.OS==='web'){window.addEventListener('storage',load);return()=>window.removeEventListener('storage',load);}},[]);
  return { visits, error, load, setVisits, setError };
};
export function ManualCheckIn({place}:{place:Place}) {
  const s=useJourneyStyles(); const {visits,error,setError,load}=useVisits(); const [message,setMessage]=useState('');
  if (Platform.OS!=='web') return <Text style={s.muted}>Manual Passport persistence is available on web. Device check-ins remain pending testing.</Text>;
  const saved=visits.some(v=>v.id===place.id);
  return <View style={s.panel}><Text style={s.tag}>MANUAL CHECK-IN · SELF-REPORTED</Text><Text style={s.muted}>Record that you visited this place. No GPS is read and no verified badge is awarded. This collection stays on this browser; clearing browser data removes it.</Text>
    <Action title={saved?'Recorded in manual Passport':`Mark ${place.name} visited manually`} disabled={!!error || saved} onPress={()=>{try{updateManualPassport(localStorage,{id:place.id,name:place.name,region:place.stateName || 'Region not listed'});load();setMessage('Manual visit saved on this browser.');}catch(e){setError(e instanceof Error?e.message:'Unable to save this visit.');}}}/>
    <Action title="Open my manual Passport" onPress={()=>router.push('/passport')}/>{!!(error||message)&&<Text accessibilityLiveRegion="polite" style={s.muted}>{error||message}</Text>}
  </View>;
}
export default function ManualPassport() {
  const s=useJourneyStyles(); const {visits,error,load,setVisits,setError}=useVisits(); const [removing,setRemoving]=useState<string|null>(null);
  const regions=[...new Set(visits.map(v=>v.region))].sort();
  return <View style={s.panel}><Text style={s.tag}>MY MANUAL PASSPORT · BROWSER LOCAL</Text><Text style={s.heading}>{visits.length} places · {regions.filter(r=>r!=='Region not listed').length} states / territories explored</Text>
    <Text style={s.muted}>Self-reported visits only, separate from account badges. No GPS verification. Saved on this browser after reload, visible to anyone using it, and removed if browser data is cleared. GPS check-ins await permission, distance and device acceptance tests.</Text>
    {Platform.OS!=='web'?<Text style={s.muted}>Native local persistence is pending.</Text>:<>
      {!!error&&<><Text accessibilityRole="alert" style={s.muted}>{error}</Text><Action title="Retry reading manual Passport" onPress={load}/></>}
      {!visits.length&&!error&&<Text style={s.muted}>Open a place and mark it visited manually to start your collection.</Text>}
      {regions.map(region=><View key={region} style={s.panel}><Text style={s.heading}>{region} · {visits.filter(v=>v.region===region).length} places collected</Text>{visits.filter(v=>v.region===region).map(v=><View key={v.id} style={{gap:10}}><Text style={s.muted}>{v.name} · Manual check-in · Recorded {new Date(v.recordedAt).toLocaleDateString()}</Text><View style={s.row}><Action title={`Open ${v.name}`} onPress={()=>router.push(`/destination/${v.id}`)}/><Action title={`Remove manual visit to ${v.name}`} disabled={!!error} onPress={()=>setRemoving(v.id)}/></View>{removing===v.id&&<View style={s.row}><Action title="Confirm remove manual visit" onPress={()=>{try{setVisits(updateManualPassport(localStorage,v,true));setRemoving(null);}catch(e){setError(e instanceof Error?e.message:'Unable to remove visit.');}}}/><Action title="Keep manual visit" onPress={()=>setRemoving(null)}/></View>}</View>)}</View>)}
      <Action title="Find places to collect" onPress={()=>router.push('/states')}/>
    </>}
  </View>;
}
