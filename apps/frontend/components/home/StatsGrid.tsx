import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useApiQuery } from '../../hooks/useApiQuery';
import { getCatalogStats } from '../../services/endpoints/catalog';
import { Action } from '../common/JourneyScreen';
import { FONT_FAMILY } from '../../constants/typography';

export default function StatsGrid() {
  const { data, loading, error, refetch } = useApiQuery(getCatalogStats);
  const items = [
    { key: 'places', title: 'Places in catalog', target: 500, color: '#FFAA76' },
    { key: 'recipes', title: 'Recipes with steps', target: 300, color: '#81D9BC' },
    { key: 'history', title: 'History entries', target: 200, color: '#D8B976' },
    { key: 'states', title: 'States / territories', target: 28, color: '#C4B5FD' },
  ] as const;
  return <View style={styles.wrap}>
    <Text style={styles.caption}>EXPLORE THE CATALOG</Text><View style={styles.grid}>{items.map(item => <View key={item.key} style={styles.card}>
      <Text style={[styles.number, { color: item.color }]}>{loading ? '…' : error ? '—' : data?.counts[item.key] ?? '—'}</Text>
      <Text style={styles.title}>{item.title}</Text><Text style={styles.note}>Target: {item.target}+ · Expanding soon</Text>
    </View>)}</View>
    <Text style={styles.note}>Live record counts. Content completeness varies; foods without recipe steps are excluded from the recipe count.</Text>
    {error ? <Action title="Retry coverage counts" onPress={refetch} /> : null}
  </View>;
}
const styles = StyleSheet.create({
  wrap: { marginHorizontal:20, marginTop:24, gap:12 }, caption:{color:'#FFAA76',fontSize:11,letterSpacing:2,fontFamily:FONT_FAMILY.sansBold},
  grid:{flexDirection:'row',flexWrap:'wrap',gap:12},card:{flexGrow:1,flexBasis:200,padding:22,borderRadius:18,backgroundColor:'#17171D',borderWidth:1,borderColor:'#FFFFFF15'},
  number:{fontFamily:FONT_FAMILY.displayBold,fontSize:32},title:{color:'#FAF7F2',fontSize:15,marginTop:8},note:{color:'#A1A1AA',fontSize:12,lineHeight:19},
});
