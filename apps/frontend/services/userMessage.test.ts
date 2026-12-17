import { test } from "node:test";
import assert from "node:assert/strict";
import { ApiError } from "./http";
import { userMessage, type Failure } from "./userMessage";

const detail = "GET /api/search failed: database error";
const cases: [unknown, Failure][] = [
  [new ApiError(detail, 0), "offline"],
  [new ApiError(detail, 0, { isTimeout: true }), "timeout"],
  [new ApiError(detail, 403), "denied"],
  [new ApiError(detail, 401), "signIn"],
  [new ApiError(detail, 422), "invalid"],
  [new ApiError(detail, 503), "unavailable"],
  [new ApiError(detail, 200, { code: "unexpected_response" }), "unexpected"],
  [new Error(detail), "unexpected"],
];
for (const [error, kind] of cases) {
  test(`safe message for ${kind}`, () => {
    const result = userMessage(error);
    assert.equal(result.kind, kind);
    assert.doesNotMatch(result.text, /api|database|GET|\d{3}/);
  });
}
