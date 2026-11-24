export const JOURNAL_KEY = 'aaroh.journal.v1';
export const JOURNAL_LIMIT = 50;
export interface JournalPhoto { dataUrl: string; caption: string }
export interface JournalTrip { id: string; destination: string; startDate: string; endDate: string }
export interface JournalEntry { id: string; place: string; date: string; note: string; updatedAt: string; photos?: JournalPhoto[]; trip?: JournalTrip; narrative?: string }
function validPhotos(value: unknown): boolean {
  return value === undefined || (Array.isArray(value) && value.length <= 3 && value.every(p => p && typeof p.dataUrl === 'string' && p.dataUrl.length <= 400000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(p.dataUrl) && typeof p.caption === 'string' && p.caption.length <= 200));
}
export function generateJournalNarrative(entry: Pick<JournalEntry, 'note' | 'trip' | 'place' | 'date'>): string {
  if (!entry.trip) throw new Error('Select a trip first.');
  return `My selected trip plan was for ${entry.trip.destination}, ${entry.trip.startDate} to ${entry.trip.endDate}. On ${entry.date}, I recorded this memory from ${entry.place}: “${entry.note}”`;
}
export interface JournalStorage { getItem(key: string): string | null; setItem(key: string, value: string): void }
export function validJournalDate(date: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date)) && new Date(date).toISOString().slice(0, 10) === date;
}
function validEntry(value: unknown): value is JournalEntry {
  if (!value || typeof value !== 'object') return false;
  const e = value as JournalEntry;
  return typeof e.id === 'string' && e.id.length > 0 && e.id.length <= 100 &&
    typeof e.place === 'string' && e.place.trim().length > 0 && e.place.length <= 120 &&
    typeof e.note === 'string' && e.note.trim().length > 0 && e.note.length <= 5000 &&
    typeof e.date === 'string' && validJournalDate(e.date) &&
    typeof e.updatedAt === 'string' && Number.isFinite(Date.parse(e.updatedAt)) && validPhotos(e.photos) &&
    (e.trip === undefined || (!!e.trip && typeof e.trip.id === 'string' && e.trip.id.length <= 100 && typeof e.trip.destination === 'string' && e.trip.destination.length <= 120 && validJournalDate(e.trip.startDate) && validJournalDate(e.trip.endDate))) &&
    (e.narrative === undefined || (typeof e.narrative === 'string' && e.narrative.length <= 6000));
}
export function readJournal(storage: JournalStorage): JournalEntry[] {
  const raw = storage.getItem(JOURNAL_KEY);
  if (raw === null) return [];
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value) || value.length > JOURNAL_LIMIT || !value.every(validEntry) || new Set(value.map(e => e.id)).size !== value.length) throw new Error();
    return value;
  } catch { throw new Error('Saved notes could not be read. Existing data has been preserved.'); }
}
// Read before each write so a mounted screen does not overwrite notes saved in another tab.
export function saveJournalEntry(storage: JournalStorage, entry: JournalEntry): JournalEntry[] {
  if (!validEntry(entry)) throw new Error('Enter a location, a valid date (YYYY-MM-DD), and a memory.');
  const entries = readJournal(storage);
  const next = [entry, ...entries.filter(e => e.id !== entry.id)];
  if (next.length > JOURNAL_LIMIT) throw new Error('This browser holds up to 50 notes. Remove a note before adding another.');
  try { storage.setItem(JOURNAL_KEY, JSON.stringify(next)); } catch { throw new Error('Storage full or unavailable. Your previous saved notes are unchanged; keep your draft and remove a photo or copy a backup.'); }
  return next;
}
export function deleteJournalEntry(storage: JournalStorage, id: string): JournalEntry[] {
  const next = readJournal(storage).filter(e => e.id !== id);
  try { storage.setItem(JOURNAL_KEY, JSON.stringify(next)); } catch { throw new Error('Storage full or unavailable. Your previous saved notes are unchanged; keep your draft and remove a photo or copy a backup.'); }
  return next;
}
export function journalText(entry: Pick<JournalEntry, 'place' | 'date' | 'note'>): string {
  return `A memory from ${entry.place}\n${entry.date}\n\n${entry.note}\n\nWritten by me · Shared with Aaroh`;
}
