import { readDevice, writeDevice } from './deviceStorage';
import {
  readTrailsProgress,
  writeTrailsProgress,
  type StorageLike,
  type TrailsProgressMap,
} from './trails';

let pending = Promise.resolve<unknown>(undefined);

function serialize<T>(operation: () => Promise<T>): Promise<T> {
  const result = pending.then(operation);
  pending = result.catch(() => {});
  return result;
}

function snapshotStorage(
  raw: string | null,
  onWrite: (key: string, value: string) => void = () => {}
): StorageLike {
  return {
    getItem: () => raw,
    setItem: onWrite,
  };
}

export function loadTrailsProgress(): Promise<TrailsProgressMap> {
  return serialize(async () => {
    const raw = await readDevice('aaroh.trails-progress.v1');
    return readTrailsProgress(snapshotStorage(raw));
  });
}

export function persistTrailsProgress(
  updater: (current: TrailsProgressMap) => TrailsProgressMap
): Promise<TrailsProgressMap> {
  return serialize(async () => {
    const raw = await readDevice('aaroh.trails-progress.v1');
    const current = readTrailsProgress(snapshotStorage(raw));
    const next = updater(current);
    let nextValue = '';
    writeTrailsProgress(
      snapshotStorage(raw, (_key, value) => {
        nextValue = value;
      }),
      next
    );
    await writeDevice('aaroh.trails-progress.v1', nextValue);
    return next;
  });
}
