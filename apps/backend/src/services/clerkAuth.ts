// Clerk session-token verification for the Express API.
//
// The app signs users in with Clerk and sends the Clerk session JWT as a Bearer
// token. These are RS256 tokens signed by the Clerk instance, so the backend
// verifies them against the instance's public keys instead of a shared secret.
//
// Key sources, first match wins:
//   CLERK_JWT_KEY       PEM public key from the Clerk dashboard (no network)
//   CLERK_JWKS_URL      explicit JWKS endpoint
//   CLERK_SECRET_KEY    Backend API JWKS (https://api.clerk.com/v1/jwks)
//   CLERK_PUBLISHABLE_KEY / EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY
//                       Frontend API JWKS derived from the publishable key

import crypto, { type KeyObject } from 'crypto';
import jwt, { type JwtPayload } from 'jsonwebtoken';

export class ClerkAuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ClerkAuthError';
  }
}

export interface ClerkClaims extends JwtPayload {
  sub: string;
  sid?: string;
  azp?: string;
  /** Session status on v2 tokens; "pending" sessions are not fully signed in. */
  sts?: string;
}

export type KeySource =
  | { kind: 'pem'; key: KeyObject }
  | { kind: 'jwks'; url: string; headers: Record<string, string> };

/** Frontend API host inside a publishable key: pk_(test|live)_base64("<host>$"). */
export function frontendApiFromPublishableKey(pk: string): string | null {
  const m = /^pk_(?:test|live)_([A-Za-z0-9+/=_-]+)$/.exec(pk.trim());
  if (!m) return null;
  const decoded = Buffer.from(m[1], 'base64').toString('utf8');
  if (!decoded.endsWith('$')) return null;
  const host = decoded.slice(0, -1);
  return /^[a-z0-9.-]+$/i.test(host) ? host : null;
}

export function resolveKeySource(env: NodeJS.ProcessEnv = process.env): KeySource | null {
  if (env.CLERK_JWT_KEY?.trim()) {
    const pem = env.CLERK_JWT_KEY.replace(/\\n/g, '\n');
    return { kind: 'pem', key: crypto.createPublicKey(pem) };
  }
  if (env.CLERK_JWKS_URL?.trim()) {
    return { kind: 'jwks', url: env.CLERK_JWKS_URL.trim(), headers: {} };
  }
  if (env.CLERK_SECRET_KEY?.trim()) {
    return {
      kind: 'jwks',
      url: 'https://api.clerk.com/v1/jwks',
      headers: { Authorization: `Bearer ${env.CLERK_SECRET_KEY.trim()}` },
    };
  }
  const pk = env.CLERK_PUBLISHABLE_KEY || env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY;
  const host = pk ? frontendApiFromPublishableKey(pk) : null;
  if (host) return { kind: 'jwks', url: `https://${host}/.well-known/jwks.json`, headers: {} };
  return null;
}

/** Comma-separated origins allowed in the `azp` claim (empty = not checked). */
export function authorizedPartiesFromEnv(env: NodeJS.ProcessEnv = process.env): string[] {
  return (env.CLERK_AUTHORIZED_PARTIES ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

const JWKS_TTL_MS = 60 * 60 * 1000;
const JWKS_MIN_REFRESH_MS = 60 * 1000;

interface VerifierOptions {
  authorizedParties?: string[];
  fetchImpl?: typeof fetch;
  now?: () => number;
}

export class ClerkTokenVerifier {
  private keys = new Map<string, KeyObject>();
  private fetchedAt = 0;
  private inflight: Promise<void> | null = null;

  constructor(
    private readonly source: KeySource,
    private readonly opts: VerifierOptions = {}
  ) {}

  async verify(token: string): Promise<ClerkClaims> {
    const decoded = jwt.decode(token, { complete: true });
    if (!decoded || typeof decoded === 'string' || decoded.header.alg !== 'RS256') {
      throw new ClerkAuthError('Malformed token');
    }

    const key = await this.keyFor(decoded.header.kid);
    let claims: JwtPayload;
    try {
      claims = jwt.verify(token, key, { algorithms: ['RS256'], clockTolerance: 5 }) as JwtPayload;
    } catch (err) {
      throw new ClerkAuthError(err instanceof Error ? err.message : 'Invalid token');
    }

    if (typeof claims.sub !== 'string' || !claims.sub) {
      throw new ClerkAuthError('Token has no subject');
    }
    if (claims.sts === 'pending') {
      throw new ClerkAuthError('Session is pending');
    }
    const parties = this.opts.authorizedParties ?? [];
    if (parties.length && typeof claims.azp === 'string' && !parties.includes(claims.azp)) {
      throw new ClerkAuthError('Token issued for an unauthorized party');
    }
    return claims as ClerkClaims;
  }

  private now(): number {
    return this.opts.now ? this.opts.now() : Date.now();
  }

  private async keyFor(kid: string | undefined): Promise<KeyObject> {
    if (this.source.kind === 'pem') return this.source.key;

    const age = this.now() - this.fetchedAt;
    const known = kid ? this.keys.get(kid) : undefined;
    if (known && age < JWKS_TTL_MS) return known;

    // Unknown kid usually means a key rotation; refetch, but not in a tight loop.
    if (age >= JWKS_MIN_REFRESH_MS || !this.keys.size) await this.refresh();

    const key = kid ? this.keys.get(kid) : this.keys.size === 1 ? [...this.keys.values()][0] : undefined;
    if (!key) throw new ClerkAuthError('Signing key not found');
    return key;
  }

  private refresh(): Promise<void> {
    if (!this.inflight) {
      this.inflight = this.loadJwks().finally(() => {
        this.inflight = null;
      });
    }
    return this.inflight;
  }

  private async loadJwks(): Promise<void> {
    if (this.source.kind !== 'jwks') return;
    const doFetch = this.opts.fetchImpl ?? fetch;
    const res = await doFetch(this.source.url, {
      headers: this.source.headers,
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) throw new Error(`JWKS request failed with ${res.status}`);
    const body = (await res.json()) as { keys?: (crypto.JsonWebKey & { kid?: string })[] };

    const next = new Map<string, KeyObject>();
    for (const jwk of body.keys ?? []) {
      if (jwk.kty !== 'RSA' || !jwk.kid) continue;
      next.set(jwk.kid, crypto.createPublicKey({ key: jwk, format: 'jwk' }));
    }
    if (!next.size) throw new Error('JWKS has no RSA keys');
    this.keys = next;
    this.fetchedAt = this.now();
  }
}
