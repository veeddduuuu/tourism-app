import { EDITORIAL } from "../constants/colors";
import React, { useState } from 'react';
import { Image, Text, View } from 'react-native';
import { TextInput } from "../components/common/EditorialControls";
import { router } from 'expo-router';
import JourneyScreen, { Action, QueryFeedback, journeyStyles as s } from '../components/common/JourneyScreen';
import PressableScale from '../components/common/PressableScale';
import { useApiQuery } from '../hooks/useApiQuery';
import { getCatalogStates } from '../services/endpoints/catalog';

export default function StatesScreen() {
  const result = useApiQuery(getCatalogStates);
  const [query, setQuery] = useState('');
  const items = (result.data ?? []).filter(state => `${state.name} ${state.region ?? ''}`.toLowerCase().includes(query.toLowerCase()));
  return <JourneyScreen title="Many states. Endless stories." intro="Travel through India's living traditions, landscapes and regional flavours. Coverage reflects the current catalog, including union territories.">
    <TextInput value={query} onChangeText={setQuery} style={s.input} placeholder="Find a state or region" placeholderTextColor={EDITORIAL.muted} accessibilityLabel="Filter states" />
    <QueryFeedback loading={result.loading} error={result.error} retry={result.refetch} empty={!items.length ? 'No states match your search.' : undefined} />
    <View style={s.row}>{!result.loading && !result.error && items.map(state => <View key={state.id} style={{flexBasis:300,flexGrow:1,maxWidth:520}}><PressableScale accessibilityRole="button" accessibilityLabel={`Discover ${state.name}`} onPress={() => router.push({pathname:'/state',params:{name:state.name}} as never)} style={s.panel}>
      {state.imageUrl ? <Image source={{uri:state.imageUrl}} style={{height:160,borderRadius:14,width:'100%'}} /> : null}
      <Text style={s.tag}>{(state.region ?? 'INDIA').toUpperCase()} · {state.placeCount} PLACES</Text><Text style={s.heading}>{state.name}</Text><Text style={s.muted}>{state.capital ? `Capital: ${state.capital}` : 'Regional discovery'}</Text><Text style={s.muted} numberOfLines={3}>{state.description ?? 'Explore the places and traditions in this region.'}</Text><Text style={s.tag}>DISCOVER THIS REGION →</Text>
    </PressableScale></View>)}</View><Action title="Open interactive map" onPress={() => router.push('/map')} />
  </JourneyScreen>;
}
