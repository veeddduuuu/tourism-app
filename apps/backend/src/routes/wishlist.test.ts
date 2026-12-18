import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { once } from 'node:events';
import { PgDialect } from 'drizzle-orm/pg-core';
import type { SQL } from 'drizzle-orm';

test('wishlist rejects guest, wrong owner, duplicate IDs and stale writes', async t => {
  process.env.DATABASE_URL = 'postgresql://test:test@db.invalid/test';
  const { default: router } = await import('./wishlist');
  const auth = await import('../middleware/auth');
  const identity = await import('../services/identity');
  const { db } = await import('../db');
  const owner = 'user_test';
  const id = '7fbb4af3-2850-41cc-92b4-92ed6240f971';
  const entry = {
    id: 'dc74ef89-3076-44ec-9c3d-961ffc6373ff', note: 'Private', theme: '', trip: '',
    visited: false, dismissed: false, source: 'import', date: '', updatedAt: new Date().toISOString(),
  };
  const payload = { owner, revision: 0, entries: [entry] };
  auth.setVerifierForTests({ verify: async () => ({ sub: owner }) } as never);
  t.after(() => auth.setVerifierForTests(undefined));
  t.mock.method(identity, 'ensureUserForClerk', async () => ({ id, clerkUserId: owner }));
  const queries: { sql: string; params: unknown[] }[] = [];
  t.mock.method(db, 'execute', async (query: SQL) => {
    queries.push(new PgDialect().sqlToQuery(query));
    return { rows: queries.length === 2 ? [{ revision: 1 }] : [] };
  });
  const app = express();
  app.use(express.json(), router);
  const server = app.listen(0, '127.0.0.1');
  t.after(() => { server.close(); });
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const url = 'http://127.0.0.1:' + address.port;
  const headers = { Authorization: 'Bearer test', 'Content-Type': 'application/json' };
  const post = (body: unknown) => fetch(url, { method: 'POST', headers, body: JSON.stringify(body) });
  assert.equal((await fetch(url)).status, 401);
  assert.equal((await post({ ...payload, owner: 'another' })).status, 403);
  assert.equal((await post({ ...payload, entries: [entry, entry] })).status, 400);
  assert.equal(queries.length, 0);
  const get = await fetch(url, { headers });
  assert.match(get.headers.get('Cache-Control')!, /no-store/);
  assert.deepEqual(await get.json(), { owner, revision: 0, entries: [] });
  assert.deepEqual(queries[0].params, [id]);
  assert.deepEqual(await (await post(payload)).json(), { ...payload, revision: 1 });
  assert.match(queries[1].sql, /ON CONFLICT \(user_id\) DO NOTHING/);
  assert.equal((await post({ ...payload, revision: 1 })).status, 409);
  assert.match(queries[2].sql, /WHERE user_id = \$2 AND revision = \$3/);
  assert.deepEqual(queries[2].params.slice(1), [id, 1]);
});
