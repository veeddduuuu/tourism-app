import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  badgeProgress,
  evaluateGpsCheckIn,
  isDuplicateVisit,
  istWeekStart,
  weeklyChallenge,
  type PassportPolicy,
  type VerifiedVisit,
} from './passport';

const policy: PassportPolicy = { radiusM: 300, maxAccuracyM: 100, repeatWindowH: 24 };

function visit(placeId: string, category: string | null, stateName: string | null, at = '2026-10-28T06:00:00Z'): VerifiedVisit {
  return { placeId, category, stateName, visitedAt: new Date(at) };
}

test('check-in inside the radius with a good fix is verified', () => {
  assert.deepEqual(evaluateGpsCheckIn({ distanceM: 120.4, accuracyM: 20 }, policy), {
    status: 'verified',
    distanceM: 120,
  });
});

test('far away or imprecise fixes are rejected with a reason', () => {
  assert.deepEqual(evaluateGpsCheckIn({ distanceM: 2500, accuracyM: 10 }, policy), {
    status: 'rejected',
    distanceM: 2500,
    reason: 'too_far',
  });
  const blurry = evaluateGpsCheckIn({ distanceM: 50, accuracyM: 400 }, policy);
  assert.equal(blurry.status === 'rejected' && blurry.reason, 'low_accuracy');
  const nan = evaluateGpsCheckIn({ distanceM: 50, accuracyM: Number.NaN }, policy);
  assert.equal(nan.status, 'rejected');
});

test('repeat check-ins inside the window are duplicates', () => {
  const now = new Date('2026-10-30T10:00:00Z');
  assert.equal(isDuplicateVisit(new Date('2026-10-30T02:00:00Z'), now, policy), true);
  assert.equal(isDuplicateVisit(new Date('2026-10-28T02:00:00Z'), now, policy), false);
  assert.equal(isDuplicateVisit(null, now, policy), false);
});

test('badges count distinct places, not repeat visits', () => {
  const visits = [visit('a', 'temple', 'Rajasthan'), visit('a', 'temple', 'Rajasthan'), visit('b', 'fort', 'Rajasthan')];
  const byId = Object.fromEntries(badgeProgress(visits).map((b) => [b.id, b]));
  assert.equal(byId.first_step.eligible, true);
  assert.equal(byId.explorer.current, 2);
  assert.equal(byId.explorer.eligible, false);
  assert.equal(byId.temple_trail.current, 1);
  assert.equal(byId.heritage_keeper.current, 1);
  assert.equal(byId.state_hopper.current, 1);
});

test('progress is capped at the target', () => {
  const visits = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((id) => visit(id, 'temple', null));
  const temple = badgeProgress(visits).find((b) => b.id === 'temple_trail')!;
  assert.equal(temple.current, 3);
  assert.equal(temple.eligible, true);
});

test('no visits means no eligible badges', () => {
  assert.equal(badgeProgress([]).some((b) => b.eligible), false);
});

test('weeks start Monday 00:00 IST', () => {
  // Sunday 2026-11-01 20:00 IST is still the week that began Mon 2026-10-26 IST.
  const start = istWeekStart(new Date('2026-11-01T14:30:00Z'));
  assert.equal(start.toISOString(), '2026-10-25T18:30:00.000Z');
  // Monday 00:10 IST belongs to the new week.
  assert.equal(istWeekStart(new Date('2026-11-01T18:40:00Z')).toISOString(), '2026-11-01T18:30:00.000Z');
});

test('weekly challenge only counts this week', () => {
  const now = new Date('2026-10-30T10:00:00Z');
  const visits = [
    visit('a', null, null, '2026-10-27T05:00:00Z'),
    visit('b', null, null, '2026-10-20T05:00:00Z'),
  ];
  const c = weeklyChallenge(visits, now);
  assert.equal(c.current, 1);
  assert.equal(c.completed, false);
  assert.equal(c.id, 'week-2026-10-26');
  visits.push(visit('c', null, null, '2026-10-29T05:00:00Z'));
  assert.equal(weeklyChallenge(visits, now).completed, true);
});
