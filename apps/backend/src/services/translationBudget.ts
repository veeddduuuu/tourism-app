/**
 * Atomic monthly paid budget enforcement for OpenRouter translation calls.
 *
 * Uses integer microdollars ($1 = 1_000_000 microdollars) so concurrent
 * reservations and reconciliations never drift. When Redis is configured,
 * reservations execute atomically via a Lua script with a 45-day TTL; when
 * Redis is absent, falls back to a synchronous single-process atomic store
 * (or disables paid requests when TRANSLATION_REQUIRE_PERSISTENT_BUDGET=true).
 */

import redis from '../db/redis';

const MICRODOLLARS_PER_USD = 1_000_000;
const MONTH_KEY_TTL_SEC = 45 * 24 * 60 * 60;

export function usdToMicrodollars(usd: number): number {
  if (!Number.isFinite(usd) || usd <= 0) return 0;
  return Math.ceil(usd * MICRODOLLARS_PER_USD);
}

export function microdollarsToUsd(micro: number): number {
  return Math.max(0, micro) / MICRODOLLARS_PER_USD;
}

export function currentMonthKey(now: Date = new Date()): string {
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  return `translation:budget:${y}-${m}`;
}

export interface BudgetReservation {
  key: string;
  reservedMicro: number;
  reconciled: boolean;
}

export class BudgetStoreUnavailableError extends Error {
  constructor() {
    super('Translation budget store is unavailable');
    this.name = 'BudgetStoreUnavailableError';
  }
}

export interface BudgetStore {
  readonly persistent: boolean;
  reserve(key: string, amountMicro: number, limitMicro: number): Promise<boolean>;
  reconcile(key: string, reservedMicro: number, actualMicro: number): Promise<void>;
  getSpentMicro(key: string): Promise<number>;
}

/**
 * Synchronous in-memory atomic store for single-instance deployments and tests.
 */
export class InMemoryBudgetStore implements BudgetStore {
  readonly persistent = false;
  private readonly spent = new Map<string, number>();

  async reserve(key: string, amountMicro: number, limitMicro: number): Promise<boolean> {
    if (amountMicro <= 0) return true;
    const current = this.spent.get(key) ?? 0;
    if (current + amountMicro > limitMicro) return false;
    this.spent.set(key, current + amountMicro);
    return true;
  }

  async reconcile(key: string, reservedMicro: number, actualMicro: number): Promise<void> {
    const current = this.spent.get(key) ?? 0;
    const delta = actualMicro - reservedMicro;
    const next = Math.max(0, current + delta);
    this.spent.set(key, next);
  }

  async getSpentMicro(key: string): Promise<number> {
    return this.spent.get(key) ?? 0;
  }

  reset(): void {
    this.spent.clear();
  }
}

const REDIS_RESERVE_LUA = `
local current = tonumber(redis.call('GET', KEYS[1]) or '0')
local amount = tonumber(ARGV[1])
local limit = tonumber(ARGV[2])
local ttl = tonumber(ARGV[3])
if current + amount > limit then
  return 0
end
local nextVal = redis.call('INCRBY', KEYS[1], amount)
redis.call('EXPIRE', KEYS[1], ttl)
return 1
`;

const REDIS_RECONCILE_LUA = `
local current = tonumber(redis.call('GET', KEYS[1]) or '0')
local delta = tonumber(ARGV[1])
local ttl = tonumber(ARGV[2])
local nextVal = current + delta
if nextVal < 0 then
  nextVal = 0
end
redis.call('SET', KEYS[1], tostring(nextVal), 'EX', ttl)
return nextVal
`;

export class RedisBudgetStore implements BudgetStore {
  readonly persistent = true;

  async reserve(key: string, amountMicro: number, limitMicro: number): Promise<boolean> {
    if (!redis) return false;
    if (amountMicro <= 0) return true;
    const res = await redis.eval(
      REDIS_RESERVE_LUA,
      1,
      key,
      String(amountMicro),
      String(limitMicro),
      String(MONTH_KEY_TTL_SEC)
    );
    return Number(res) === 1;
  }

