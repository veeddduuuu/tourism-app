import type { Href } from "expo-router";

export interface ShowcaseFeature {
  id: string;
  title: string;
  route: Href;
  keywords: string;
  tip: string;
  webOnly?: boolean;
  preview?: boolean;
  internal?: boolean;
}

export function visibleShowcase(isWeb: boolean): ShowcaseFeature[] {
  return SHOWCASE.filter((item) => !item.internal && (!item.webOnly || isWeb));
}

// Only destinations a traveller can open. Old proposal links use the feature fallback.
export const SHOWCASE: ShowcaseFeature[] = [
  {
    id: "tools",
    title: "Travel tools",
    route: "/tools",
    keywords: "nearby translate phrases",
    tip: "Open Translate.",
  },
  {
    id: "search",
    title: "Search India",
    route: "/search",
    keywords: "find places food festivals",
    tip: "Search for a place, dish or festival.",
  },
  {
    id: "discovery",
    title: "States & regions",
    route: "/states",
    keywords: "explore discover India",
    tip: "Select a state.",
  },
  {
    id: "map",
    title: "Explore India",
    route: "/map",
    keywords: "map regions territories",
    tip: "Select a state on the map.",
  },
  {
    id: "history",
    title: "History · A Journey Through Time",
    route: "/history",
    keywords: "events timeline",
    tip: "Choose an era.",
  },
  {
    id: "comparison",
    title: "Taj Mahal through time",
    route: "/monument-time",
    keywords: "before after monument photos history",
    tip: "Compare the historic and modern photographs.",
  },
  {
    id: "food",
    title: "Food & recipes",
    route: "/food",
    keywords: "dishes cuisine diet",
    tip: "Apply a diet filter.",
  },
  {
    id: "festivals",
    title: "Festivals",
    route: "/festivals",
    keywords: "culture celebrations",
    tip: "Change the month.",
  },
  {
    id: "reminders",
    title: "Festival reminders",
    route: "/reminders",
    keywords: "calendar",
    tip: "Open a saved reminder.",
  },
  {
    id: "ask-bharat",
    title: "Ask Bharat",
    route: "/ask-bharat",
    keywords: "Teej Kalbelia cultural questions",
    tip: "Open a source below an answer.",
  },
  {
    id: "local",
    title: "Local knowledge · Sthanik Gyaan",
    route: "/states",
    keywords: "customs AI guide",
    tip: "Open a place and choose a local question.",
  },
  {
    id: "planner",
    title: "Plan a trip",
    route: "/trip-preferences",
    keywords: "AI planner itinerary",
    tip: "Pick your travel dates.",
  },
  {
    id: "trips",
    title: "My trips",
    route: "/my-trips",
    keywords: "drafts itinerary saved",
    tip: "Open a trip or start a plan.",
  },
  {
    id: "companion",
    title: "Trip Companion",
    route: "/trip-companion",
    keywords: "stops directions",
    tip: "Open your itinerary to follow a day’s stops.",
  },
  {
    id: "order",
    title: "Route order",
    route: "/route-order",
    keywords: "stops",
    tip: "Move a stop to change the order.",
  },
  {
    id: "budget",
    title: "Trip spending",
    route: "/budget",
    keywords: "expenses budget",
    tip: "Open Add expense to review the fields.",
  },
  {
    id: "potli",
    title: "Packing · Potli AI",
    route: "/trips",
    keywords: "checklist luggage",
    tip: "Open a saved trip and tick a packed item.",
  },
  {
    id: "translation",
    title: "Translate",
    route: "/translate",
    keywords: "languages translation",
    tip: "Swap the languages.",
  },
  {
    id: "phrases",
    title: "Pocket phrasebook",
    route: "/translate?section=phrases",
    keywords: "Hindi offline",
    tip: "Choose a quick phrase.",
  },
  { id: "weather", title: "Weather", route: "/weather", keywords: "forecast rain", tip: "Choose a city." },
  {
    id: "stays",
    title: "Nearby stays & food",
    route: "/listings",
    keywords: "hotels restaurants",
    tip: "Switch to Food.",
  },
  {
    id: "offline",
    title: "Offline regions",
    route: "/offline",
    keywords: "downloads",
    tip: "Inspect a saved region.",
    webOnly: true,
  },
  {
    id: "wishlist",
    title: "Saved places",
    route: "/wishlist",
    keywords: "wishlist",
    tip: "Reopen a saved place.",
  },
  {
    id: "passport",
    title: "Cultural Passport",
    route: "/passport",
    keywords: "stamps visits badges",
    tip: "Open your stamp album.",
  },
  {
    id: "safarnama",
    title: "Travel journal · Safarnama",
    route: "/feature/safarnama",
    keywords: "notes photos memories",
    tip: "Open a new note.",
  },
  {
    id: "suvidha",
    title: "Accessibility · Suvidha",
    route: "/feature/suvidha",
    keywords: "larger text reduced motion relaxed pace",
    tip: "Try larger text.",
  },
  {
    id: "privacy",
    title: "Privacy",
    route: "/diagnostics",
    keywords: "consent analytics",
    tip: "Review your sharing choice.",
    internal: true,
  },
  {
    id: "credits",
    title: "Photo credits",
    route: "/credits",
    keywords: "authors licence license",
    tip: "View a photographer’s source.",
    internal: true,
  },
  {
    id: "wardrobe",
    title: "Threads of India",
    route: "/feature/wardrobe",
    keywords: "wardrobe clothing try-on try on garment attire saree",
    tip: "Change a pattern.",
    preview: true,
  },
  {
    id: "outings",
    title: "Short outings & moods",
    route: "/outings",
    keywords: "outings mood two hours weekend overlooked budget",
    tip: "Pick your city, budget and mood.",
  },
  {
    id: "trails",
    title: "Aaroh Trails",
    route: "/trails",
    keywords: "trails heritage food walks cinema architecture textiles markets",
    tip: "Follow a self-guided walking trail.",
  },
  {
    id: "karigar",
    title: "Karigar Connect",
    route: "/feature/karigar",
    keywords: "artisan workshops craft inquiry",
    tip: "Search by city and contact an artisan about a workshop.",
  },
  {
    id: "dharohar",
    title: "Dharohar Sevak",
    route: "/feature/dharohar",
    keywords: "conservation restoration heritage project updates",
    tip: "Find conservation updates for a catalog place.",
  },
  {
    id: "suraksha",
    title: "Suraksha Shield",
    route: "/feature/suraksha",
    keywords: "safety incident reports fraud overcharging impersonation",
    tip: "Check reviewed community reports nearby or sign in to report an incident.",
  },
];
