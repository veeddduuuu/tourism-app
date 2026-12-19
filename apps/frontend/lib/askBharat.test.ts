import { strict as assert } from "node:assert";
import { test } from "node:test";
import {
  buildPlaceChatHistory,
  categoryLabel,
  classifyRequestError,
  formatContextSummary,
  placeChatPrompts,
  provenanceBadge,
  type ConversationTurn,
} from "./askBharat";
import { ApiError } from "../services/http";

test("provenanceBadge distinguishes reviewed answers, conflicts, unknowns, AI replies, and timeouts", () => {
  const base = { id: "1", question: "Q", context: { city: "Jaipur" } };
  assert.deepEqual(
    provenanceBadge({ ...base, mode: "reviewed", status: "answered" }),
    { label: "Reviewed source", tone: "reviewed" }
  );
  assert.deepEqual(
    provenanceBadge({ ...base, mode: "reviewed", status: "conflict" }),
    { label: "Sources disagree", tone: "conflict" }
  );
  assert.deepEqual(
    provenanceBadge({ ...base, mode: "reviewed", status: "unknown" }),
    { label: "No reviewed answer", tone: "unsupported" }
  );
  assert.deepEqual(
    provenanceBadge({ ...base, mode: "ai", status: "ai_reply", aiReply: { text: "Hello" } }),
    { label: "AI guide · Sthanik Gyaan", tone: "ai" }
  );
  assert.deepEqual(
    provenanceBadge({ ...base, mode: "reviewed", status: "error", errorKind: "timeout" }),
    { label: "Request timed out", tone: "error" }
  );
});

test("classifyRequestError distinguishes timeout, network, and server errors", () => {
  const timeout = classifyRequestError(new ApiError("timed out", 0, { isTimeout: true }));
  assert.equal(timeout.kind, "timeout");
  assert.match(timeout.message, /timed out/i);

  const network = classifyRequestError(new ApiError("offline", 0));
  assert.equal(network.kind, "network");

  const upstream = classifyRequestError(new ApiError("bad gateway", 502));
  assert.equal(upstream.kind, "unavailable");
});

test("buildPlaceChatHistory preserves active-city AI turns and excludes other cities", () => {
  const turns: ConversationTurn[] = [
    {
      id: "1",
      question: "Tell me about Teej",
      context: { city: "Jaipur" },
      mode: "reviewed",
      status: "answered",
    },
    {
      id: "2",
      question: "Where to eat near Hawa Mahal?",
      context: { city: "Jaipur", place: "Hawa Mahal" },
      mode: "ai",
      status: "ai_reply",
      aiReply: { text: "Try local lassi and kachori in the old city." },
    },
    {
      id: "3",
      question: "Tips for Shaniwar Wada?",
      context: { city: "Pune", place: "Shaniwar Wada", date: "2026-12-20" },
      mode: "ai",
      status: "ai_reply",
      aiReply: { text: "Visit early morning for shade." },
    },
  ];

  const puneHistory = buildPlaceChatHistory(turns, "Pune", "What food is nearby?");
  assert.deepEqual(puneHistory, [
    { role: "user", content: "Tips for Shaniwar Wada?" },
    { role: "assistant", content: "Visit early morning for shade." },
    { role: "user", content: "What food is nearby?" },
  ]);
});

test("formatContextSummary and categoryLabel format city, place, date, and categories cleanly", () => {
  assert.equal(
    formatContextSummary({ city: "Pune", place: "Shaniwar Wada", date: "2026-12-20" }),
    "Pune · Shaniwar Wada · 2026-12-20"
  );
  assert.equal(categoryLabel("historical_context"), "Historical context");
  assert.equal(categoryLabel("local_customs"), "Local customs");
  assert.equal(categoryLabel("food"), "Local food");
  assert.equal(categoryLabel("festival_dates"), "Festival dates");

  const prompts = placeChatPrompts("Pune", "Shaniwar Wada");
  assert.equal(prompts.length, 3);
  assert.match(prompts[0].question, /Shaniwar Wada/);
});
