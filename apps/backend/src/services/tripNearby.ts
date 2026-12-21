import { VectorTile } from '@mapbox/vector-tile';
import Pbf from 'pbf';
import { distanceKm, NEARBY_CATEGORIES, NEARBY_RADIUS_KM, validCoordinates } from '@aaroh/shared';
import type { Coordinates, NearbyCategory, NearbyServices } from '@aaroh/shared';

const SOURCE = 'https://tiles.openfreemap.org/planet';
const ZOOM = 14;
const SCALE = 2 ** ZOOM;
const TILE_LIFETIME = 30 * 60_000;
const TILE_CACHE_LIMIT = 192;
const LABELS: Record<NearbyCategory, string> = {
  hospital: 'Hospital', bank: 'Bank', atm: 'ATM', fuel: 'Petrol station',
  pharmacy: 'Pharmacy', police: 'Police station', transit: 'Transit station',
};
interface Tile { x: number; y: number }
interface Facility extends Coordinates { id: string; name: string; category: NearbyCategory }
const tiles = new Map<string, { expires: number; read: Promise<Facility[]> }>();
let tileSource: { expires: number; read: Promise<string> } | undefined;

export function tilesAround({ lat, lng }: Coordinates): Tile[] {
  // Cover a conservative bounding box, then check the true distance to each pin.
  const latitudeDelta = NEARBY_RADIUS_KM / 110;
  const longitudeDelta = latitudeDelta / Math.cos((Math.abs(lat) + latitudeDelta) * Math.PI / 180);
  const tileX = (degrees: number) => Math.floor((degrees + 180) / 360 * SCALE);
  const tileY = (degrees: number) => Math.floor((1 - Math.asinh(Math.tan(degrees * Math.PI / 180)) / Math.PI) * SCALE / 2);
  const left = tileX(lng - longitudeDelta);
  const right = tileX(lng + longitudeDelta);
  const top = tileY(lat + latitudeDelta);
  const bottom = tileY(lat - latitudeDelta);
  if (top < 0 || bottom >= SCALE || (right - left + 1) * (bottom - top + 1) > 64) {
    throw new Error('Location outside nearby search coverage');
  }
  const result: Tile[] = [];
  for (let x = left; x <= right; x++) {
    for (let y = top; y <= bottom; y++) result.push({ x: (x + SCALE) % SCALE, y });
  }
  return result;
}

export function nearestFacilities(candidates: Facility[], origin: Coordinates, category: NearbyCategory): NearbyServices {
  const seen = new Set<string>();
  const items = candidates.flatMap(({ id, name, lat, lng, category: kind }) => {
    if (kind !== category || !validCoordinates({ lat, lng }) || seen.has(id)) return [];
    const distance = distanceKm(origin, { lat, lng });
    if (distance > NEARBY_RADIUS_KM) return [];
    seen.add(id);
    return [{ id, name, lat, lng, distanceKm: distance, address: null }];
  }).sort((a, b) => a.distanceKm - b.distanceKm || a.id.localeCompare(b.id));
  return { items: items.slice(0, 12), radiusKm: NEARBY_RADIUS_KM, source: 'openstreetmap' };
}

function getSource() {
  if (tileSource && tileSource.expires > Date.now()) return tileSource.read;
  const read = (async () => {
    const response = await fetch(SOURCE, { signal: AbortSignal.timeout(4000) });
    if (!response.ok) throw new Error('Tile metadata unavailable');
    const data = await response.json() as { tiles?: string[]; maxzoom?: number };
    const template = data.tiles?.[0];
    if (data.maxzoom !== ZOOM || !template ||
        !/^https:\/\/tiles\.openfreemap\.org\/planet\/[\w-]+\/\{z\}\/\{x\}\/\{y\}\.pbf$/.test(template)) {
      throw new Error('Unexpected tile source');
    }
    return template;
  })();
  tileSource = { expires: Date.now() + TILE_LIFETIME, read };
  void read.catch(() => { if (tileSource?.read === read) tileSource = undefined; });
  return read;
}

function readTile(template: string, { x, y }: Tile) {
  const url = template.replace('{z}', String(ZOOM)).replace('{x}', String(x)).replace('{y}', String(y));
  const cached = tiles.get(url);
  if (cached && cached.expires > Date.now()) return cached.read;
  const read = (async () => {
    const response = await fetch(url, { signal: AbortSignal.timeout(6500) });
    if (!response.ok) throw new Error('Service map unavailable');
    const tile = new VectorTile(new Pbf(new Uint8Array(await response.arrayBuffer())));
    const layer = tile.layers.poi;
    const facilities: Facility[] = [];
    for (let index = 0; layer && index < layer.length; index++) {
      const feature = layer.feature(index);
      const properties = feature.properties;
      const tag = properties.subclass ?? properties.class;
      const category = ['station', 'halt', 'bus_station', 'subway_entrance', 'railway_station'].includes(String(tag))
        ? 'transit'
        : NEARBY_CATEGORIES.find(kind => kind === tag);
      if (!category) continue;
      const geometry = feature.toGeoJSON(x, y, ZOOM).geometry;
      if (geometry.type !== 'Point') continue;
      const [lng, lat] = geometry.coordinates;
      if (!validCoordinates({ lat, lng })) continue;
      const name = [properties.name_en, properties.name, properties.name_int]
        .find((value): value is string => typeof value === 'string' && !!value.trim())?.trim().slice(0, 160) || LABELS[category];
      const id = `${category}:${feature.id ?? `${lat.toFixed(5)},${lng.toFixed(5)}`}`;
      facilities.push({ id, name, lat, lng, category });
    }
    return facilities;
  })();
  tiles.delete(url);
  tiles.set(url, { expires: Date.now() + TILE_LIFETIME, read });
  if (tiles.size > TILE_CACHE_LIMIT) {
    const oldest = tiles.keys().next().value;
    if (oldest) tiles.delete(oldest);
  }
  void read.catch(() => { if (tiles.get(url)?.read === read) tiles.delete(url); });
  return read;
}

export async function searchNearbyServices(origin: Coordinates, category: NearbyCategory, signal: AbortSignal) {
  if (Math.abs(origin.lat) > 66) throw new Error('Location outside nearby search coverage');
  const covered = tilesAround(origin);
  const template = await getSource();
  const candidates: Facility[][] = [];
  for (let offset = 0; offset < covered.length; offset += 12) {
    signal.throwIfAborted();
    const batch = covered.slice(offset, offset + 12).map((tile) => readTile(template, tile));
    candidates.push(...await Promise.all(batch));
  }
  return nearestFacilities(candidates.flat(), origin, category);
}
