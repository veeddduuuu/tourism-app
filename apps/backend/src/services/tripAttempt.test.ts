import assert from 'node:assert/strict';
import { test } from 'node:test';
import { tripAttemptId } from './tripAttempt';

test('trip retry reuses its row ID and scopes it to the owner, key and request', () => {
  const attempt = '14de3853-898e-4769-8c07-7aec18c4a84d';
  const request = { destination: 'Jaipur', budget: 40000 };
  const id = tripAttemptId('owner', attempt, request);
  assert.match(id, /^[a-f\d]{8}-[a-f\d]{4}-4[a-f\d]{3}-8[a-f\d]{3}-[a-f\d]{12}$/);
  assert.equal(id, tripAttemptId('owner', attempt.toUpperCase(), { ...request }));
  assert.notEqual(id, tripAttemptId('other owner', attempt, request));
  assert.notEqual(id, tripAttemptId('owner', attempt, { ...request, budget: 50000 }));
  assert.notEqual(id, tripAttemptId('owner', 'another attempt', request));
});
