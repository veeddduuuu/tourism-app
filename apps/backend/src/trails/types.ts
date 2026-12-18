export type TrailTheme =
  | 'heritage'
  | 'food'
  | 'cinema'
  | 'architecture'
  | 'textile'
  | 'market';

export type TrailStatus = 'published' | 'draft';

export type TravelMode = 'walk' | 'auto' | 'transit' | 'unknown';

export interface TrailSource {
  title: string;
  publisher: string;
  url: string;
  license?: string | null;
  reviewedAt: string;
}

export interface TrailLinkedStory {
  title: string;
  summary: string;
  route: string;
  kind: 'history' | 'story' | 'food' | 'cinema' | 'textile' | 'place_hub';
  sourceTitle: string;
  sourceUrl?: string | null;
}

export interface TrailStop {
  id: string;
  order: number;
  name: string;
  catalogPlaceName?: string | null;
  catalogPlaceId?: string | null;
  role: string;
  summary: string;
  lat: number | null;
  lng: number | null;
  visitMinutes: number | null;
  travelMinutesFromPrev: number | null;
  travelModeFromPrev: TravelMode;
  distanceKmFromPrev: number | null;
  timings: string | null;
  entryFee: number | null;
  accessibilityNote: string | null;
  linkedStory?: TrailLinkedStory | null;
}

export interface TrailAccessibility {
  summary: string;
  stepFree: 'full' | 'partial' | 'limited' | 'unknown';
  terrain: string;
  restNotes: string;
  verified: boolean;
}

export interface TrailStamp {
  id: string;
  title: string;
  subtitle: string;
  manualOnly: true;
}

export interface TrailRoute {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  theme: TrailTheme;
  city: string;
  state: string;
  status: TrailStatus;
  bestTime: string;
  distanceKm: number | null;
  estimatedDurationMin: number | null;
  accessibility: TrailAccessibility;
  sources: TrailSource[];
  linkedStories: TrailLinkedStory[];
  optionalStamp: TrailStamp;
  stops: TrailStop[];
}

export interface TrailStopMissingField {
  stopId: string;
  stopName: string;
  missing: Array<'coordinates' | 'visitDuration' | 'travelDuration' | 'hours' | 'accessibility' | 'catalogLink'>;
}

export interface TrailDataCompleteness {
  totalStops: number;
  mappedCoordsStops: number;
  missingCoordsStops: number;
  missingDurationStops: number;
  missingHoursStops: number;
  missingAccessibilityStops: number;
  catalogLinkedStops: number;
  sourceCount: number;
  accessibilityVerified: boolean;
  stopIssues: TrailStopMissingField[];
  warnings: string[];
}

export interface CatalogPlaceSummary {
  id: string;
  name: string;
  category: string | null;
  lat: number | null;
  lng: number | null;
  rating: number | null;
  entryFee: number | null;
  timings: string | null;
  historyBrief: string | null;
  images: string[];
  wikipediaUrl: string | null;
  cityName: string | null;
  stateName: string | null;
}

export interface ResolvedTrailStop extends TrailStop {
  catalogLinked: boolean;
  catalogPlace: CatalogPlaceSummary | null;
}

export interface ResolvedTrailRoute extends Omit<TrailRoute, 'stops'> {
  stops: ResolvedTrailStop[];
  catalogResolved: boolean;
  completeness: TrailDataCompleteness;
}
