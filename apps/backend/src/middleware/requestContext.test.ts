import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultErrorCode, withErrorEnvelope } from './requestContext';

test('error bodies get a code and the request id', () => {
  assert.deepEqual(withErrorEnvelope({ error: 'Trip not found' }, 404, 'rid-1'), {
    error: 'Trip not found',
    code: 'not_found',
    requestId: 'rid-1',
  });
});

test('explicit codes and details are kept', () => {
  const body = withErrorEnvelope({ error: 'Busy', code: 'ai_rate_limited', detail: 'Retry in 5s.' }, 429, 'r');
  assert.deepEqual(body, { error: 'Busy', code: 'ai_rate_limited', detail: 'Retry in 5s.', requestId: 'r' });
});

test('legacy { status, message } bodies are normalised', () => {
  const body = withErrorEnvelope({ status: 429, message: 'Too many requests' }, 429, 'r') as Record<string, unknown>;
  assert.equal(body.error, 'Too many requests');
  assert.equal(body.code, 'rate_limited');
  assert.equal('message' in body, false);
  assert.equal('status' in body, false);
});

test('success bodies and arrays pass through untouched', () => {
  const ok = { data: [1], total: 1 };
  assert.equal(withErrorEnvelope(ok, 200, 'r'), ok);
  const arr = [{ error: 'x' }];
  assert.equal(withErrorEnvelope(arr, 500, 'r'), arr);
});

test('unknown 5xx maps to internal_error', () => {
  assert.equal(defaultErrorCode(500), 'internal_error');
  assert.equal(defaultErrorCode(418), 'error');
});
