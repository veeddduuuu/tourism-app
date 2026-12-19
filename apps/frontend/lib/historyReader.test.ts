import { test } from "node:test";
import assert from "node:assert/strict";
import {
  HISTORY_PROGRESS_KEY,
  buildContextualQuestions,
  buildHistoryEntryDeck,
  buildStateStoryDeck,
  formatHistoryYear,
  getLatestResumeCandidate,
  getStoryProgressForId,
  readAllStoryProgress,
  relatedTextileForState,
  saveStoryProgress,
  selectDailyHistory,
  type StorageAdapter,
} from "./historyReader";
import type { HistoryEntry, Place, Story } from "../services/contracts";

function memoryStorage(initial: string | null = null): StorageAdapter & { raw: () => string | null } {
  let value = initial;
  return {
    getItem: () => value,
    setItem: (_key, next) => {
      value = next;
    },
    raw: () => value,
  };
}

const tajEntry: HistoryEntry = {
  id: "h-taj-1632",
  placeId: "7fbb4af3-2850-41cc-92b4-92ed6240f971",
  era: "medieval",
  year: 1632,
  eventTitle: "Taj Mahal commissioned",
  description:
    "Shah Jahan begins the marble mausoleum for Mumtaz Mahal on the Yamuna at Agra. It is finished in the 1640s with a charbagh and mosque-jawab pair.",
  mediaUrl: null,
  placeName: "Taj Mahal",
};

const tajPlace: Place = {
  id: "7fbb4af3-2850-41cc-92b4-92ed6240f971",
  name: "Taj Mahal",
  category: "heritage",
  lat: 27.1751,
  lng: 78.0421,
  rating: 4.9,
  entryFee: 50,
  timings: "Sunrise to sunset (closed Friday)",
  historyBrief: "An ivory-white marble mausoleum on the south bank of the Yamuna river in Agra.",
  images: ["https://example.com/taj.jpg"],
  wikipediaUrl: "https://en.wikipedia.org/wiki/Taj_Mahal",
  cityId: "c-agra",
  cityName: "Agra",
  stateId: "s-up",
  stateName: "Uttar Pradesh",
  attribution: {
    text: "Wikipedia: Taj Mahal",
    url: "https://en.wikipedia.org/wiki/Taj_Mahal",
    license: "CC BY-SA 4.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    imageCredit: "Wikimedia Commons",
  },
};

test("buildHistoryEntryDeck creates 5 to 7 scenes when supported by sourced material", () => {
  const deck = buildHistoryEntryDeck({
    entry: tajEntry,
    place: tajPlace,
    relatedEntries: [
      {
        id: "h-taj-1983",
        placeId: tajPlace.id,
        era: "modern",
        year: 1983,
        eventTitle: "Taj Mahal listed by UNESCO",
        description: "The mausoleum complex is inscribed as a World Heritage Site.",
        mediaUrl: null,
        placeName: "Taj Mahal",
      },
    ],
    curated: {
      id: tajPlace.id,
      place: "Taj Mahal",
      state: "Uttar Pradesh",
      author: "IM3847",
      license: "CC BY-SA 4.0",
      sourceUrl: "https://commons.wikimedia.org/wiki/File:Complete_view_of_Tajmahal.jpg",
    },
    enrichment: {
      beginningsNote: "Commissioned in 1632 on a riverfront plot.",
      peopleNote: "Shah Jahan, Mumtaz Mahal, and calligrapher Amanat Khan.",
      turningPointNote: "Placed on the Yamuna riverfront terrace.",
      transformationNote: "Gardens changed from orchards to lawns by the 1890s.",
      survivingDetailsNote: "Look for outward-tilting minarets and pietra dura inlay.",
      sourceTitle: "ASI Taj Mahal Record",
    },
    hasArchivalComparison: true,
  });

  assert.ok(deck.scenes.length >= 5 && deck.scenes.length <= 7);
  assert.equal(deck.isShortTruthful, false);
  assert.equal(deck.grounded, true);
  assert.ok(deck.scenes.some((sc) => sc.kind === "then_now"));
  assert.ok(deck.sources.some((src) => src.kind === "catalog_place" && src.route === `/destination/${tajPlace.id}`));
  assert.ok(deck.sources.some((src) => src.kind === "archival_photo"));
  assert.ok(deck.transcript.includes("Beginnings:"));
  // Geographic relevance: Uttar Pradesh / Agra should not surface Rajasthan Teej/Kalbelia prompts
  assert.equal(
    deck.questions.some((q) => q.prompt.includes("Teej")),
    false
  );
  assert.ok(deck.questions.some((q) => q.route === "/place-hub" && q.params.city === "Agra"));
});

test("buildHistoryEntryDeck preserves shorter truthful stories when evidence is sparse", () => {
  const sparseEntry: HistoryEntry = {
    id: "h-indus",
    placeId: null,
    era: "ancient",
    year: -2600,
    eventTitle: "Indus Valley cities flourish",
    description: "Harappa and Mohenjo-daro mark South Asia's first urban age.",
    mediaUrl: null,
    placeName: null,
  };

  const deck = buildHistoryEntryDeck({ entry: sparseEntry });
  assert.equal(deck.scenes.length, 1);
  assert.equal(deck.isShortTruthful, true);
  assert.equal(deck.scenes[0].media, undefined);
  assert.equal(formatHistoryYear(-2600, "ancient"), "2600 BCE · Ancient era");
});

