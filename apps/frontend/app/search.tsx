import { EDITORIAL } from "../constants/colors";
import React, { useState } from 'react';
import { Image, Text, View } from 'react-native';
import { TextInput } from "../components/common/EditorialControls";
import { router, useLocalSearchParams } from 'expo-router';
import JourneyScreen, { Action, QueryFeedback, journeyStyles as s } from '../components/common/JourneyScreen';
import PressableScale from '../components/common/PressableScale';
import { PlacePreviewCard } from '../components/common/PlaceCarousel';
import { useApiQuery } from '../hooks/useApiQuery';
import { search } from '../services/endpoints/search';

export default function SearchScreen() {
  const params = useLocalSearchParams<{ q?: string }>();
  const initial = typeof params.q === 'string' ? params.q : '';
  const [draft, setDraft] = useState(initial);
  const [query, setQuery] = useState(initial.trim());
  const result = useApiQuery(signal => query.length >= 2 ? search({ q: query, limit: 12 }, signal) : Promise.resolve(null), [query]);
  const groups = [
    { label: 'Food & recipes', items: result.data?.foods ?? [], route: '/food/' },
    { label: 'Festivals', items: result.data?.festivals ?? [], route: '/festival/' },
  ];
  const places = result.data?.places ?? [];
  const count = groups.reduce((sum, group) => sum + group.items.length, places.length);
  return <JourneyScreen title="Find your India" intro="One search for remarkable places, regional flavours and celebrations. Open a result to explore its story.">
    <TextInput style={s.input} value={draft} onChangeText={setDraft} placeholder="Try Taj Mahal, dosa or Diwali" placeholderTextColor={EDITORIAL.muted} accessibilityLabel="Search all content" returnKeyType="search" onSubmitEditing={() => setQuery(draft.trim())} />
    <Action variant="primary" title="Search catalog" onPress={() => setQuery(draft.trim())} />
    {query.length < 2 ? <View style={s.panel}><Text style={s.muted}>Enter at least two characters, or start with a favourite.</Text><View style={s.row}>{['Taj Mahal', 'Dosa', 'Diwali'].map(q => <Action key={q} title={q} onPress={() => { setDraft(q); setQuery(q); }} />)}</View></View> : <>
      <QueryFeedback loading={result.loading} error={result.error} retry={result.refetch} empty={!count ? `No matches for “${query}”. Try another spelling or a broader word.` : undefined} />
      {!result.loading && !result.error && !!places.length && <>
        <Text accessibilityRole="header" style={s.heading}>Places · {places.length}</Text>
        <View style={s.row}>{places.map((place) => <View key={place.id} style={{ flexGrow: 1, flexBasis: 240, maxWidth: 420, minWidth: 0 }}>
          <PlacePreviewCard place={{ ...place, images: place.images ?? [] }} />
        </View>)}</View>
      </>}
      {!result.loading && !result.error && groups.map(group => group.items.length ? <View key={group.label} style={{gap:12}}><Text style={s.heading}>{group.label} · {group.items.length}</Text>{group.items.map(item => {
        const image = 'imageUrl' in item ? item.imageUrl : null;
        return <PressableScale key={item.id} accessibilityRole="button" accessibilityLabel={`Open ${item.name}`} onPress={() => router.push(`${group.route}${item.id}` as never)} style={s.panel}><View style={s.row}>{image ? <Image source={{uri:image}} style={{width:74,height:74,borderRadius:12}} /> : null}<View style={{flex:1,gap:8}}><Text style={s.heading}>{item.name}</Text><Text style={s.tag}>{group.label.toUpperCase()} →</Text></View></View></PressableScale>;
      })}</View> : null)}
    </>}
  </JourneyScreen>;
}
