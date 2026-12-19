import { router } from "expo-router";
import { Action } from "./JourneyScreen";

// Keep text out of URLs and navigation logs. Only the latest handoff is retained.
let draft = "";
let revision = 0;
export function translationDraft(id?: string) {
  return id === String(revision) ? draft : "";
}

export default function TranslateAction({ text, context }: { text: string; context?: string }) {
  return <Action title={text.length > 1000 ? "Translate first 1,000 characters" : "Translate this text"}
    onPress={() => {
      draft = text.slice(0, 1000);
      router.push({ pathname: "/(tabs)/translate", params: { draftId: String(++revision), context } });
    }} />;
}
