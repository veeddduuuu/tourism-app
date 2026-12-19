import {test} from 'node:test';
import assert from 'node:assert/strict';
import {addPack,decodePacks,OFFLINE_COVERAGE,packStats,recipeLines,type OfflinePack} from './offlinePacks';
function pack(id:string):OfflinePack{return {version:1,downloadedAt:'2026-11-05T00:00:00Z',truncated:false,note:'Test fixture',region:{id,name:id,capital:null,description:null,language:null,bestSeason:null,source:null},places:[{id:'p',title:'Test place',description:'Text',source:'Test fixture'}],foods:[],festivals:[],history:[]};}
test('snapshot serialization round trips content and timestamps',()=>{
 const fixture=pack('region1');assert.deepEqual(decodePacks(JSON.stringify([fixture])),[fixture]);assert.deepEqual(decodePacks(null),[]);
});
test('refresh replaces the same region without consuming another slot',()=>{
 const first=pack('one');const fresh={...first,downloadedAt:'2026-11-06T00:00:00Z'};
 assert.deepEqual(addPack([first],fresh),[fresh]);assert.equal(first.downloadedAt,'2026-11-05T00:00:00Z');
});
test('sixth download and unsupported/corrupt stored formats are rejected without mutating the old list',()=>{
 const existing=['a','b','c','d','e'].map(pack);
 assert.throws(()=>addPack(existing,pack('f')));assert.equal(existing.length,5);
 assert.throws(()=>decodePacks('{broken'));
 assert.throws(()=>decodePacks(JSON.stringify([{...pack('a'),version:2}])));
 assert.throws(()=>decodePacks(JSON.stringify([{...pack('a'),places:[{id:1,title:'Bad'}]}])));
});
test('offline recipes retain actual quantities and instructions, ignoring malformed entries',()=>{
 assert.deepEqual(recipeLines([{name:'rice',qty:2,unit:'cups'},null,{}],'ingredients'),['2 cups rice']);
 assert.deepEqual(recipeLines([{step_no:1,instruction:'Wash the rice.'},'Cook until tender.'],'steps'),['Wash the rice.','Cook until tender.']);
 assert.deepEqual(recipeLines(null,'steps'),[]);
});
test('offline pack stats and coverage statements stay accurate',()=>{
 const fixture=pack('region1');
 const stats=packStats(fixture);
 assert.equal(stats.totalEntries,1);
 assert.ok(stats.approxBytes>100);
 assert.match(stats.sizeLabel,/^\d+ KB$/);
 assert.ok(OFFLINE_COVERAGE.included.length>=3);
 assert.ok(OFFLINE_COVERAGE.excluded.length>=3);
});
