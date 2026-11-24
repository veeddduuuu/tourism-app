import React from 'react';
import { Image, Linking, Text, View } from 'react-native';
import JourneyScreen, { Action, journeyStyles as s } from '../components/common/JourneyScreen';
import { CURATED_MEDIA, HISTORIC_TAJ } from '../constants/curatedMedia';

export default function CreditsScreen() {
  return <JourneyScreen title="The people behind the photographs" intro="Every featured editorial photograph links to its creator, source file and reuse license. Other catalog images are supplied by their original catalog sources and need individual review before wider publication.">
    <View style={s.row}>{[...CURATED_MEDIA, HISTORIC_TAJ].map(media => <View key={media.id} style={[s.panel,{flexBasis:290,flexGrow:1,maxWidth:510}]}>
      <Image source={media.image} style={{height:190,width:'100%',borderRadius:14}} resizeMode="cover" />
      <Text style={s.tag}>{media.state.toUpperCase()}</Text><Text style={s.heading}>{media.place}</Text>
      <Text style={s.muted}>Photograph: {media.author} · {media.license}</Text>
      <View style={s.row}><Action title="View source ↗" onPress={() => { void Linking.openURL(media.sourceUrl); }} /><Action title="Read license ↗" onPress={() => { void Linking.openURL(media.licenseUrl); }} /></View>
    </View>)}</View>
    <Text style={s.muted}>Images are used at thumbnail resolution. UI cropping and dark overlays are display treatments. A historic image and a modern image of the Taj Mahal were taken from different viewpoints; they are not aligned reconstructions.</Text>
  </JourneyScreen>;
}
