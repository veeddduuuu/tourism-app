import React from 'react';
import Text from '../components/common/ReadableText';
import {StyleSheet,View} from 'react-native';
import {router} from 'expo-router';
import {utilityStyles as s} from '../components/common/utilityStyles';
import JourneyScreen,{Action,QueryFeedback} from '../components/common/JourneyScreen';
import SavePlaceButton from '../components/common/SavePlaceButton';
import { PlacePreviewCard } from '../components/common/PlaceCarousel';
import {useWishlist,retryWishlist} from '../stores/wishlistStore';
import {useApiQuery} from '../hooks/useApiQuery';
import {getPlaces} from '../services/endpoints/places';
export default function WishlistScreen(){
 const saved=useWishlist();const ids=saved.ids.join(',');
 const result=useApiQuery(signal=>ids?getPlaces({ids,limit:40},signal):Promise.resolve(null),[ids]);
 return <JourneyScreen light parent="/profile" title="Saved places" intro="Places you save here stay on this device.">
 <QueryFeedback loading={!saved.loaded||result.loading} error={saved.error??result.error} retry={()=>{if(saved.error)void retryWishlist();else result.refetch();}} empty={!saved.ids.length?'Save a place from its details page to find it here.':undefined}/>
 {!saved.error && !result.loading && !result.error && <View style={styles.grid}>
   {result.data?.items.filter(item=>saved.ids.includes(item.id)).map((place) => <View style={styles.tile} key={place.id}>
     <PlacePreviewCard light place={place} />
     <SavePlaceButton light id={place.id} />
   </View>)}
 </View>}
 {!result.loading&&!result.error&&result.data&&result.data.total<saved.ids.length?<Text style={s.muted}>Some saved places are no longer available in the catalog.</Text>:null}<Action title="Discover more places" onPress={()=>router.push('/states' as never)}/>
 </JourneyScreen>;
}
const styles = StyleSheet.create({
 grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
 tile: { flexBasis: 250, flexGrow: 1, maxWidth: 420, minWidth: 0, gap: 8 },
});
