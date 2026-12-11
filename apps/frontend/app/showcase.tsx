import { EDITORIAL } from "../constants/colors";
import React, {useState} from 'react';
import { Text, View } from 'react-native';
import { TextInput } from "../components/common/EditorialControls";
import {router} from 'expo-router';
import JourneyScreen,{Action,journeyStyles as s} from '../components/common/JourneyScreen';
import PressableScale from '../components/common/PressableScale';
import {SHOWCASE} from '../constants/showcase';
export default function ShowcaseScreen(){
 const [query,setQuery]=useState('');const [phase,setPhase]=useState('All');
 const features=SHOWCASE.filter(f=>(phase==='All'||f.phase===phase)&&`${f.title} ${f.description} ${f.benefits.join(' ')} ${f.needs}`.toLowerCase().includes(query.toLowerCase()));
 return <JourneyScreen title="One India. A world to discover." intro="Explore the product today and the vision ahead. Each destination tells you what is available, what is a preview, and what still needs an integration.">
 <View style={s.panel}><Text style={s.tag}>THE DEMO, WITH NOTHING HIDDEN</Text><Text style={s.heading}>Culture first. Honest by design.</Text><Text style={s.muted}>Working means the full advertised journey has been verified. Preview Available means an interactive concept you can use. Integration Pending needs a provider or credentials. In Development and Coming Soon are unfinished capabilities.</Text><View style={s.row}><Action title="Explore the states" onPress={()=>router.push('/states' as never)}/><Action title="Search the catalog" onPress={()=>router.push('/search' as never)}/></View></View>
 <TextInput style={s.input} placeholder="Find AR, packing, recipes, safety…" placeholderTextColor={EDITORIAL.muted} accessibilityLabel="Filter showcase features" value={query} onChangeText={setQuery}/>
 <View style={s.row}>{['All','Core','Growth'].map(p=><Action key={p} title={`${phase===p?'✓ ':''}${p}`} onPress={()=>setPhase(p)}/>)}</View>
 <Text style={s.muted}>{features.length} feature destinations · Core features and Phase 2 growth concepts are tracked separately.</Text>
 <View style={s.row}>{features.map(f=><View key={f.id} style={{flexBasis:300,flexGrow:1,maxWidth:520}}><PressableScale style={[s.panel,{minHeight:240}]} accessibilityRole="button" accessibilityLabel={`Open ${f.title}, ${f.status}`} onPress={()=>router.push({pathname:'/feature/[id]',params:{id:f.id}} as never)}>
 <Text style={s.tag}>{f.label}</Text><Text style={s.heading}>{f.title}</Text><Text style={{color:f.status==='Preview Available'?'#81D9BC':'#EBC991',fontSize:13}}>{f.status} · {f.phase}</Text><Text style={s.muted}>{f.description}</Text><Text style={s.tag}>EXPLORE FEATURE →</Text></PressableScale></View>)}</View>
 {!features.length?<Text style={s.muted}>No features match. Try a broader word or choose All.</Text>:null}
 </JourneyScreen>;
}
