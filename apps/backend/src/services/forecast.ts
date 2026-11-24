import { z } from 'zod';

const optionalNumber = z.number().finite().nullable();
const forecastSchema = z.object({
  daily: z.object({ time: z.array(z.string()), temperature_2m_max: z.array(optionalNumber),
    temperature_2m_min: z.array(optionalNumber), precipitation_probability_max: z.array(optionalNumber),
    weather_code: z.array(optionalNumber) }),
  hourly: z.object({ time: z.array(z.string()), cloud_cover: z.array(optionalNumber) }),
});
export function weatherAdvice(cloud: number | null, rain: number | null, code: number | null) {
  if ((code !== null && [65,67,75,82,86,95,96,99].includes(code)) || (cloud !== null && cloud > 80 && rain !== null && rain >= 60))
    return { level: 'caution', title: 'Consider flexible plans', advice: 'Rain or storm conditions are forecast. Check local official advisories and consider indoor alternatives.' };
  if (cloud === null) return { level: 'unknown', title: 'Cloud data unavailable', advice: 'Check the latest local forecast before travelling.' };
  if (cloud < 20) return { level: 'clear', title: 'Mostly clear skies', advice: 'Plan shade, drinking water and sun protection for outdoor visits.' };
  if (cloud <= 50) return { level: 'mixed', title: 'Some cloud cover', advice: 'Keep a light layer handy and check the forecast again before leaving.' };
  return { level: 'overcast', title: 'Cloudy conditions', advice: 'Carry rain protection if precipitation is forecast. Cloud cover alone does not mean rain.' };
}

// Strictly forecast data: never fill provider gaps with invented zero values.
export function normalizeForecast(raw: unknown) {
  const data=forecastSchema.parse(raw);
  const daily=data.daily;
  if (!daily.time.length || [daily.temperature_2m_max,daily.temperature_2m_min,daily.precipitation_probability_max,daily.weather_code].some(a=>a.length!==daily.time.length)
      || data.hourly.time.length!==data.hourly.cloud_cover.length) throw new Error('Incomplete forecast payload');
  return daily.time.map((date,i)=>{
    const clouds=data.hourly.time.flatMap((time,j)=>time.startsWith(date) && data.hourly.cloud_cover[j] !== null ? [data.hourly.cloud_cover[j] as number] : []);
    const cloudCover=clouds.length ? Math.round(clouds.reduce((a,b)=>a+b,0)/clouds.length) : null;
    const rain=daily.precipitation_probability_max[i];
    const code=daily.weather_code[i];
    return {date,highC:daily.temperature_2m_max[i],lowC:daily.temperature_2m_min[i],rainChance:rain,cloudCover,weatherCode:code,...weatherAdvice(cloudCover,rain,code)};
  });
}
export async function loadForecast(lat: number,lng: number) {
  const params=new URLSearchParams({latitude:String(lat),longitude:String(lng),daily:'temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code',hourly:'cloud_cover',forecast_days:'7',timezone:'Asia/Kolkata'});
  const response=await fetch(`https://api.open-meteo.com/v1/forecast?${params}`,{signal:AbortSignal.timeout(12_000)});
  if (!response.ok) throw new Error(`Weather provider returned ${response.status}`);
  return {days:normalizeForecast(await response.json()),source:'Open-Meteo',sourceUrl:'https://open-meteo.com/',fetchedAt:new Date().toISOString(),timezone:'Asia/Kolkata',coordinates:{lat,lng}};
}
