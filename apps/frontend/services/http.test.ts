import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { search } from './endpoints/search';
import { ApiError, request, setAuthTokenGetter } from './http';

const originalFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = originalFetch; setAuthTokenGetter(null); });
const never = <T>(): Promise<T> => new Promise(() => {});
const timeout = (error: unknown) => error instanceof ApiError && error.isTimeout && !error.isAbort;
test('deadline includes a stalled account token and sends no unauthenticated request', async () => {
  let calls = 0;
  globalThis.fetch = async () => { calls++; return new Response('{}'); };
  setAuthTokenGetter(() => never<string | null>());
  await assert.rejects(request('/test', { timeoutMs: 20 }), timeout);
  assert.equal(calls, 0);
});
test('deadline includes response body after successful headers', async () => {
  globalThis.fetch = async () => ({ text: () => never<string>() }) as Response;
  await assert.rejects(request('/test', { timeoutMs: 20 }), timeout);
});
test('caller cancellation during body download is distinct from timeout', async () => {
  globalThis.fetch = async () => ({ text: () => never<string>() }) as Response;
  const controller = new AbortController();
  const pending = request('/test', { signal: controller.signal }); controller.abort();
  await assert.rejects(pending, (error: unknown) => error instanceof ApiError && error.isAbort && !error.isTimeout);
});
test('account token failures use the same ApiError contract', async () => {
  setAuthTokenGetter(async () => { throw new Error('Token unavailable'); });
  await assert.rejects(request('/test'), ApiError);
});
test('server error code and request ID survive the bounded request', async () => {
  globalThis.fetch = async () => new Response(JSON.stringify({ error:'Try later', code:'rate_limited' }), { status:429, headers:{'x-request-id':'request-123'} });
  await assert.rejects(request('/test'), (error: unknown) => error instanceof ApiError && error.status===429 && error.code==='rate_limited' && error.requestId==='request-123');
});
test('successful body is parsed and account authorization is retained', async () => {
  setAuthTokenGetter(async () => 'test-token');
  globalThis.fetch = async (_input, init) => { assert.equal((init?.headers as Record<string,string>).Authorization, 'Bearer test-token'); return new Response('{"ok":true}'); };
  assert.deepEqual(await request('/test'), {ok:true});
});

test('search rejects a malformed success response before rendering results', async () => {
  globalThis.fetch = async () => new Response('{}');
  await assert.rejects(search({ q: 'Taj' }), (error: unknown) =>
    error instanceof ApiError && error.code === 'unexpected_response');
});
