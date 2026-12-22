import test from "node:test";
import assert from "node:assert/strict";
import { ApiError } from "../../services/http";
import { describeApiError } from "./errors";

test("describeApiError maps D04 OpenRouter error codes to sanitized user copy", () => {
  assert.equal(describeApiError(new ApiError("aborted", 0, { isAbort: true })), null);

  const budget = describeApiError(
    new ApiError("raw upstream text", 429, { code: "budget_exhausted", requestId: "req-1" })
  );
  assert.ok(budget);
  assert.match(budget.message, /monthly usage limit/i);
  assert.equal(budget.retryable, false);
  assert.equal(budget.requestId, "req-1");
  assert.doesNotMatch(budget.message, /raw upstream/i);

  const outage = describeApiError(new ApiError("store details", 503, { code: "budget_unavailable" }));
  assert.ok(outage);
  assert.match(outage.message, /temporarily unavailable.*offline phrases/i);
  assert.equal(outage.retryable, true);

  const asr = describeApiError(
    new ApiError("provider detail", 503, { code: "transcription_unavailable" })
  );
  assert.ok(asr);
  assert.match(asr.message, /type your phrase/i);

  const invalid = describeApiError(
    new ApiError("bad json", 502, { code: "invalid_output" })
  );
  assert.ok(invalid);
  assert.equal(invalid.retryable, true);

  const timeout = describeApiError(
    new ApiError("timed out", 504, { code: "timeout" })
  );
  assert.ok(timeout);
  assert.equal(timeout.retryable, true);
});

test("localized errors retain retry and support metadata", () => {
  const result = describeApiError(new ApiError("provider internals", 429, {
    code: "rate_limited",
    requestId: "test-id",
  }), key => `translated ${key}`);
  assert.equal(result?.message, "translated translationErrorRateLimited");
  assert.equal(result?.retryable, true);
  assert.equal(result?.requestId, "test-id");
});
