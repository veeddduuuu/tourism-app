import React from 'react';
import {Text,View} from 'react-native';
import {router} from 'expo-router';
import JourneyScreen,{Action,QueryFeedback,journeyStyles as s} from '../components/common/JourneyScreen';
import SavePlaceButton from '../components/common/SavePlaceButton';
import {useWishlist,retryWishlist} from '../stores/wishlistStore';
import {useApiQuery} from '../hooks/useApiQuery';
import {getPlaces} from '../services/endpoints/places';
export default function WishlistScreen(){
 const saved=useWishlist();const ids=saved.ids.join(',');
 const result=useApiQuery(signal=>ids?getPlaces({ids,limit:40},signal):Promise.resolve(null),[ids]);
 return <JourneyScreen title="Places to dream about" intro="Your device wishlist. Save places from their detail pages and return here when it is time to plan. This list stays on this browser or device; it is not account-synced.">
 <QueryFeedback loading={!saved.loaded||result.loading} error={saved.error??result.error} retry={()=>{if(saved.error)void retryWishlist();else result.refetch();}} empty={!saved.ids.length?'Your wishlist is waiting for its first destination. Explore the states and save a place you love.':undefined}/>
 {!result.loading&&!result.error&&result.data?.items.map(place=><View style={s.panel} key={place.id}><Text style={s.tag}>{place.stateName}</Text><Text style={s.heading}>{place.name}</Text><Text style={s.muted}>{place.historyBrief}</Text><Action title="Open place" onPress={()=>router.push(`/destination/${place.id}`)}/><SavePlaceButton id={place.id}/></View>)}
 {result.data&&result.data.total<saved.ids.length?<Text style={s.muted}>Some saved places are no longer available in the catalog.</Text>:null}<Action title="Discover more places" onPress={()=>router.push('/states' as never)}/>
 </JourneyScreen>;
}
