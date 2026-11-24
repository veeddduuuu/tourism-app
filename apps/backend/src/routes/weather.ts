import { Router } from 'express';
import { z } from 'zod';
import { loadForecast } from '../services/forecast';
const router=Router();
const query=z.object({lat:z.coerce.number().finite().min(6).max(38),lng:z.coerce.number().finite().min(68).max(98)});
const cache=new Map<string,{expires:number;data:Awaited<ReturnType<typeof loadForecast>>}>();
router.get('/',async(req,res,next)=>{
  const parsed=query.safeParse(req.query);
  if (!parsed.success) {next(parsed.error);return;}
  const {lat,lng}=parsed.data;
  const key=`${lat.toFixed(3)},${lng.toFixed(3)}`;
  const saved=cache.get(key);
  if(saved && saved.expires>Date.now()){res.json({...saved.data,cached:true});return;}
  try {
    const data=await loadForecast(lat,lng);
    if(cache.size>=200) cache.delete(cache.keys().next().value!);
    cache.set(key,{expires:Date.now()+300_000,data});
    res.json({...data,cached:false});
  } catch {
    res.status(503).json({error:'The weather provider is unavailable. Please try again shortly.',code:'weather_unavailable'});
  }
});
export default router;
