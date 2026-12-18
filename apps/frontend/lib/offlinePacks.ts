// Storage codec is independent of React so corruption, limits and versioning can be tested.
export interface OfflineEntry {
  id:string;title:string;description:string|null;source:string|null;
  ingredients?:unknown;steps?:unknown;traditions?:string|null;month?:number|null;year?:number|null;
}
export interface OfflinePack {
  version:1;downloadedAt:string;truncated:boolean;note:string;
  region:{id:string;name:string;description:string|null;capital:string|null;language:string|null;bestSeason:string|null;source:string|null};
  places:OfflineEntry[];foods:OfflineEntry[];festivals:OfflineEntry[];history:OfflineEntry[];
}
export const OFFLINE_STORAGE_KEY='aaroh.offline-packs.v1';
export const OFFLINE_PACK_LIMIT=5;
export const OFFLINE_COVERAGE = {
  included: [
    'Region overview, best season and language notes',
    'Up to 200 catalog places, regional foods (with ingredients and steps), festivals and historical entries per region',
    'Source attribution and snapshot download timestamp',
  ],
  excluded: [
    'Photos, videos and interactive maps',
    'Live seven-day weather forecasts and rain alternatives',
    'Nearby restaurant or stay listings, AI trip planning and account trips',
  ],
  persistence: 'Saved in this browser (up to 5 regions). Readable offline while Aaroh stays open; reopening Aaroh from a new tab requires a connection.',
} as const;
export function packStats(pack: OfflinePack): { totalEntries: number; approxBytes: number; sizeLabel: string } {
  const totalEntries = pack.places.length + pack.foods.length + pack.festivals.length + pack.history.length;
  const approxBytes = new TextEncoder().encode(JSON.stringify(pack)).length;
  const sizeLabel = approxBytes >= 1024 * 1024
    ? `${(approxBytes / (1024 * 1024)).toFixed(1)} MB`
    : `${Math.max(1, Math.round(approxBytes / 1024))} KB`;
  return { totalEntries, approxBytes, sizeLabel };
}
function isRecord(value:unknown):value is Record<string,unknown>{return value!==null&&typeof value==='object'&&!Array.isArray(value);}
export function validatePack(value:unknown):value is OfflinePack {
 if(!isRecord(value)||value.version!==1||typeof value.downloadedAt!=='string'||!Number.isFinite(Date.parse(value.downloadedAt))||typeof value.note!=='string'||typeof value.truncated!=='boolean'||!isRecord(value.region)||typeof value.region.id!=='string'||typeof value.region.name!=='string')return false;
 return ['places','foods','festivals','history'].every(key=>Array.isArray(value[key])&&value[key].length<=200&&value[key].every((item:unknown)=>isRecord(item)&&typeof item.id==='string'&&typeof item.title==='string'&&(item.description===null||typeof item.description==='string')&&(item.source===null||typeof item.source==='string')));
}
export function decodePacks(raw:string|null):OfflinePack[]{
 if(!raw)return [];
 const value:unknown=JSON.parse(raw);
 if(!Array.isArray(value)||value.length>OFFLINE_PACK_LIMIT||!value.every(validatePack))throw new Error('Saved pack data is not readable. It has not been changed.');
 return value;
}
export function addPack(existing:OfflinePack[],pack:OfflinePack):OfflinePack[]{
 if(!validatePack(pack))throw new Error('The downloaded snapshot has an unsupported format.');
 const next=[...existing.filter(item=>item.region.id!==pack.region.id),pack];
 if(next.length>OFFLINE_PACK_LIMIT)throw new Error('This demo stores up to five snapshots. Remove one before downloading another.');
 return next;
}
export function recipeLines(value:unknown,kind:'ingredients'|'steps'):string[]{
 if(!Array.isArray(value))return [];
 return value.flatMap(item=>{
  if(typeof item==='string')return item.trim()?[item]:[];
  if(!isRecord(item))return [];
  if(kind==='steps')return typeof item.instruction==='string'?[item.instruction]:typeof item.text==='string'?[item.text]:[];
  const name=typeof item.name==='string'?item.name:'';
  return name?[[typeof item.qty==='string'||typeof item.qty==='number'?String(item.qty):'',typeof item.unit==='string'?item.unit:'',name].filter(Boolean).join(' ')]:[];
 });
}
