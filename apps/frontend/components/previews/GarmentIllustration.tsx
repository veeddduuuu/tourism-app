import React from 'react';
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

type Pattern = 'zari' | 'phulkari' | 'plain';
export default function GarmentIllustration({name,colour,pattern,scale=1}:{scale?:number;name:string;colour:string;pattern:Pattern}){
 const lower=/saree|lehenga|mekhela|dhoti|lungi/i.test(name);
 const wrap=/turban|pagri|dupatta/i.test(name);
 return <Svg width="100%" height={270} viewBox="0 0 360 270" accessibilityLabel={`Illustrative flat silhouette for ${name}`}>
  <Defs><LinearGradient id="surface" x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor="#273145"/><Stop offset="1" stopColor="#11151F"/></LinearGradient><LinearGradient id="cloth" x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor={colour}/><Stop offset="1" stopColor="#28202D"/></LinearGradient></Defs>
  <Rect width="360" height="270" rx="18" fill="url(#surface)"/>
  <Circle cx="180" cy="120" r="96" fill="#D5A661" opacity={0.06}/>
  <Ellipse cx="180" cy="245" rx="100" ry="9" fill="#05070B" opacity={0.6}/>
  <G transform={`translate(180 135) scale(${scale}) translate(-180 -135)`}>
  {wrap ? <G>
   <Path d="M88 83 Q112 42 190 48 Q253 57 279 86 L268 111 Q230 88 194 92 Q137 85 94 122 Z" fill="url(#cloth)" stroke="#E9C37C" strokeWidth="4"/>
   <Path d="M99 110 Q144 72 251 97 M112 95 Q177 62 268 88 M134 75 Q196 71 259 104" stroke="#E9C37C" strokeWidth="3" fill="none" opacity={0.9}/>
   <Path d="M236 105 Q278 142 271 222 L238 217 Q251 156 214 117 Z" fill={colour} stroke="#E9C37C" strokeWidth="3"/>
  </G> : lower ? <G>
   <Path d="M140 42 Q180 35 220 42 L233 92 L218 120 L247 217 Q180 250 113 217 L142 120 L127 92 Z" fill="url(#cloth)" stroke="#E6B875" strokeWidth="3"/>
   <Path d="M139 45 L91 106 L108 127 L142 90 M221 45 L269 105 L252 127 L220 90" fill={colour} stroke="#E6B875" strokeWidth="3"/>
   <Path d="M149 119 Q180 131 211 119 M125 205 Q180 225 235 205" fill="none" stroke="#F4D8A1" strokeWidth="5" opacity={0.9}/>
   {/saree|mekhela/i.test(name)?<Path d="M205 48 Q250 100 216 223 L192 227 Q219 113 171 50 Z" fill="#E7C385" opacity={0.72}/>:null}
  </G> : <G>
   <Path d="M137 43 Q180 32 223 43 L235 84 L216 103 L230 218 Q180 239 130 218 L144 103 L125 84 Z" fill="url(#cloth)" stroke="#E6B875" strokeWidth="3"/>
   <Path d="M138 45 L92 108 L111 132 L147 88 M222 45 L268 108 L249 132 L213 88" fill={colour} stroke="#E6B875" strokeWidth="3"/>
   <Path d="M180 44 L180 211 M143 211 Q180 220 218 211" stroke="#EAC47C" strokeWidth="4"/>
   {[82,107,132,157,182].map(y=><Circle key={y} cx="188" cy={y} r="3" fill="#F8D995"/>)}
  </G>}
  {pattern==='zari' && wrap?<G opacity={0.8}>{[68,78,88].map(y=><Path key={y} d={`M130 ${y} Q180 ${y-22} 235 ${y}`} stroke="#F7D489" strokeWidth="2"/>)}</G>:null}
  {pattern==='zari' && !wrap?<G opacity={0.8}>{[154,166,194,206].map(x=><Path key={x} d={`M${x} 58 Q${x-10} 115 ${x} 205`} stroke="#F7D489" strokeWidth="1.4" fill="none"/>)}</G>:null}
  {pattern==='phulkari'?<G>{(wrap?[65,74,84]:[95,115,135,155,175,195]).map((y,i)=><G key={y}><Circle cx={155+(i%3)*25} cy={y} r="5" fill="#F3C879"/><Circle cx={155+(i%3)*25} cy={y} r="2" fill="#992E51"/></G>)}</G>:null}
  </G>
  <Path d="M45 240 H315" stroke="#E1B36E" strokeWidth="1" opacity={0.3}/>
 </Svg>;
}
