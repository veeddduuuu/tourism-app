import React,{useState} from 'react';
import {Text,View} from 'react-native';
import {router,useLocalSearchParams} from 'expo-router';
import JourneyScreen,{Action,useJourneyStyles} from '../../components/common/JourneyScreen';
import PressableScale from '../../components/common/PressableScale';
import {SHOWCASE} from '../../constants/showcase';
import GarmentIllustration from '../../components/previews/GarmentIllustration';
import { TextInput } from '../../components/common/EditorialControls';
import Suvidha from '../../components/previews/Suvidha';
import TravelJournal from '../../components/previews/TravelJournal';
const GARMENTS=[
 {name:'Banarasi Saree',region:'Uttar Pradesh',fabric:'Silk and zari',detail:'Banarasi weaving is associated with Varanasi and rich brocade traditions.'},
 {name:'Kanjeevaram Saree',region:'Tamil Nadu',fabric:'Silk',detail:'Kanchipuram silk sarees are known for contrasting borders and lustrous woven silk.'},
 {name:'Bandhani',region:'Gujarat / Rajasthan',fabric:'Cotton or silk',detail:'Bandhani is a resist tie-dye technique using many small tied points.'},
 {name:'Mekhela Chador',region:'Assam',fabric:'Silk or cotton',detail:'A two-piece draped ensemble associated with Assamese textile traditions.'},
 {name:'Kurta',region:'Across India',fabric:'Cotton, linen or silk',detail:'A versatile tunic worn in many regional styles and occasions.'},
 {name:'Sherwani',region:'North India',fabric:'Brocade or silk',detail:'A long tailored coat often chosen for formal and wedding occasions.'},
 {name:'Dhoti',region:'Across India',fabric:'Cotton or silk',detail:'An unstitched draped garment with many regional tying traditions.'},
 {name:'Lehenga Choli',region:'Rajasthan / across India',fabric:'Embroidered textiles',detail:'A skirt, blouse and drape ensemble with diverse regional embroidery and festive styles.'},
 {name:'Angarkha',region:'Rajasthan',fabric:'Cotton or silk',detail:'A wrap-style upper garment with varied regional cuts and fastenings.'},
 {name:'Lungi',region:'South India / Bengal',fabric:'Cotton',detail:'A wrapped lower garment worn in many local everyday traditions.'},
 {name:'Turban / Pagri',region:'Punjab / Rajasthan',fabric:'Woven cloth',detail:'Head wraps have distinct regional, cultural and religious meanings; tying traditions vary.'},
 {name:'Phulkari Dupatta',region:'Punjab',fabric:'Embroidered cloth',detail:'Phulkari is associated with floral embroidery and Punjabi textile heritage.'},
];
function WardrobePreview(){
 const [city, setCity] = useState('');
 const s=useJourneyStyles();
 const [garment,setGarment]=useState(0);const [colour,setColour]=useState('#BE3D37');const [size,setSize]=useState('M');const [pattern,setPattern]=useState<'zari'|'phulkari'|'plain'>('zari');const g=GARMENTS[garment];
 return <View style={s.panel}><Text style={s.tag}>STATIC STYLE PREVIEW · NO 3D OR CAMERA EFFECT</Text><View style={s.row}>{GARMENTS.map((item,i)=><Action key={item.name} title={`${i===garment?'✓ ':''}${item.name}`} onPress={()=>setGarment(i)}/>)}</View>
 <View style={{padding:18,borderRadius:18,backgroundColor:'#12141E',alignItems:'center',width:'100%',maxWidth:620,alignSelf:'center'}}>
 <GarmentIllustration name={g.name} colour={colour} pattern={pattern}/>
 <Text style={s.heading}>{g.name}</Text><Text style={s.muted}>{g.region} · {g.fabric} · Concept size: {size}</Text></View>
 <Text style={s.muted}>{g.detail}</Text><Text style={s.muted}>Code-drawn flat garment silhouette; this is an educational illustration, not a product photo, cloth simulation, fit estimate or 3D model. Sizes are concept selections only.</Text>
 <View style={s.row}>{['#BE3D37','#235F52','#283D80','#8C407C'].map((c,i)=><PressableScale key={c} accessibilityRole="button" accessibilityLabel={`Choose ${['terracotta','forest','indigo','plum'][i]}`} accessibilityState={{selected:c===colour}} onPress={()=>setColour(c)} style={{width:48,height:48,borderRadius:24,backgroundColor:c,borderWidth:c===colour?3:1,borderColor:c===colour?'#FFF4DF':'#888'}}><Text style={{textAlign:'center',color:'white',paddingTop:11}}>{c===colour?'✓':''}</Text></PressableScale>)}</View>
 <Text style={s.tag}>DECORATIVE PATTERN</Text><View style={s.row}>{(['zari','phulkari','plain'] as const).map(v=><Action key={v} title={`${pattern===v?'✓ ':''}${v}`} onPress={()=>setPattern(v)}/>)}</View>
 <View style={s.row}>{['S','M','L','XL'].map(v=><Action key={v} title={`${size===v?'✓ ':''}${v}`} onPress={()=>setSize(v)}/>)}</View>
 <Text style={s.tag}>REGIONAL ILLUSTRATIONS</Text>
 <Text style={s.muted}>Enter a city to browse its outfits and request a separate AI illustration. Your colour and size choices stay here.</Text>
 <TextInput accessibilityLabel="City for regional outfits" value={city} onChangeText={setCity}
   style={[s.muted,{color:'#18234B',borderWidth:1,borderColor:'#B9DDD1',padding:12,borderRadius:12}]} />
 <Action title="Browse outfits by city" disabled={!city.trim()} onPress={()=>router.push({pathname:'/place-hub',params:{city:city.trim(),tab:'wear'}})} />
 <Text style={s.muted}>A live try-on will explain camera use and request permission when real pose tracking is available. This preview never opens the camera.</Text></View>;
}
export default function FeatureDetail(){
 const s=useJourneyStyles();
 const {id}=useLocalSearchParams<{id:string}>();const feature=SHOWCASE.find(item=>item.id===id);
 if(id==='suvidha')return <Suvidha/>;
 if(id==='safarnama')return <TravelJournal/>;
 if(!feature)return <JourneyScreen title="Find a feature" intro="This destination is not in the current roadmap."><Action title="Open Feature Showcase" onPress={()=>router.replace('/showcase' as never)}/></JourneyScreen>;
 return <JourneyScreen title={feature.title} intro={feature.description}>
 <View style={s.row}><Text style={s.tag}>{feature.status.toUpperCase()}</Text><Text style={s.muted}>{feature.phase==='Growth'?'Phase 2 / Growth':'Phase 1 / Core'} · {feature.source}</Text></View>
 {(id==='wardrobe'||id==='try-on')?<WardrobePreview/>:null}
 <View style={s.panel}><Text style={s.heading}>Why it belongs in your journey</Text>{feature.benefits.map(benefit=><Text key={benefit} style={s.muted}>• {benefit}</Text>)}</View>
 <View style={[s.panel,{borderColor:'#5A422C'}]}><Text style={s.tag}>CURRENT LIMITS & WHAT COMES NEXT</Text><Text style={s.muted}>{feature.needs}</Text></View>
 {feature.route?<Action title={`Open ${feature.title}`} onPress={()=>router.push(feature.route as never)}/>:<Action title="Explore places while this develops" onPress={()=>router.push('/states' as never)}/>}
 <Action title="View all features & roadmap" onPress={()=>router.push('/showcase' as never)}/>
 </JourneyScreen>;
}
