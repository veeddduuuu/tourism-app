import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { readDevice, writeDevice } from './deviceStorage';
import { deleteJournalEntry, JOURNAL_KEY, readJournal, saveJournalEntry, type JournalEntry, type JournalStorage } from './journal';
import { PASSPORT_KEY, readManualPassport, updateManualPassport, type ManualVisit } from './manualPassport';

let pending = Promise.resolve<unknown>(undefined);
function serialize<T>(operation: () => Promise<T>) {
  const result = pending.then(operation);
  pending = result.catch(() => {});
  return result;
}

function snapshot(raw: string | null, write = (_key: string, _value: string) => {}): JournalStorage {
  return { getItem: () => raw, setItem: write };
}

const JOURNAL_INDEX = `${JOURNAL_KEY}.index`;
const journalItem = (id: string) => `${JOURNAL_KEY}.entry.${id}`;

async function readNativeJournal() {
  const index: unknown = JSON.parse(await AsyncStorage.getItem(JOURNAL_INDEX) ?? '[]');
  if (!Array.isArray(index) || !index.every((id) => typeof id === 'string' && id.length <= 100)) {
    throw new Error('Saved notes could not be read. Existing data has been preserved.');
  }
  const rows = await AsyncStorage.multiGet(index.map(journalItem));
  const data = rows.map(([, value]) => JSON.parse(value ?? 'null'));
  return readJournal(snapshot(JSON.stringify(data)));
}

export function loadMemories() {
  return serialize(async () => Platform.OS === 'web' ? readJournal(window.localStorage) : readNativeJournal());
}

export function saveMemory(entry: JournalEntry) {
  return serialize(async () => {
    if (Platform.OS === 'web') return saveJournalEntry(window.localStorage, entry);
    const current = await readNativeJournal();
    const next = saveJournalEntry(snapshot(JSON.stringify(current)), entry);
    await AsyncStorage.setItem(journalItem(entry.id), JSON.stringify(entry));
    if (!current.some(({ id }) => id === entry.id)) {
      try {
        await AsyncStorage.setItem(JOURNAL_INDEX, JSON.stringify(next.map(({ id }) => id)));
      } catch (cause) {
        await AsyncStorage.removeItem(journalItem(entry.id)).catch(() => {});
        throw cause;
      }
    }
    return next;
  });
}

export function removeMemory(id: string) {
  return serialize(async () => {
    if (Platform.OS === 'web') return deleteJournalEntry(window.localStorage, id);
    const current = await readNativeJournal();
    const next = deleteJournalEntry(snapshot(JSON.stringify(current)), id);
    await AsyncStorage.setItem(JOURNAL_INDEX, JSON.stringify(next.map((entry) => entry.id)));
    await AsyncStorage.removeItem(journalItem(id));
    return next;
  });
}

export function loadManualVisits() {
  return serialize(async () => readManualPassport(snapshot(await readDevice(PASSPORT_KEY))));
}

export function saveManualVisit(place: Pick<ManualVisit, 'id' | 'name' | 'region'>, remove = false, link?: NonNullable<ManualVisit['links']>[number]) {
  return serialize(async () => {
    let nextValue = '';
    const visits = updateManualPassport(snapshot(await readDevice(PASSPORT_KEY), (_, value) => { nextValue = value; }), place, remove, link);
    await writeDevice(PASSPORT_KEY, nextValue);
    return visits;
  });
}
