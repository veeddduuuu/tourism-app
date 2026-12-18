import type { FriendlyError } from "./errors";

/** Where the text in the result card came from — drives badges and Save. */
export type ResultOrigin = "text" | "voice" | "offline" | "saved";

export interface DisplayResult {
  sourceLang: string;
  targetLang: string;
  sourceText: string;
  translatedText: string;
  transliteration: string | null;
  warnings?: string[];
  model?: string;
  quality?: "standard" | "advanced";
  origin: ResultOrigin;
  /** Id of the quick or saved phrase this came from, for the selected state. */
  refId: string | null;
}

export type ResultState =
  | { kind: "idle" }
  | { kind: "loading"; via: "text" | "voice" }
  | { kind: "error"; error: FriendlyError }
  | { kind: "done"; result: DisplayResult };

export type SaveStatus =
  | { kind: "idle" }
  | { kind: "saving" }
  | { kind: "saved" }
  | { kind: "error"; error: FriendlyError };
