import React,{useState} from 'react';
import {Text,View} from 'react-native';
import {toggleWishlist,useWishlist,retryWishlist} from '../../stores/wishlistStore';
import {Action,journeyStyles as s} from './JourneyScreen';
export default function SavePlaceButton({id}:{id:string}){
 const saved=useWishlist();const [error,setError]=useState<string|null>(null);
 return <View style={{gap:8}}>{!saved.loaded?<Text style={s.muted}>Loading saved places…</Text>:<Action title={saved.busy?'Saving…':saved.ids.includes(id)?'♥ Remove from device wishlist':'♡ Save on this device'} onPress={()=>{setError(null);void toggleWishlist(id).catch(e=>setError(e.message));}}/>}<Text style={s.muted}>Device wishlist · saved in this browser or device, not synced to an account.</Text>{error||saved.error?<Text accessibilityLiveRegion="polite" style={s.muted}>{error??saved.error}</Text>:null}{saved.error?<Action title="Retry device storage" onPress={()=>{void retryWishlist();}}/>:null}</View>;
}
