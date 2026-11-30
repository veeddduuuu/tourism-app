import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import {
  ClerkAuthError,
  ClerkTokenVerifier,
  frontendApiFromPublishableKey,
  resolveKeySource,
} from './clerkAuth';

const { privateKey, publicKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const other = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: 'jwk' }), kid: 'ins_1', use: 'sig', alg: 'RS256' };

function sign(claims: object, opts: jwt.SignOptions = {}, key: crypto.KeyObject = privateKey): string {
  return jwt.sign({ sub: 'user_abc', azp: 'http://localhost:8081', ...claims }, key, {
    algorithm: 'RS256',
    keyid: 'ins_1',
    expiresIn: 60,
    ...opts,
  });
}

function jwksVerifier(opts: { authorizedParties?: string[] } = {}) {
  let calls = 0;
  const fetchImpl = (async () => {
    calls++;
    return new Response(JSON.stringify({ keys: [jwk] }), { status: 200 });
  }) as typeof fetch;
  const verifier = new ClerkTokenVerifier(
    { kind: 'jwks', url: 'https://example.clerk.accounts.dev/.well-known/jwks.json', headers: {} },
    { fetchImpl, ...opts }
  );
  return { verifier, calls: () => calls };
}

test('publishable key decodes to the Frontend API host', () => {
  const pk = 'pk_test_' + Buffer.from('happy-cat-12.clerk.accounts.dev$').toString('base64');
  assert.equal(frontendApiFromPublishableKey(pk), 'happy-cat-12.clerk.accounts.dev');
  assert.equal(frontendApiFromPublishableKey('pk_test_' + Buffer.from('no-dollar').toString('base64')), null);
  assert.equal(frontendApiFromPublishableKey('sk_test_abc'), null);
});

test('key source prefers the PEM key, then JWKS from the secret or publishable key', () => {
  const pem = publicKey.export({ format: 'pem', type: 'spki' }).toString();
  assert.equal(resolveKeySource({ CLERK_JWT_KEY: pem })?.kind, 'pem');
  const fromSecret = resolveKeySource({ CLERK_SECRET_KEY: 'sk_test_x' });
  assert.equal(fromSecret?.kind === 'jwks' && fromSecret.url, 'https://api.clerk.com/v1/jwks');
  const pk = 'pk_live_' + Buffer.from('clerk.aaroh.app$').toString('base64');
  const fromPk = resolveKeySource({ EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY: pk });
  assert.equal(fromPk?.kind === 'jwks' && fromPk.url, 'https://clerk.aaroh.app/.well-known/jwks.json');
  assert.equal(resolveKeySource({}), null);
});

test('valid Clerk session token verifies and JWKS is fetched once', async () => {
  const { verifier, calls } = jwksVerifier();
  const claims = await verifier.verify(sign({}));
  assert.equal(claims.sub, 'user_abc');
  await verifier.verify(sign({}));
  assert.equal(calls(), 1);
});

test('expired, wrongly signed, HS256 and pending tokens are rejected', async () => {
  const { verifier } = jwksVerifier();
  await assert.rejects(verifier.verify(sign({}, { expiresIn: -60 })), ClerkAuthError);
  await assert.rejects(verifier.verify(sign({}, {}, other.privateKey)), ClerkAuthError);
  await assert.rejects(verifier.verify(sign({ sts: 'pending' })), ClerkAuthError);
  const hs = jwt.sign({ sub: 'user_abc' }, 'dev-secret-key-change-in-production', { expiresIn: 60 });
  await assert.rejects(verifier.verify(hs), ClerkAuthError);
  await assert.rejects(verifier.verify('not-a-jwt'), ClerkAuthError);
});

test('azp must be an authorized party when the list is configured', async () => {
  const { verifier } = jwksVerifier({ authorizedParties: ['https://aaroh.app'] });
  await assert.rejects(verifier.verify(sign({ azp: 'https://evil.example' })), ClerkAuthError);
  const ok = await verifier.verify(sign({ azp: 'https://aaroh.app' }));
  assert.equal(ok.sub, 'user_abc');
});

test('token without a subject is rejected', async () => {
  const { verifier } = jwksVerifier();
  const token = jwt.sign({ azp: 'x' }, privateKey, { algorithm: 'RS256', keyid: 'ins_1', expiresIn: 60 });
  await assert.rejects(verifier.verify(token), /subject/);
});
