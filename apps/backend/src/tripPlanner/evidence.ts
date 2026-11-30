import type { SafetyReport, WeatherReport } from './types';
import type { WeatherToolResult } from './tools/weatherOpenMeteo';
import type { SafetyNewsResult } from './tools/safetyIndiaNews';

/** Provider attribution is determined by actual tool evidence, never by the model. */
export function mergeWeatherEvidence(result:WeatherReport, tool:WeatherToolResult|null):WeatherReport {
  if(!tool?.ok||!tool.place)return {...result,source:'llm',daily:[],resolved_place:result.resolved_place||'',summary:`Seasonal / AI estimate, not a live forecast. ${result.summary}`};
  const place=tool.place;
  const resolved=[place.name,place.admin1,place.country].filter(Boolean).join(', ');
  if(tool.mode==='forecast'&&tool.daily.length){
    const notes=new Map(result.daily.map(d=>[d.date,d.notes]));
    return {...result,source:'open-meteo',resolved_place:resolved,daily:tool.daily.map(d=>({date:d.date,condition:d.condition,high_c:d.high_c,low_c:d.low_c,precipitation_chance:d.precipitation_chance,notes:notes.get(d.date)??''}))};
  }
  return {...result,source:'seasonal',daily:[],resolved_place:resolved,summary:`Seasonal / AI estimate, not a live forecast. ${result.summary}`};
}
export function mergeSafetyEvidence(result:SafetyReport,tool:SafetyNewsResult|null):SafetyReport {
  // Discard model-generated headlines, URLs and source claims, even when plausible.
  const headlines=tool?.ok?tool.headlines.slice(0,8).map(h=>({title:h.title,source:h.source,url:h.url,published_at:h.published_at})):[];
  const available=headlines.length>0;
  return {...result,headlines,risk_level:available?result.risk_level:'unknown',safe_to_visit:available?result.safe_to_visit:null,
    sources_note:available?'Headlines retrieved from NewsAPI; AI interpretation is not an official travel advisory.':'No live safety headlines were verified. AI context only; consult official local advisories.',
    summary:`AI safety context, not a verified safety clearance. ${result.summary}`};
}
