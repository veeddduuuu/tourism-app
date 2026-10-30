// Maps a Clerk user id (token `sub`) to the Aaroh `users` row that owns trips,
// phrases, reminders and passport data. Clerk is the only identity provider;
// this table stores no credentials.

import { and, eq, isNull } from 'drizzle-orm';
import { db } from '../db';
import { users } from '../db/schema';
import { getClerkProfile, isClerkApiConfigured, type ClerkProfile } from './clerkApi';

export interface AppUser {
  /** Aaroh user id (uuid) — the owner key for all user data. */
  id: string;
  clerkUserId: string;
  email: string | null;
  name: string | null;
}

const CACHE_LIMIT = 5000;
const cache = new Map<string, AppUser>();

function remember(user: AppUser): AppUser {
  if (cache.size >= CACHE_LIMIT) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  cache.set(user.clerkUserId, user);
  return user;
}

function toAppUser(row: typeof users.$inferSelect): AppUser {
  return { id: row.id, clerkUserId: row.clerkUserId!, email: row.email, name: row.name };
}

function displayName(p: ClerkProfile | null): string | null {
  const name = [p?.firstName, p?.lastName].filter(Boolean).join(' ').trim();
  return name || null;
}

/** Postgres unique_violation, also when drizzle wraps the driver error in `cause`. */
export function isUniqueViolation(err: unknown): boolean {
  for (let e: unknown = err, depth = 0; e && typeof e === 'object' && depth < 3; depth++) {
    if ((e as { code?: string }).code === '23505') return true;
    e = (e as { cause?: unknown }).cause;
  }
  return false;
}

export async function ensureUserForClerk(clerkUserId: string): Promise<AppUser> {
  const hit = cache.get(clerkUserId);
  if (hit) return hit;

  const [existing] = await db.select().from(users).where(eq(users.clerkUserId, clerkUserId)).limit(1);
  if (existing) return remember(toAppUser(existing));

  let profile: ClerkProfile | null = null;
  if (isClerkApiConfigured()) {
    profile = await getClerkProfile(clerkUserId).catch((err) => {
      console.warn('[auth] Clerk profile lookup failed:', err instanceof Error ? err.message : err);
      return null;
    });
  }
  const email = profile?.email ?? null;
  const name = displayName(profile);

  // A row from the old email/password auth with the same verified email is
  // claimed once, so its saved trips follow the user to Clerk.
  if (email) {
    const [legacy] = await db
      .update(users)
      .set({ clerkUserId, name: name ?? undefined, updatedAt: new Date() })
      .where(and(eq(users.email, email), isNull(users.clerkUserId)))
      .returning();
    if (legacy) return remember(toAppUser(legacy));
  }

  const insert = (withEmail: string | null) =>
    db
      .insert(users)
      .values({ clerkUserId, email: withEmail, name })
      .onConflictDoUpdate({ target: users.clerkUserId, set: { updatedAt: new Date() } })
      .returning();

  let rows;
  try {
    rows = await insert(email);
  } catch (err) {
    // Email already linked to another Clerk user (e.g. dev vs prod instance).
    if (!email || !isUniqueViolation(err)) throw err;
    rows = await insert(null);
  }
  return remember(toAppUser(rows[0]));
}

/** Test hook. */
export function clearIdentityCache(): void {
  cache.clear();
}