test("buildStateStoryDeck respects grounded vs ungrounded AI stories", () => {
  const groundedStory: Story = {
    state: "Rajasthan",
    title: "Forts of the Desert Frontier",
    monument: "Amber Fort",
    narration: [
      "Rajput hill forts rose above trade routes and desert passes.",
      "Patrons such as Man Singh I shaped Amber's sandstone and marble courtyards.",
      "Across centuries, water-harvesting tanks sustained hillside citadels.",
      "Today, mirrored halls and stepwells preserve courtly engineering.",
    ].join("\n\n"),
    audioUrl: null,
    grounded: true,
    sources: [{ type: "place", id: "p-amber", title: "Amber Fort" }],
  };

  const amberPlace: Place = {
    ...tajPlace,
    id: "p-amber",
    name: "Amber Fort",
    cityName: "Jaipur",
    stateName: "Rajasthan",
  };

  const groundedDeck = buildStateStoryDeck({
    story: groundedStory,
    places: [amberPlace],
    historyEntries: [
      { ...tajEntry, id: "h-1", placeId: "p-amber", eventTitle: "Amber expanded", year: 1592 },
    ],
  });
  assert.equal(groundedDeck.grounded, true);
  assert.ok(groundedDeck.scenes.length >= 5 && groundedDeck.scenes.length <= 7);
  assert.ok(groundedDeck.questions.some((q) => q.route === "/ask-bharat"));

  const ungroundedDeck = buildStateStoryDeck({
    story: {
      ...groundedStory,
      state: "Sikkim",
      monument: "Rumtek",
      grounded: false,
      sources: [],
      notice: "Aaroh has no catalog entries for this place yet, so this story is AI-imagined.",
      narration: "A short AI-imagined tale of mountain monasteries.",
    },
  });
  assert.equal(ungroundedDeck.grounded, false);
  assert.equal(ungroundedDeck.isShortTruthful, true);
  assert.equal(ungroundedDeck.scenes.length, 1);
  assert.match(ungroundedDeck.notice ?? "", /AI-imagined/);
});

test("buildContextualQuestions keeps geographic relevance strict", () => {
  const jaipurQuestions = buildContextualQuestions({
    stateName: "Rajasthan",
    cityName: "Jaipur",
    placeName: "Hawa Mahal",
  });
  assert.ok(jaipurQuestions.some((q) => q.route === "/ask-bharat" && q.params.city === "Jaipur"));

  const maharashtraQuestions = buildContextualQuestions({
    stateName: "Maharashtra",
    cityName: "Aurangabad",
    placeName: "Ajanta Caves",
  });
  assert.equal(maharashtraQuestions.some((q) => q.route === "/ask-bharat"), false);
  assert.ok(maharashtraQuestions.some((q) => q.route === "/story" && q.params.state === "Maharashtra"));

  const puneQuestions = buildContextualQuestions({
    stateName: "Maharashtra",
    cityName: "Pune",
    placeName: "Shaniwar Wada",
  });
  assert.ok(puneQuestions.some((q) => q.route === "/ask-bharat" && q.params.city === "Pune"));

  assert.equal(relatedTextileForState("Uttar Pradesh")?.garment, "banarasi-saree");
  assert.equal(relatedTextileForState("Rajasthan")?.garment, "bandhani");
  assert.equal(relatedTextileForState(null), null);
});

test("selectDailyHistory separates local matches from all-India fallback", () => {
  const entries: HistoryEntry[] = [
    tajEntry,
    { ...tajEntry, id: "h-2", placeId: "p-ajanta", eventTitle: "Ajanta caves painted", year: 460 },
  ];
  const local = selectDailyHistory(entries, new Date(2026, 11, 19), {
    preferredState: "Maharashtra",
    localPlaceIds: new Set(["p-ajanta"]),
  });
  assert.equal(local?.scope, "local");
  assert.equal(local?.scopeLabel, "Today in Maharashtra");
  assert.equal(local?.entry.id, "h-2");

  const fallback = selectDailyHistory(entries, new Date(2026, 11, 19), {
    preferredState: "Kerala",
    localPlaceIds: new Set(["p-other"]),
  });
  assert.equal(fallback?.scope, "india");
  assert.equal(fallback?.scopeLabel, "Today across India");
});

test("story progress saves, resumes, completes, and preserves corrupt storage", async () => {
  const storage = memoryStorage();
  await saveStoryProgress(storage, {
    storyId: "history:h-taj-1632",
    title: "Taj Mahal commissioned",
    route: "/history/h-taj-1632",
    currentScene: 2,
    totalScenes: 6,
    completed: false,
    updatedAt: "2026-12-19T03:00:00Z",
  });

  const saved = await getStoryProgressForId(storage, "history:h-taj-1632");
  assert.equal(saved?.currentScene, 2);
  assert.equal(saved?.completed, false);

  const resume = await getLatestResumeCandidate(storage);
  assert.equal(resume?.storyId, "history:h-taj-1632");

  await saveStoryProgress(storage, {
    storyId: "history:h-taj-1632",
    title: "Taj Mahal commissioned",
    route: "/history/h-taj-1632",
    currentScene: 99,
    totalScenes: 6,
    completed: true,
    updatedAt: "2026-12-19T03:05:00Z",
  });
  const completed = await getStoryProgressForId(storage, "history:h-taj-1632");
  assert.equal(completed?.currentScene, 5);
  assert.equal(completed?.completed, true);

  const corrupt = memoryStorage("{bad-json");
  await assert.rejects(() => readAllStoryProgress(corrupt), /preserved/);
  await assert.rejects(
    () =>
      saveStoryProgress(corrupt, {
        storyId: "x",
        title: "X",
        route: "/history/x",
        currentScene: 0,
        totalScenes: 2,
        completed: false,
      }),
    /preserved/
  );
  assert.equal(corrupt.raw(), "{bad-json");
  assert.equal(HISTORY_PROGRESS_KEY, "aaroh.history.progress.v1");
});