  async reconcile(key: string, reservedMicro: number, actualMicro: number): Promise<void> {
    if (!redis) return;
    const delta = actualMicro - reservedMicro;
    await redis.eval(REDIS_RECONCILE_LUA, 1, key, String(delta), String(MONTH_KEY_TTL_SEC));
  }

  async getSpentMicro(key: string): Promise<number> {
    if (!redis) return 0;
    const raw = await redis.get(key);
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  }
}

const memoryStore = new InMemoryBudgetStore();
const redisStore = new RedisBudgetStore();

let activeStoreOverride: BudgetStore | null = null;

export function setBudgetStoreForTests(store: BudgetStore | null): void {
  activeStoreOverride = store;
}

export function resetInMemoryBudgetForTests(): void {
  memoryStore.reset();
}

export function getBudgetStore(): BudgetStore {
  if (activeStoreOverride) return activeStoreOverride;
  if (redis) return redisStore;
  return memoryStore;
}

export async function reserveMonthlyBudget(
  estimatedCostUsd: number,
  monthlyLimitUsd: number,
  requirePersistent: boolean,
  now: Date = new Date()
): Promise<BudgetReservation | null> {
  const store = getBudgetStore();
  if (requirePersistent && !store.persistent) {
    throw new BudgetStoreUnavailableError();
  }
  const limitMicro = usdToMicrodollars(monthlyLimitUsd);
  const reserveMicro = Math.max(1, usdToMicrodollars(estimatedCostUsd));
  if (limitMicro <= 0) return null;

  const key = currentMonthKey(now);
  try {
    const ok = await store.reserve(key, reserveMicro, limitMicro);
    if (!ok) return null;
    return { key, reservedMicro: reserveMicro, reconciled: false };
  } catch {
    // If persistent budget store errors, fail closed to prevent unbounded spend.
    throw new BudgetStoreUnavailableError();
  }
}

/**
 * Reconciles a reservation after a paid request completes or fails.
 * If `actualCostUsd` is undefined (unknown upstream charge), conservatively
 * keeps the full reservation rather than releasing it to zero.
 */
export async function reconcileMonthlyBudget(
  reservation: BudgetReservation | null,
  actualCostUsd: number | undefined
): Promise<void> {
  if (!reservation || reservation.reconciled) return;
  reservation.reconciled = true;
  if (actualCostUsd === undefined || !Number.isFinite(actualCostUsd) || actualCostUsd < 0) {
    return; // Conservative: keep reserved amount when actual cost is unknown.
  }
  const actualMicro = usdToMicrodollars(actualCostUsd);
  const store = getBudgetStore();
  try {
    await store.reconcile(reservation.key, reservation.reservedMicro, actualMicro);
  } catch {
    // Best-effort reconciliation; reservation already bounded spend.
  }
}

export async function getMonthlyBudgetSnapshot(
  monthlyLimitUsd: number,
  requirePersistent: boolean,
  now: Date = new Date()
): Promise<{
  available: boolean;
  storeUnavailable: boolean;
  persistent: boolean;
  spentUsd: number;
  limitUsd: number;
  remainingUsd: number;
}> {
  const store = getBudgetStore();
  if (requirePersistent && !store.persistent) {
    return {
      available: false,
      storeUnavailable: true,
      persistent: false,
      spentUsd: 0,
      limitUsd: monthlyLimitUsd,
      remainingUsd: 0,
    };
  }
  const limitMicro = usdToMicrodollars(monthlyLimitUsd);
  let spentMicro = 0;
  try {
    spentMicro = await store.getSpentMicro(currentMonthKey(now));
  } catch {
    return {
      available: false,
      storeUnavailable: true,
      persistent: store.persistent,
      spentUsd: 0,
      limitUsd: monthlyLimitUsd,
      remainingUsd: 0,
    };
  }
  const remainingMicro = Math.max(0, limitMicro - spentMicro);
  return {
    available: remainingMicro > 0,
    storeUnavailable: false,
    persistent: store.persistent,
    spentUsd: microdollarsToUsd(spentMicro),
    limitUsd: monthlyLimitUsd,
    remainingUsd: microdollarsToUsd(remainingMicro),
  };
}
