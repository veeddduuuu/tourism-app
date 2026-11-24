// Read-only runtime checks. No account creation, persistence, inference or booking.
import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
const base=process.env.DEMO_API_URL??'http://localhost:3001';
const checks=[];
async function get(path,status=200){
 const response=await fetch(base+path,{signal:AbortSignal.timeout(25000)});
 assert.equal(response.status,status,`${path}: HTTP ${response.status}`);
 const data=await response.json();
 checks.push({path,status:response.status,passed:true});return data;
}
try{
 const [health,stats,states,places,foods,festivals,history,search]=await Promise.all([
  get('/health'),get('/api/catalog/stats'),get('/api/catalog/states'),get('/api/places?limit=2'),get('/api/foods?limit=50'),get('/api/festivals?limit=2'),get('/api/history?limit=2'),get('/api/search?q=Taj%20Mahal')
 ]);
 assert.equal(health.status,'ok');assert.equal(stats.counts.places,places.total);
 assert.equal(stats.counts.states,states.data.length);assert.ok(places.data.length);assert.ok(search.results.places.some(p=>/taj mahal/i.test(p.name)));
 const details=await Promise.all([
  get(`/api/places/${places.data[0].id}`),get(`/api/foods/${foods.data[0].id}`),get(`/api/festivals/${festivals.data[0].id}`),get(`/api/history/${history.data[0].id}`),
  get('/api/search?q=Diwali'),get('/api/search?q=Dosa'),get('/api/search?q=zzzznonexistentzzzz'),
  get('/api/places?state=Rajasthan&limit=2'),get('/api/history?period=modern&limit=50'),
  get('/api/places?page=1.5',400),get('/api/places/not-a-uuid',400),get('/api/foods/not-a-uuid',400),get('/api/search?q=x',400),get('/api/weather?lat=999&lng=77',400),
  get('/api/trips',401),get('/api/passport',401),get('/api/translation/phrases',401),get('/api/auth/session'),
  get(`/api/places?ids=${places.data.map(p=>p.id).join(',')}&limit=40`),get('/api/translation/capabilities?source=en&target=hi'),
 ]);
 assert.equal(details[0].id,places.data[0].id);assert.ok(details[4].results.festivals.length);assert.ok(details[5].results.foods.length);
 assert.ok(Object.values(details[6].results).every(rows=>rows.length===0));assert.ok(details[7].data.every(p=>p.stateName==='Rajasthan'));
 assert.ok(details[8].data.every(e=>['british','modern'].includes(e.era)));assert.equal(details[18].data.length,2);
 assert.equal(typeof details[19].supported,'boolean');
 const pack=await get('/api/catalog/pack?state=Rajasthan');
 assert.equal(pack.version,1);assert.equal(pack.region.name,'Rajasthan');assert.ok(pack.places.length>0);
 assert.ok(pack.places.every(p=>typeof p.title==='string'&&(p.source===null||typeof p.source==='string')));
 const packQuality={region:pack.region.name,places:pack.places.length,placesMissingSource:pack.places.filter(p=>!p.source).length,foods:pack.foods.length,festivals:pack.festivals.length,linkedHistory:pack.history.length};
 await get('/api/catalog/pack?state=UnknownRegion',404);
 await get('/api/catalog/pack',400);
 const recipeCandidates=[];
 for(const food of foods.data.slice(0,12)){
   const detail=await get(`/api/foods/${food.id}`);
   if(detail.recipe?.ingredients?.length&&detail.recipe?.steps?.length)recipeCandidates.push({id:food.id,name:food.name});
 }
 const report={checkedAt:new Date().toISOString(),base,passed:checks.length,counts:stats.counts,recipeCandidates,packQuality,capability:details[19],checks};
 await writeFile('project-tracking/evidence/api-smoke.json',JSON.stringify(report,null,2));
 console.log(`PASS ${checks.length} read-only API checks. Counts: ${JSON.stringify(stats.counts)}. Recipe candidates: ${recipeCandidates.map(p=>p.name).join(', ')||'none in sampled first 12 foods'}.`);
}catch(error){console.error(error);process.exitCode=1;}
