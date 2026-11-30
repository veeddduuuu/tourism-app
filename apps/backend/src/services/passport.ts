// Cultural Passport rules: GPS check-in verification, badge progress and the
// weekly challenge. Pure functions; routes/passport.ts does the I/O.
//
// Gate 3 (visit verification policy) is still open, so every number here is a
// provisional default behind an env var and every award records RULE_VERSION.
// Badges are only ever awarded server-side from verified visits.

import { envNumber } from '../utils/envNumber';

export const PASSPORT_RULE_VERSION = 'v0-provisional';

export interface PassportPolicy {
  /** Max distance (m) between the device and the place's catalog coordinates. */
  radiusM: number;
  /** Device fixes less precise than this (m) cannot verify a visit. */
  maxAccuracyM: number;
  /** A second check-in at the same place inside this window is a duplicate. */
  repeatWindowH: number;
}

export const DEFAULT_POLICY: PassportPolicy = {
  radiusM: envNumber('PASSPORT_RADIUS_M', 300, { min: 50, max: 5000 }),
  maxAccuracyM: envNumber('PASSPORT_MAX_ACCURACY_M', 100, { min: 5, max: 1000 }),
  repeatWindowH: envNumber('PASSPORT_REPEAT_WINDOW_H', 24, { min: 1, max: 24 * 30 }),
};

export type RejectReason = 'too_far' | 'low_accuracy';

export type CheckInDecision =
  | { status: 'verified'; distanceM: number }
  | { status: 'rejected'; distanceM: number; reason: RejectReason };

export function evaluateGpsCheckIn(
  input: { distanceM: number; accuracyM: number },
  policy: PassportPolicy = DEFAULT_POLICY
): CheckInDecision {
  const distanceM = Math.round(input.distanceM);
  if (!(input.accuracyM <= policy.maxAccuracyM)) {
    return { status: 'rejected', distanceM, reason: 'low_accuracy' };
  }
  if (distanceM > policy.radiusM) {
    return { status: 'rejected', distanceM, reason: 'too_far' };
  }
  return { status: 'verified', distanceM };
}

/** True when a verified visit to the same place falls inside the repeat window. */
export function isDuplicateVisit(
  lastVerifiedAt: Date | null,
  now: Date,
  policy: PassportPolicy = DEFAULT_POLICY
): boolean {
  if (!lastVerifiedAt) return false;
  return now.getTime() - lastVerifiedAt.getTime() < policy.repeatWindowH * 3_600_000;
}

export interface VerifiedVisit {
  placeId: string;
  category: string | null;
  stateName: string | null;
  visitedAt: Date;
}

interface BadgeDef {
  id: string;
  title: string;
  description: string;
  target: number;
  progress: (visits: VerifiedVisit[]) => number;
}

function distinctPlaces(visits: VerifiedVisit[], categories?: string[]): number {
  const ids = new Set<string>();
  for (const v of visits) {
    if (!categories || (v.category && categories.includes(v.category))) ids.add(v.placeId);
  }
  return ids.size;
}

export const BADGES: BadgeDef[] = [
  {
    id: 'first_step',
    title: 'First Step',
    description: 'Check in at any place in the catalog',
    target: 1,
    progress: (v) => distinctPlaces(v),
  },
  {
    id: 'explorer',
    title: 'Explorer',
    description: 'Check in at 5 different places',
    target: 5,
    progress: (v) => distinctPlaces(v),
  },
  {
    id: 'heritage_keeper',
    title: 'Heritage Keeper',
    description: 'Visit 3 forts, museums or heritage sites',
    target: 3,
    progress: (v) => distinctPlaces(v, ['heritage', 'fort', 'museum']),
  },
  {
    id: 'temple_trail',
    title: 'Temple Trail',
    description: 'Visit 3 temples',
    target: 3,
    progress: (v) => distinctPlaces(v, ['temple']),
  },
  {
    id: 'state_hopper',
    title: 'State Hopper',
    description: 'Check in across 3 states',
    target: 3,
    progress: (v) => new Set(v.map((x) => x.stateName).filter(Boolean)).size,
  },
];

export interface BadgeProgress {
  id: string;
  title: string;
  description: string;
  current: number;
  target: number;
  /** Rules say it is earned; the route awards it (idempotently) when true. */
  eligible: boolean;
}

export function badgeProgress(visits: VerifiedVisit[]): BadgeProgress[] {
  return BADGES.map((b) => {
    const current = Math.min(b.progress(visits), b.target);
    return {
      id: b.id,
      title: b.title,
      description: b.description,
      current,
      target: b.target,
      eligible: current >= b.target,
    };
  });
}

const IST_OFFSET_MS = 330 * 60 * 1000;
const WEEKLY_TARGET = 2;

/** Monday 00:00 in India Standard Time for the week containing `now`. */
export function istWeekStart(now: Date): Date {
  const ist = new Date(now.getTime() + IST_OFFSET_MS);
  const daysSinceMonday = (ist.getUTCDay() + 6) % 7;
  const mondayIst = Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate() - daysSinceMonday);
  return new Date(mondayIst - IST_OFFSET_MS);
}

export interface WeeklyChallenge {
  id: string;
  title: string;
  current: number;
  target: number;
  completed: boolean;
  startsAt: string;
  endsAt: string;
}

export function weeklyChallenge(visits: VerifiedVisit[], now: Date): WeeklyChallenge {
  const start = istWeekStart(now);
  const end = new Date(start.getTime() + 7 * 86_400_000);
  const inWeek = visits.filter((v) => v.visitedAt >= start && v.visitedAt < end);
  const current = Math.min(distinctPlaces(inWeek), WEEKLY_TARGET);
  const startIst = new Date(start.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
  return {
    id: `week-${startIst}`,
    title: `Visit ${WEEKLY_TARGET} different places this week`,
    current,
    target: WEEKLY_TARGET,
    completed: current >= WEEKLY_TARGET,
    startsAt: start.toISOString(),
    endsAt: end.toISOString(),
  };
}
