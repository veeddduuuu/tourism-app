import fs from 'fs';
import path from 'path';
import type {
  CatalogPlaceSummary,
  ResolvedTrailRoute,
  ResolvedTrailStop,
  TrailRoute,
  TrailStop,
  TrailTheme,
} from './types';
import { filterPublishableTrails, inspectTrailCompleteness } from './validator';

export interface TrailListItem {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  theme: TrailTheme;
  city: string;
  state: string;
  bestTime: string;
  distanceKm: number | null;
  estimatedDurationMin: number | null;
  stopCount: number;
  mappedStopCount: number;
  sourceCount: number;
  accessibilitySummary: string;
  optionalStamp: TrailRoute['optionalStamp'];
  completeness: ReturnType<typeof inspectTrailCompleteness>;
}

export interface TrailsFilter {
  theme?: TrailTheme;
  city?: string;
  state?: string;
  search?: string;
}

const DEFAULT_ROUTES_PATH = path.resolve(__dirname, '../../content/trails/routes.json');

let cachedTrails: TrailRoute[] | null = null;

export function loadPublishedTrails(routesPath = DEFAULT_ROUTES_PATH): TrailRoute[] {
  if (routesPath === DEFAULT_ROUTES_PATH && cachedTrails) return cachedTrails;
  const raw = JSON.parse(fs.readFileSync(routesPath, 'utf8')) as unknown;
  if (!Array.isArray(raw)) {
    throw new Error('Trails catalog file must contain a JSON array');
  }
  const { published } = filterPublishableTrails(raw);
  if (routesPath === DEFAULT_ROUTES_PATH) cachedTrails = published;
  return published;
}

export function clearTrailsCache() {
  cachedTrails = null;
}

function normalizeLabel(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

export function matchStopToCatalogPlace(
  stop: TrailStop,
  trailCity: string,
  catalogPlaces: CatalogPlaceSummary[]
): CatalogPlaceSummary | null {
  if (stop.catalogPlaceId) {
    const byId = catalogPlaces.find((p) => p.id === stop.catalogPlaceId);
    if (byId) return byId;
  }
  const targetNames = [stop.catalogPlaceName, stop.name]
    .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    .map(normalizeLabel);
  if (!targetNames.length) return null;

  const normalizedCity = normalizeLabel(trailCity);
  const cityScoped = catalogPlaces.filter(
    (p) => !p.cityName || normalizeLabel(p.cityName) === normalizedCity
  );
  const pool = cityScoped.length > 0 ? cityScoped : catalogPlaces;

  for (const candidate of targetNames) {
    const exact = pool.find((p) => normalizeLabel(p.name) === candidate);
    if (exact) return exact;
  }
  return null;
}

export function resolveTrailWithCatalog(
  trail: TrailRoute,
  catalogPlaces: CatalogPlaceSummary[] | null
): ResolvedTrailRoute {
  const places = catalogPlaces ?? [];
  const resolvedStops: ResolvedTrailStop[] = trail.stops.map((stop) => {
    const match = catalogPlaces ? matchStopToCatalogPlace(stop, trail.city, places) : null;
    if (!match) {
      return {
        ...stop,
        catalogLinked: false,
        catalogPlace: null,
      };
    }
    return {
      ...stop,
      catalogPlaceId: match.id,
      lat: stop.lat ?? match.lat,
      lng: stop.lng ?? match.lng,
      timings: stop.timings ?? match.timings,
      entryFee: stop.entryFee ?? match.entryFee,
      catalogLinked: true,
      catalogPlace: match,
    };
  });

  return {
    ...trail,
    stops: resolvedStops,
    catalogResolved: catalogPlaces !== null,
    completeness: inspectTrailCompleteness(trail, resolvedStops),
  };
}

export function listTrails(filter: TrailsFilter = {}, routesPath = DEFAULT_ROUTES_PATH): TrailListItem[] {
  const trails = loadPublishedTrails(routesPath);
  const search = filter.search?.trim().toLowerCase();
  const city = filter.city?.trim().toLowerCase();
  const state = filter.state?.trim().toLowerCase();

  return trails
    .filter((trail) => {
      if (filter.theme && trail.theme !== filter.theme) return false;
      if (city && trail.city.toLowerCase() !== city) return false;
      if (state && trail.state.toLowerCase() !== state) return false;
      if (search) {
        const hay = `${trail.title} ${trail.subtitle} ${trail.city} ${trail.state} ${trail.theme} ${trail.stops.map((s) => s.name).join(' ')}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    })
    .map((trail) => {
      const completeness = inspectTrailCompleteness(trail);
      return {
        id: trail.id,
        slug: trail.slug,
        title: trail.title,
        subtitle: trail.subtitle,
        theme: trail.theme,
        city: trail.city,
        state: trail.state,
        bestTime: trail.bestTime,
        distanceKm: trail.distanceKm,
        estimatedDurationMin: trail.estimatedDurationMin,
        stopCount: trail.stops.length,
        mappedStopCount: completeness.mappedCoordsStops,
        sourceCount: trail.sources.length,
        accessibilitySummary: trail.accessibility.summary,
        optionalStamp: trail.optionalStamp,
        completeness,
      };
    });
}

export function findTrailById(idOrSlug: string, routesPath = DEFAULT_ROUTES_PATH): TrailRoute | null {
  const trails = loadPublishedTrails(routesPath);
  return trails.find((t) => t.id === idOrSlug || t.slug === idOrSlug) ?? null;
}
