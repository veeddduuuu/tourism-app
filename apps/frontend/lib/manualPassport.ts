import type { JournalStorage } from './journal';
export const PASSPORT_KEY = 'aaroh.manual-passport.v1';
export interface ManualVisit { id: string; name: string; region: string; recordedAt: string; method: 'manual' }
export function readManualPassport(storage: JournalStorage): ManualVisit[] {
  const raw = storage.getItem(PASSPORT_KEY);
  if (raw === null) return [];
  try {
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data) || data.length > 500 || !data.every(v => v && typeof v.id === 'string' && /^[a-f0-9-]{36}$/i.test(v.id) && typeof v.name === 'string' && v.name.trim().length > 0 && v.name.length <= 200 && typeof v.region === 'string' && v.region.trim().length > 0 && v.region.length <= 120 && v.method === 'manual' && typeof v.recordedAt === 'string' && Number.isFinite(Date.parse(v.recordedAt))) || new Set(data.map(v=>v.id)).size !== data.length) throw new Error();
    return data;
  } catch { throw new Error('Your manual Passport could not be read. Existing data is preserved.'); }
}
export function updateManualPassport(storage: JournalStorage, place: Pick<ManualVisit,'id'|'name'|'region'>, remove = false) {
  const current = readManualPassport(storage);
  const next: ManualVisit[] = remove ? current.filter(v=>v.id!==place.id) : current.some(v=>v.id===place.id) ? current : [...current,{...place,method:'manual',recordedAt:new Date().toISOString()}];
  if (next.length > 500) throw new Error('Your manual Passport holds up to 500 places.');
  // Validate before writing as well as on read.
  readManualPassport({getItem:()=>JSON.stringify(next),setItem:()=>{}});
  storage.setItem(PASSPORT_KEY,JSON.stringify(next)); return next;
}
