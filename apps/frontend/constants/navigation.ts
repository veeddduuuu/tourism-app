// The targets belong to the controls, so their IDs survive tab changes.
export const tourTargets = {
  search: "home-search",
  plan: "trips-plan",
  translate: "tools-translate",
  passport: "you-passport",
} as const;

export const primaryTabs = ["index", "explore", "my-trips", "tools", "profile"] as const;
export type PrimaryTab = typeof primaryTabs[number];

export function owningTab(name: string): PrimaryTab {
  switch (name) {
    case "food":
    case "festivals":
    case "history":
    case "explore": return "explore";
    case "translate":
    case "tools": return "tools";
    case "trips":
    case "ai-plan":
    case "my-trips": return "my-trips";
    case "profile": return "profile";
    default: return "index";
  }
}
