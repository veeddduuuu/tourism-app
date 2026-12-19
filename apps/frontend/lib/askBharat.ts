import type {
  AskBharatAnswer,
  AskBharatCategory,
  AskBharatSuggestion,
} from "@aaroh/shared";
import type { PlaceChatMessage } from "../services/contracts";
import { ApiError } from "../services/http";

export type AskBharatMode = "reviewed" | "ai";

export interface TurnContext {
  city: string;
  place?: string;
  date?: string;
}

export interface ConversationTurn {
  id: string;
  question: string;
  context: TurnContext;
  mode: AskBharatMode;
  status:
    | "answered"
    | "conflict"
    | "unknown"
    | "unsupported_language"
    | "ai_reply"
    | "error";
  reviewed?: AskBharatAnswer;
  aiReply?: {
    text: string;
    sources?: { type: string; id: string }[];
  };
  errorKind?: "timeout" | "network" | "unavailable";
  errorMessage?: string;
}

export interface ProvenanceBadge {
  label: string;
  tone: "reviewed" | "conflict" | "unsupported" | "ai" | "error";
}

export function categoryLabel(category?: AskBharatCategory): string {
  switch (category) {
    case "local_customs":
      return "Local customs";
    case "food":
      return "Local food";
    case "historical_context":
      return "Historical context";
    case "festival_dates":
      return "Festival dates";
    default:
      return "Cultural guide";
  }
}

export function provenanceBadge(turn: ConversationTurn): ProvenanceBadge {
  if (turn.status === "error") {
    return {
      label: turn.errorKind === "timeout" ? "Request timed out" : "Temporarily unavailable",
      tone: "error",
    };
  }
  if (turn.status === "ai_reply") {
    return { label: "AI guide · Sthanik Gyaan", tone: "ai" };
  }
  if (turn.status === "answered") {
    return { label: "Reviewed source", tone: "reviewed" };
  }
  if (turn.status === "conflict") {
    return { label: "Sources disagree", tone: "conflict" };
  }
  return { label: "No reviewed answer", tone: "unsupported" };
}

export function classifyRequestError(err: unknown): {
  kind: "timeout" | "network" | "unavailable";
  message: string;
} {
  if (err instanceof ApiError) {
    if (err.isTimeout) {
      return {
        kind: "timeout",
        message: "The request timed out before a reply arrived. Your question is kept here so you can retry.",
      };
    }
    if (err.isNetworkError) {
      return {
        kind: "network",
        message: "Could not reach Aaroh. Check your connection and try again.",
      };
    }
  }
  return {
    kind: "unavailable",
    message: "This guide is temporarily unavailable. Your question is saved here.",
  };
}

/**
 * Builds the multi-turn message history for POST /ai/place-chat, scoped to the
 * active city so previous city conversations do not contaminate a new locality.
 */
export function buildPlaceChatHistory(
  turns: ConversationTurn[],
  city: string,
  nextQuestion: string
): PlaceChatMessage[] {
  const targetCity = city.trim().toLowerCase();
  const history: PlaceChatMessage[] = [];
  for (const turn of turns) {
    if (turn.context.city.trim().toLowerCase() !== targetCity) continue;
    if (turn.status === "ai_reply" && turn.aiReply?.text) {
      history.push({ role: "user", content: turn.question });
      history.push({ role: "assistant", content: turn.aiReply.text });
    }
  }
  const trimmedHistory = history.slice(-18);
  trimmedHistory.push({ role: "user", content: nextQuestion.trim() });
  return trimmedHistory;
}

export function formatContextSummary(context: TurnContext): string {
  return [context.city, context.place, context.date].filter(Boolean).join(" · ");
}

export function placeChatPrompts(city: string, place?: string): AskBharatSuggestion[] {
  const subject = place?.trim() || city.trim() || "this city";
  const resolvedCity = city.trim() || "Jaipur";
  return [
    {
      question: `What local customs or etiquette should I respect at ${subject}?`,
      city: resolvedCity,
      place: place?.trim() || undefined,
      category: "local_customs",
    },
    {
      question: `What local food is worth trying near ${subject}?`,
      city: resolvedCity,
      place: place?.trim() || undefined,
      category: "food",
    },
    {
      question: `What is the historical context of ${subject}?`,
      city: resolvedCity,
      place: place?.trim() || undefined,
      category: "historical_context",
    },
  ];
}
