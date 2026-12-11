import React from 'react';
import {StyleSheet,Text,View} from 'react-native';
import {router} from 'expo-router';
import JourneyScreen,{Action,QueryFeedback,journeyStyles as s} from '../components/common/JourneyScreen';
import SavePlaceButton from '../components/common/SavePlaceButton';
import { PlacePreviewCard } from '../components/common/PlaceCarousel';
import {useWishlist,retryWishlist} from '../stores/wishlistStore';
import {useApiQuery} from '../hooks/useApiQuery';
import {getPlaces} from '../services/endpoints/places';
export default function WishlistScreen(){
 const saved=useWishlist();const ids=saved.ids.join(',');
 const result=useApiQuery(signal=>ids?getPlaces({ids,limit:40},signal):Promise.resolve(null),[ids]);
 return <JourneyScreen title="Saved places" intro="Keep places you want to visit. Your wishlist is saved on this browser or device.">
 <QueryFeedback loading={!saved.loaded||result.loading} error={saved.error??result.error} retry={()=>{if(saved.error)void retryWishlist();else result.refetch();}} empty={!saved.ids.length?'Your wishlist is waiting for its first destination. Explore the states and save a place you love.':undefined}/>
 {!result.loading && !result.error && <View style={styles.grid}>
   {result.data?.items.map((place) => <View style={styles.tile} key={place.id}>
     <PlacePreviewCard place={place} />
     <SavePlaceButton id={place.id} />
   </View>)}
 </View>}
 {result.data&&result.data.total<saved.ids.length?<Text style={s.muted}>Some saved places are no longer available in the catalog.</Text>:null}<Action title="Discover more places" onPress={()=>router.push('/states' as never)}/>
 </JourneyScreen>;
}
const styles = StyleSheet.create({
 grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
 tile: { flexBasis: 250, flexGrow: 1, maxWidth: 420, minWidth: 0, gap: 8 },
});
