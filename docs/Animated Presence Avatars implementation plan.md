# Animated Presence Avatars — Implementation Plan

> **Feature:** Expressive, state-driven mascot avatar across loading, onboarding, and in-app presence  
> **Audience:** Frontend developers  
> **Stack:** Expo (React Native), `expo-image`, `react-native-reanimated`  
> **Approach:** PNG + GIF expression swapping (no Rive, no rigging tools)  
> **Status:** Ready for implementation  
> **Last updated:** August 2026

---

## Table of contents

1. [Overview](#1-overview)
2. [Goals & non-goals](#2-goals--non-goals)
3. [Why PNG + GIF (not Rive)](#3-why-png--gif-not-rive)
4. [Current state](#4-current-state)
5. [Architecture](#5-architecture)
6. [Avatar expression model](#6-avatar-expression-model)
7. [Asset pipeline](#7-asset-pipeline)
8. [File structure](#8-file-structure)
9. [Component specifications](#9-component-specifications)
10. [Screen integration map](#10-screen-integration-map)
11. [Copy & messaging](#11-copy--messaging)
12. [Implementation phases](#12-implementation-phases)
    - [12.1 Phase overview & timeline](#121-phase-overview--timeline)
    - [12.2 Phase 1: Core Foundation & State Engine](#122-phase-1-core-foundation--state-engine-zero-asset-ready)
    - [12.3 Phase 2: High-Impact Plan Generation & Loading Experience](#123-phase-2-high-impact-plan-generation--loading-experience)
    - [12.4 Phase 3: Priority 1 Core Mascot Assets & Motion Verification](#124-phase-3-priority-1-core-mascot-assets--motion-verification)
    - [12.5 Phase 4: Onboarding Flow & Single-Mascot Identity Consolidation](#125-phase-4-onboarding-flow--single-mascot-identity-consolidation)
    - [12.6 Phase 5: Ambient In-App Companion & Tab Integration](#126-phase-5-ambient-in-app-companion--tab-integration)
    - [12.7 Phase 6: Expression Library Expansion](#127-phase-6-expression-library-expansion-enrichment--delight-states)
    - [12.8 Phase 7: Performance, Accessibility & Production Hardening](#128-phase-7-performance-accessibility--production-hardening)
13. [Developer task checklist](#13-developer-task-checklist)
14. [Testing plan](#14-testing-plan)
15. [Performance & accessibility](#15-performance--accessibility)
16. [Future extensions](#16-future-extensions)

---

## 1. Overview

Aaroh currently uses **6 separate guide characters** (Aarohi, Ravi, Meera, Arjun, Priya, Kabir) that appear as static faces — either programmatic SVG or a single JPG per character. None of them react to what the app is doing: plan generation, onboarding, errors, or chat.

This plan replaces the multi-guide system with a **single focused mascot — Aarohi** — and makes her the expressive, ever-present face of Aaroh. Instead of spreading art and personality across 6 characters, all effort is concentrated on making one mascot come alive with a **deep set of expression states**.

This plan adds **animated presence** by:

1. Shipping **GIF loops** for continuous motion (idle blink, thinking, waving, celebrating, etc.)
2. Shipping **PNG snapshots** for one-shot expressions (happy, confused, proud, etc.)
3. Driving expression from a small **client-side state layer** (`useAvatar`)
4. Pairing every expression with a **speech bubble** so the mascot feels alive and helpful

**User-visible outcomes:**

```
Welcome screen     → Aarohi waves, greets user
Onboarding         → Aarohi guides through state pick, trip preferences
State selector     → Aarohi points at map, gives state tips
Trip preferences   → Aarohi encourages, shows excited expression
Plan generating    → Aarohi thinking GIF + status messages (replaces spinner)
Plan ready         → Aarohi celebrating GIF + "Your itinerary is ready!"
Plan failed        → Aarohi confused PNG + retry prompt
Home tabs          → Aarohi FAB with idle GIF + contextual tips (GuideCompanion)
Empty states       → Aarohi curious or suggesting, encouraging exploration
```

No backend changes are required for v1. All avatar state is client-side.

---

## 2. Goals & non-goals

### Goals

- One mascot (Aarohi) that feels **present** everywhere in the app
- Deep set of **numerous expression states** so the mascot never feels repetitive
- Mascot **guides** users through onboarding (welcome → state pick → trip prefs)
- Expression changes are **instant and predictable** from app events
- Simplified identity: no guide selector needed — Aarohi is always your companion
- Beginner-friendly asset workflow: drop PNG/GIF files, register in one constants file
- Graceful fallback to existing SVG vector avatar when expression art is missing

### Non-goals (v1)

- Multiple selectable guides (removed — single mascot approach)
- Lip-sync to TTS or streaming chat text
- 3D avatars (Ready Player Me, VRM)
- Rive / Lottie authoring pipeline
- Per-user custom avatar upload
- Server-driven avatar state or WebSocket presence
- Video-based avatars (MP4 loops) — GIF is sufficient for demo

---

## 3. Why PNG + GIF (not Rive)

| Approach | Beginner effort | Demo quality | Fits existing art |
|----------|----------------|--------------|-------------------|
| **PNG + GIF swap** | Low — export files, drop in folder | Good | Yes — extend current JPGs |
| Lottie | Medium — find/create JSON animations | Great | Only if art matches |
| Rive | High — rig layers in Rive Editor | Best | Requires full re-rig |

**Decision:** PNG + GIF expression swapping.

- **GIF** for loops that need motion: `idle`, `thinking`, `waving`, `talking`, `celebrating`, `searching`, `dancing`
- **PNG** for static moments: `happy`, `confused`, `pointing`, `proud`, `sleepy`, `surprised`, `curious`, `encouraging`, `sad`, `love`, `cool`, `mindblown`
- **`expo-image`** is already installed and handles GIF playback well on iOS, Android, and web
- **`react-native-reanimated`** is already installed for fade/scale transitions between expressions

This gets ~80% of the "animated presence" feel with almost no new tooling. By focusing on one mascot, we can invest in a **much richer expression library** (20+ states vs 5 per guide).

---

## 4. Current state

### 4.1 Existing avatar system

| File | What it does today |
|------|-------------------|
| `apps/frontend/components/guide/GuideAvatar.tsx` | Renders SVG vector avatar OR static JPG from `getGuideArt()` |
| `apps/frontend/constants/guideArt.ts` | Static image registry: `GUIDE_ART` keyed by `id-gender-age` |
| `apps/frontend/constants/guides.ts` | Guide metadata: name, role, color, greeting, tips (6 guides) |
| `apps/frontend/components/guide/GuideCompanion.tsx` | Floating FAB + speech bubble on tab screens; **static** avatar |
| `apps/frontend/stores/appStore.ts` | Global `guide` object (id, gender, ageGroup, color, tips) |

### 4.2 Where avatars appear today (all static)

| Screen | File | Current behaviour |
|--------|------|-------------------|
| Guide selector | `app/guide-selector.tsx` | Static preview avatar in ring (to be removed/simplified) |
| State selector | `app/state-selector.tsx` | Small static avatar in header |
| Trip preferences | `app/trip-preferences.tsx` | Static avatar in header |
| Itinerary loading | `app/itinerary.tsx` | Static avatar + `ActivityIndicator` spinner |
| Itinerary error | `app/itinerary.tsx` | Emoji (`🧭` / `⏳`), no guide face |
| Home tabs | `app/(tabs)/_layout.tsx` | `GuideCompanion` FAB with static avatar |

### 4.3 Onboarding flow (route order — simplified)

**Before (with guide selector):**

```
index.tsx → welcome → guide-selector → state-selector → trip-preferences → itinerary → (tabs)
```

**After (single mascot — guide-selector removed or becomes an "about Aarohi" introduction):**

```
index.tsx → welcome → state-selector → trip-preferences → itinerary → (tabs)
```

Defined in `app/_layout.tsx` with `initialRouteName="welcome"`.

### 4.4 Gap

There is no concept of **expression** or **activity status**. `GuideAvatar` always renders the same face. Loading screens use a generic spinner instead of a mascot-driven experience. The 6 guides dilute personality — none feels fully fleshed out.

---

## 5. Architecture

### 5.1 High-level diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                        App screens                               │
│  welcome · state-selector · trip-preferences                     │
│  itinerary (loading/success/error) · (tabs) + GuideCompanion    │
└────────────────────────────┬────────────────────────────────────┘
                             │ calls
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│  useAvatar() hook                                                │
│  setExpression(expr) · speak(text, ms?) · react(event) · dismiss │
└────────────────────────────┬────────────────────────────────────┘
                             │ reads/writes
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│  avatarStore (extend appStore or separate module)                │
│  expression: AvatarExpression                                    │
│  message: string | null                                          │
│  visible: boolean                                                │
│  activityStatus: idle | thinking | success | error               │
└────────────────────────────┬────────────────────────────────────┘
                             │ consumed by
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│  Render components                                               │
│  MascotAvatar (expression prop) · SpeechBubble                   │
│  AvatarLoadingScreen · AvatarGuideOverlay · GuideCompanion       │
└────────────────────────────┬────────────────────────────────────┘
                             │ resolves art via
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│  mascotArt.ts                                                    │
│  MASCOT_EXPRESSIONS: Record<AvatarExpression, ImageSource>       │
│  getMascotExpression(expression)                                 │
└─────────────────────────────────────────────────────────────────┘
```

### 5.2 Data flow — plan generation loading

```
User taps "Plan trip"
  → router.replace("/itinerary")
  → useApiQuery starts (loading=true)
  → avatar.setExpression("thinking")
  → avatar.speak("Crafting your perfect trip to Rajasthan…")
  → AvatarLoadingScreen shows thinking.gif + speech bubble

API returns success
  → avatar.setExpression("celebrating")
  → avatar.speak("Your itinerary is ready!")
  → brief delay (1.5s) → avatar.setExpression("idle")
  → itinerary content renders

API returns error
  → avatar.setExpression("confused")
  → avatar.speak("Hmm, something went wrong. Let's try again.")
```

### 5.3 Fallback chain

Since we only have one mascot, fallback is simpler:

```
1. MASCOT_EXPRESSIONS[expression]        ← expression GIF/PNG
2. MASCOT_EXPRESSIONS["idle"]            ← default expression
3. Static Aarohi JPG (existing)          ← legacy fallback
4. SVG vector avatar in MascotAvatar.tsx  ← built-in fallback
```

Any missing expression degrades gracefully to the idle state.

---

## 6. Avatar expression model

### 6.1 Expression enum — comprehensive mascot states

With a single mascot, we can invest in a **much richer expression library**:

```ts
export type AvatarExpression =
  // === Core states (GIF loops) ===
  | "idle"           // gentle blink/breath loop — default resting state
  | "thinking"       // planning / loading loop — hand on chin, looking up
  | "waving"         // welcome / greeting — one hand wave
  | "talking"        // mouth moving while message visible
  | "celebrating"    // arms up, confetti energy — plan ready, success
  | "searching"      // looking around, scanning — browsing/filtering
  | "dancing"        // happy wiggle loop — festive moments, celebrations
  | "typing"         // fingers moving — AI generating content

  // === Emotion snapshots (PNG) ===
  | "happy"          // big smile, warm eyes — general positive feedback
  | "confused"       // raised eyebrow, head tilt — error states
  | "pointing"       // directing attention — map, feature highlight
  | "proud"          // chest out, confident smile — trip plan looks great
  | "sleepy"         // droopy eyes, yawn — late night usage, empty states
  | "surprised"      // wide eyes, open mouth — unexpected results
  | "curious"        // leaning forward, interested — exploring new content
  | "encouraging"    // thumbs up, warm smile — form filling, preferences
  | "sad"            // downcast eyes — no results, connection lost
  | "love"           // heart eyes — favouriting, wishlisting
  | "cool"           // sunglasses, confident — adventure/outdoor plans
  | "mindblown"      // head exploding gesture — amazing discovery
  | "grateful"       // namaste pose, humble smile — thank you moments
  | "nervous"        // biting lip, fidgeting — loading taking too long
  | "determined"     // focused eyes, clenched fist — retry, try again;
```

### 6.2 App event → expression mapping

| App event | Expression | Format | Auto-revert |
|---------|------------|--------|-------------|
| App idle / tabs open | `idle` | GIF | — |
| Trip plan loading | `thinking` | GIF | until load completes |
| Plan generation success | `celebrating` → `proud` | GIF → PNG | → `idle` after 2s |
| Plan generation error | `confused` | PNG | until user retries |
| Welcome screen | `waving` | GIF | → `idle` after 3s |
| State selector (map focus) | `pointing` | PNG | while state selected |
| State selector (browsing) | `curious` | PNG | while browsing |
| Trip preferences (filling) | `encouraging` | PNG | while on screen |
| Plan looks great | `proud` | PNG | → `idle` after 2s |
| Loading taking >10s | `nervous` | PNG | until load completes |
| Empty search results | `sad` | PNG | until new search |
| User favourites something | `love` | PNG | → `idle` after 1.5s |
| Adventure trip planned | `cool` | PNG | → `idle` after 2s |
| Amazing destination found | `mindblown` | PNG | → `idle` after 2s |
| Retry after error | `determined` | PNG | until action completes |
| Late night (after 11pm) | `sleepy` | PNG | idle override |
| Festival-related content | `dancing` | GIF | while viewing |
| AI generating text | `typing` | GIF | while streaming |
| Browsing destinations | `searching` | GIF | while scrolling |
| Thank you / feedback | `grateful` | PNG | → `idle` after 2s |
| Unexpected good result | `surprised` | PNG | → `idle` after 2s |
| Rate limit (429) | `confused` | PNG | until retry |
| Speech bubble visible | `talking` | GIF | while `message` is set |

### 6.3 Activity status (derived)

```ts
export type AvatarActivityStatus = "idle" | "thinking" | "success" | "error";

// Derived from expression — useful for presence chip UI
function expressionToStatus(expr: AvatarExpression): AvatarActivityStatus {
  if (["thinking", "searching", "typing", "nervous"].includes(expr)) return "thinking";
  if (["happy", "celebrating", "proud", "love", "cool", "mindblown", "grateful", "surprised", "dancing"].includes(expr)) return "success";
  if (["confused", "sad"].includes(expr)) return "error";
  return "idle";
}
```

### 6.4 `react()` convenience helper

Maps semantic events to expression + default copy:

```ts
avatar.react("planStart", { destination: "Rajasthan" });
// → thinking + "Crafting your perfect trip to Rajasthan…"

avatar.react("planSuccess");
// → celebrating + "Your itinerary is ready!" → proud → idle

avatar.react("planError", { rateLimited: true });
// → confused + "AI request limit reached. Try again in a few minutes."

avatar.react("welcome");
// → waving + "Namaste! I'll show you the soul of India."

avatar.react("onboardingStep", { step: "state" });
// → pointing + "Tap a state on the map to begin!"

avatar.react("favourite");
// → love + "Great taste! Saved to your wishlist."

avatar.react("emptyResults");
// → sad + "Hmm, no results found. Try a different search?"

avatar.react("retry");
// → determined + "Let's try that again!"

avatar.react("lateNight");
// → sleepy + "Burning the midnight oil planning your trip?"

avatar.react("festivalContent");
// → dancing + "Time to celebrate!"
```

---

## 7. Asset pipeline

### 7.1 Where to put files

Since we have a single mascot, the asset directory is clean and flat:

```
apps/frontend/assets/mascot/
  README.md                              (NEW — asset guide)
  aarohi.jpg                             (existing static, moved from guides/)

  # GIF loops (core animations)
  idle.gif
  thinking.gif
  waving.gif
  talking.gif
  celebrating.gif
  searching.gif
  dancing.gif
  typing.gif

  # PNG snapshots (emotion states)
  happy.png
  confused.png
  pointing.png
  proud.png
  sleepy.png
  surprised.png
  curious.png
  encouraging.png
  sad.png
  love.png
  cool.png
  mindblown.png
  grateful.png
  nervous.png
  determined.png
```

### 7.2 File format rules

| Format | Use for | Spec |
|--------|---------|------|
| **GIF** | `idle`, `thinking`, `waving`, `talking`, `celebrating`, `searching`, `dancing`, `typing` | Looping, transparent background, ≤500 KB, 256–512 px square |
| **PNG** | `happy`, `confused`, `pointing`, `proud`, `sleepy`, `surprised`, `curious`, `encouraging`, `sad`, `love`, `cool`, `mindblown`, `grateful`, `nervous`, `determined` | Transparent background, 512×512 or larger, centered character |
| **JPG** | Legacy static fallback | Keep existing files; no change required |

### 7.3 Naming convention

Since there's only one mascot, file names are simply the expression name:

```
<expression>.<ext>

Examples:
  idle.gif
  thinking.gif
  happy.png
  confused.png
```

No need for `id-gender-age` prefixes — there's only Aarohi.

### 7.4 Creating assets (designer brief)

**Single mascot — Aarohi** — all effort goes into one character with maximum expressiveness.

#### Priority 1 (Must-have for v1)

| Expression | Motion | Format | Notes |
|------------|--------|--------|-------|
| `idle` | Subtle blink or breath | GIF | 2–3 s loop, seamless |
| `thinking` | Eyes up, hand on chin OR looking at phone | GIF | Loop while loading |
| `waving` | One hand wave | GIF | Loop or 1-shot GIF |
| `happy` | Big smile, warm eyes | PNG | General positive |
| `confused` | Raised eyebrow, head tilt, shrug | PNG | Error states |
| `pointing` | Hand/finger directing attention | PNG | Map, feature highlight |
| `encouraging` | Thumbs up, warm smile | PNG | Form filling, prefs |

#### Priority 2 (Should-have for rich feel)

| Expression | Motion | Format | Notes |
|------------|--------|--------|-------|
| `celebrating` | Arms up, confetti energy | GIF | Plan ready, big success |
| `proud` | Chest out, confident smile | PNG | Trip looks great |
| `curious` | Leaning forward, interested look | PNG | Exploring content |
| `sad` | Downcast eyes, slight frown | PNG | No results, error |
| `determined` | Focused eyes, slight nod | PNG | Retry, try again |
| `love` | Heart eyes or holding heart | PNG | Favouriting |
| `surprised` | Wide eyes, open mouth | PNG | Unexpected results |

#### Priority 3 (Nice-to-have for delight)

| Expression | Motion | Format | Notes |
|------------|--------|--------|-------|
| `talking` | Mouth movement loop | GIF | While speech bubble visible |
| `searching` | Looking around, scanning | GIF | Browsing/filtering |
| `dancing` | Happy wiggle/sway | GIF | Festive moments |
| `typing` | Fingers moving | GIF | AI generating content |
| `sleepy` | Droopy eyes, yawn pose | PNG | Late night usage |
| `cool` | Sunglasses, confident lean | PNG | Adventure plans |
| `mindblown` | Head exploding gesture | PNG | Amazing discovery |
| `grateful` | Namaste pose, humble smile | PNG | Thank you |
| `nervous` | Biting lip, fidgeting | PNG | Loading too long |

**Tools:** Figma export, Canva GIF maker, ezgif.com for optimization, or commission short loops from existing character illustrations.

### 7.5 Register in code

Metro cannot load images by dynamic string. Every file needs a static `require()` in `mascotArt.ts`:

```ts
import type { ImageSource } from "expo-image";
import type { AvatarExpression } from "./avatarExpressions";

export const MASCOT_EXPRESSIONS: Partial<Record<AvatarExpression, ImageSource>> = {
  // GIF loops
  idle:         require("../assets/mascot/idle.gif"),
  thinking:     require("../assets/mascot/thinking.gif"),
  waving:       require("../assets/mascot/waving.gif"),
  celebrating:  require("../assets/mascot/celebrating.gif"),
  // ... add as assets become available

  // PNG snapshots
  happy:        require("../assets/mascot/happy.png"),
  confused:     require("../assets/mascot/confused.png"),
  pointing:     require("../assets/mascot/pointing.png"),
  encouraging:  require("../assets/mascot/encouraging.png"),
  // ... add as assets become available
};

export const MASCOT_FALLBACK: ImageSource = require("../assets/mascot/aarohi.jpg");

export function getMascotExpression(expression: AvatarExpression): ImageSource {
  return MASCOT_EXPRESSIONS[expression] ?? MASCOT_EXPRESSIONS["idle"] ?? MASCOT_FALLBACK;
}
```

---

## 8. File structure

### 8.1 New files

```
apps/frontend/
├── constants/
│   ├── avatarExpressions.ts       # AvatarExpression type, event→expression map, default copy
│   └── mascotArt.ts               # MASCOT_EXPRESSIONS registry, getMascotExpression()
├── stores/
│   └── avatarStore.ts             # expression, message, speak(), setExpression(), react()
├── hooks/
│   └── useAvatar.ts               # thin hook over avatarStore
├── components/
│   └── guide/
│       ├── MascotAvatar.tsx       # NEW — single-mascot avatar with expression prop
│       ├── SpeechBubble.tsx       # NEW — reusable bubble (extract from GuideCompanion)
│       ├── AvatarLoadingScreen.tsx # NEW — full-screen overlay for async work
│       ├── AvatarGuideOverlay.tsx  # NEW — corner guide for onboarding screens
│       └── GuideCompanion.tsx     # MODIFY — wire expression + SpeechBubble, use MascotAvatar
└── assets/
    └── mascot/
        └── (expression GIFs/PNGs)
```

### 8.2 Modified files

| File | Change |
|------|--------|
| `components/guide/GuideAvatar.tsx` | Deprecate or thin wrapper around `MascotAvatar` for backward compat |
| `components/guide/GuideCompanion.tsx` | Use `useAvatar`, animated idle GIF, `SpeechBubble`, `MascotAvatar` |
| `app/itinerary.tsx` | Replace spinner loading UI with `AvatarLoadingScreen`; wire `react()` |
| `app/state-selector.tsx` | `pointing` when state selected; guide tip via `speak()` |
| `app/trip-preferences.tsx` | `encouraging` in header; `speak()` on mount |
| `app/welcome.tsx` | Aarohi introduction with `waving`; skip guide-selector |
| `app/_layout.tsx` | Remove `guide-selector` route (or make optional) |
| `constants/guides.ts` | Simplify to single mascot config or keep for backward compat |

### 8.3 Removed / deprecated files

| File | Action |
|------|--------|
| `app/guide-selector.tsx` | Remove or convert to "Meet Aarohi" intro screen |
| `constants/guideArt.ts` | Deprecate; replaced by `mascotArt.ts` |

---

## 9. Component specifications

### 9.1 `MascotAvatar` (new)

Single-mascot version of `GuideAvatar` — simpler, no `id`/`gender`/`age` resolution.

**Props:**

```ts
interface MascotAvatarProps {
  expression?: AvatarExpression; // default: "idle"
  size?: number;                 // default: 80
  style?: ViewStyle;
  showRing?: boolean;            // accent ring around avatar
  ringColor?: string;            // default: Aarohi's #FF6B35
}
```

**Behaviour:**

1. Call `getMascotExpression(expression)`
2. Render with `expo-image` `Image` (supports GIF autoplay)
3. Else fall back to static `aarohi.jpg`
4. On expression change → `FadeIn` transition via Reanimated (150ms)

**Key implementation:**

```tsx
import { Image } from "expo-image";
import { getMascotExpression } from "../../constants/mascotArt";

<Image
  source={getMascotExpression(expression)}
  style={{ width: size, height: size, borderRadius: size / 2 }}
  contentFit="cover"
  transition={150}
/>
```

### 9.2 `avatarStore.ts`

Extend the existing dependency-free store pattern in `appStore.ts` (no need to add Zustand).

```ts
interface AvatarState {
  expression: AvatarExpression;
  message: string | null;
  visible: boolean;
  messageTimer: ReturnType<typeof setTimeout> | null;
}

// Actions
setExpression(expr: AvatarExpression): void;
speak(text: string, durationMs?: number): void;  // default 4000ms, then clear message
dismiss(): void;                                   // clear message, expression → idle
react(event: AvatarEvent, ctx?: AvatarEventContext): void;
```

`speak()` should:
- Set `message` to text
- Optionally set expression to `talking` (v1.1)
- Auto-clear message after `durationMs`
- On clear → revert expression to previous non-talking state or `idle`

### 9.3 `useAvatar.ts`

```ts
export function useAvatar() {
  const expression = useAvatarStore((s) => s.expression);
  const message = useAvatarStore((s) => s.message);
  const visible = useAvatarStore((s) => s.visible);
  return {
    expression,
    message,
    visible,
    setExpression: avatarStore.setExpression,
    speak: avatarStore.speak,
    dismiss: avatarStore.dismiss,
    react: avatarStore.react,
  };
}
```

### 9.4 `SpeechBubble.tsx`

Extract bubble UI from `GuideCompanion.tsx` into a shared component.

**Props:**

```ts
interface SpeechBubbleProps {
  message: string;
  color?: string;          // accent — defaults to Aarohi's #FF6B35
  onNext?: () => void;    // optional "Next tip →"
  nextLabel?: string;
  position?: "bottom-right" | "bottom-left" | "top" | "center";
}
```

Uses existing styles: dark glass background, accent border, `FadeInDown` entrance.

### 9.5 `AvatarLoadingScreen.tsx`

Full-screen overlay used during trip plan generation (and future async AI tasks).

**Props:**

```ts
interface AvatarLoadingScreenProps {
  destination?: string;
  statusLines?: string[];   // rotating sub-messages
  accent?: string;          // defaults to #FF6B35
}
```

**Layout:**

```
┌─────────────────────────────────────────┐
│                                         │
│         [thinking GIF — 120px]          │
│                                         │
│    ┌─────────────────────────────┐      │
│    │ Aarohi · Your Travel Guide  │      │
│    │ Crafting your perfect trip  │      │
│    │ to Rajasthan…               │      │
│    └─────────────────────────────┘      │
│                                         │
│    Multi-agent planner: weather → …     │  ← rotating status line
│                                         │
└─────────────────────────────────────────┘
```

**Replaces:** `ActivityIndicator` + static avatar in `itinerary.tsx` loading branch.

**Optional:** Rotate `statusLines` every 2.5s (weather → travel → hotels → itinerary → budget → critic).

### 9.6 `AvatarGuideOverlay.tsx`

Lightweight corner presence for onboarding screens (state-selector, trip-preferences).

**Props:**

```ts
interface AvatarGuideOverlayProps {
  expression?: AvatarExpression;
  message?: string;
  position?: "bottom-left" | "bottom-right";
}
```

Smaller than `GuideCompanion` FAB — meant for inline guidance during a flow, not persistent across tabs.

### 9.7 `GuideCompanion` (modified)

Changes:
- Replace `GuideAvatar` with `MascotAvatar`
- Read `expression` from `avatarStore` (default `idle`)
- Pass `expression` to `MascotAvatar`
- Use shared `SpeechBubble` component
- Hardcoded Aarohi identity (name, role, tips)
- When bubble opens with a message → optionally bump to `talking` expression

---

## 10. Screen integration map

### 10.1 `app/welcome.tsx`

| Trigger | Expression | Message |
|---------|------------|---------|
| Screen mount | `waving` | "Namaste! I'm Aarohi, your travel guide." |
| After 2s | `happy` | "Let's explore India together!" |

Aarohi introduces herself — no guide selector needed.

### 10.2 `app/state-selector.tsx`

| Trigger | Expression | Message |
|---------|------------|---------|
| Screen mount | `curious` | "Tap a state on the map to begin your journey." |
| State selected | `pointing` | State greeting from `GREETINGS` map |
| Continue pressed | `happy` | "Great choice! Let's plan your trip." |

### 10.3 `app/trip-preferences.tsx`

| Trigger | Expression | Message |
|---------|------------|---------|
| Screen mount | `encouraging` | "Tell me about your dream trip — I'll handle the rest." |
| Header avatar | `idle` | — |

### 10.4 `app/itinerary.tsx` (highest priority)

| Trigger | Expression | Message |
|---------|------------|---------|
| `loading === true` | `thinking` | "Crafting your perfect trip to {destination}…" |
| Loading >10s | `nervous` | "Still working on it… this one's special!" |
| `loading` sub-status | `typing` | Rotate agent pipeline messages |
| Success (plan loaded) | `celebrating` → `proud` → `idle` | "Your itinerary is ready!" |
| Error | `confused` | Error-specific copy |
| Rate limit 429 | `sad` | "AI request limit reached. Try again in a few minutes." |
| User taps retry | `determined` | "Let's give it another shot!" |

**Before (current):**

```tsx
if (loading) {
  return (
    <LinearGradient ...>
      <GuideAvatar ... />           {/* static */}
      <ActivityIndicator ... />     {/* generic spinner */}
      <Text>Crafting your perfect trip…</Text>
    </LinearGradient>
  );
}
```

**After:**

```tsx
if (loading) {
  return (
    <AvatarLoadingScreen
      destination={planDestination}
      accent="#FF6B35"
      statusLines={PLANNER_STATUS_LINES}
    />
  );
}

// In useEffect watching loading/error/plan:
useEffect(() => {
  if (loading) avatar.react("planStart", { destination: planDestination });
  else if (error) avatar.react("planError", { rateLimited: error.status === 429 });
  else if (plan) avatar.react("planSuccess");
}, [loading, error, plan]);
```

### 10.5 `app/(tabs)/_layout.tsx` — GuideCompanion

| Trigger | Expression | Message |
|---------|------------|---------|
| FAB visible | `idle` GIF | Cycles Aarohi's tips on tap |
| Bubble open | `idle` or `talking` | Current tip / greeting |
| Late night (>11pm) | `sleepy` | "Burning the midnight oil?" |

No route changes needed — `GuideCompanion` is already mounted here.

---

## 11. Copy & messaging

### 11.1 Default messages by event

| Event key | Default message |
|-----------|----------------|
| `planStart` | "Crafting your perfect trip to {destination}…" |
| `planSuccess` | "Your itinerary is ready! Let's explore." |
| `planError` | "Hmm, something went wrong. Let's try again." |
| `planRateLimited` | "AI request limit reached. Please try again in a few minutes." |
| `welcome` | "Namaste! I'm Aarohi, your travel guide." |
| `onboardingState` | "Tap a state on the map to begin your journey." |
| `onboardingPrefs` | "Tell me about your dream trip — dates, budget, and style." |
| `favourite` | "Great taste! Saved to your wishlist." |
| `emptyResults` | "Hmm, no results found. Try a different search?" |
| `retry` | "Let's give it another shot!" |
| `lateNight` | "Burning the midnight oil planning your trip?" |
| `festivalContent` | "Time to celebrate! India's festivals are magical." |
| `amazing` | "Wow, what a find! This place is incredible." |
| `thankYou` | "Dhanyavaad! Happy to help. 🙏" |
| `packingStart` (v1.1) | "Potli is packing for your trip…" |
| `packingSuccess` (v1.1) | "Your packing list is ready!" |

### 11.2 Planner status rotation (itinerary loading)

Reuse existing copy from `itinerary.tsx`:

```
Multi-agent planner: weather → travel → hotels → itinerary → budget → critic
```

Cycle each segment highlight every 2.5s for a "working" feel without new assets.

---

## 12. Implementation phases

The implementation is structured into **7 sequential phases**. Each phase produces a self-contained, testable milestone that delivers user-facing progress while keeping engineering decoupled from asset delivery:

- **Zero-asset decoupling:** Engineering begins in Phase 1 without waiting for new graphics (using multi-tiered fallback to existing art).
- **Early high-impact delivery:** The primary user friction point (static loading spinner in trip generation) is resolved in Phase 2.
- **Progressive asset onboarding:** The 7 must-have core assets are introduced in Phase 3 before broadening out to all 22 states in Phase 6.

### 12.1 Phase overview & timeline

| Phase | Title | Objective & Key Deliverables | Dependencies | Dev Estimate |
|-------|-------|------------------------------|--------------|--------------|
| **Phase 1** | **Core Foundation & State Engine** | `avatarExpressions.ts`, `mascotArt.ts`, `avatarStore.ts`, `useAvatar.ts`, `MascotAvatar.tsx`, asset folder scaffolding (100% functional with fallback art) | None | 1 day |
| **Phase 2** | **High-Impact Loading Experience** | `SpeechBubble.tsx`, `AvatarLoadingScreen.tsx`, wire `itinerary.tsx` loading/success/error reactions | Phase 1 | 1 day |
| **Phase 3** | **Priority 1 Core Mascot Assets** | Integrate 7 core GIFs/PNGs (`idle`, `thinking`, `waving`, `happy`, `confused`, `pointing`, `encouraging`), verify GIF autoplay and cross-fade | Phase 1 & 2 | 1–2 days (design) + 0.5 day (eng) |
| **Phase 4** | **Onboarding & Identity Consolidation** | `AvatarGuideOverlay.tsx`, wire `welcome.tsx`, `state-selector.tsx`, `trip-preferences.tsx`, retire guide picker in `_layout.tsx` | Phase 3 | 1 day |
| **Phase 5** | **Ambient In-App Companion** | Refactor `GuideCompanion.tsx` with `MascotAvatar` + `avatarStore`, idle loop in FAB, deprecate `GuideAvatar.tsx` | Phase 3 | 0.5 day |
| **Phase 6** | **Expression Library Expansion** | Add Priority 2 & 3 assets (15 remaining expressions), wire semantic reactions (wishlist, late night, errors, retry) | Phase 4 & 5 | 1–2 days (design) + 1 day (eng) |
| **Phase 7** | **Performance, Accessibility & Polish** | OS `reducedMotion` support, `accessibilityLabel`, GIF compression, timer cleanup audit, cross-platform QA | Phase 6 | 1 day |

**Total Engineering Effort:** ~5–6 developer days  
**Total Art/Asset Sourcing:** ~2–4 design days (can run concurrently with engineering)

---

### 12.2 Phase 1: Core Foundation & State Engine (Zero-Asset Ready)

**Objective:**  
Build the underlying type system, multi-tiered fallback art registry, client-side store, custom hook, and avatar renderer. The entire engine must function seamlessly using the existing `aarohi.jpg` fallback so frontend developers can begin work without waiting for new GIF/PNG assets.

- **Prerequisites:** None.
- **Files Created:**
  - `apps/frontend/constants/avatarExpressions.ts`
  - `apps/frontend/constants/mascotArt.ts`
  - `apps/frontend/stores/avatarStore.ts`
  - `apps/frontend/hooks/useAvatar.ts`
  - `apps/frontend/components/guide/MascotAvatar.tsx`
  - `apps/frontend/assets/mascot/README.md`
- **Files Modified / Relocated:**
  - Copy/symlink existing `apps/frontend/assets/guides/aarohi.jpg` → `apps/frontend/assets/mascot/aarohi.jpg`

**Key implementation details:**
1. Define `AvatarExpression` union type (22 states) and semantic event types in `avatarExpressions.ts`.
2. Implement `getMascotExpression(expr)` in `mascotArt.ts` with a resilient fallback chain: `MASCOT_EXPRESSIONS[expr] ?? MASCOT_EXPRESSIONS["idle"] ?? MASCOT_FALLBACK`.
3. Create `avatarStore.ts` using the project's lightweight store pattern:
   - State: `expression`, `message`, `visible`, `messageTimer`.
   - Actions: `setExpression()`, `speak(text, durationMs?)`, `dismiss()`, `react(event, ctx?)`.
   - Built-in timer clearing to prevent race conditions or zombie messages.
4. Build `MascotAvatar.tsx` using `expo-image` for high-performance rendering and autoplaying loops, wrapped in Reanimated fade transitions (150ms) and optional accent rings.

**Exit Criteria & Verification:**
- [ ] Calling `avatar.setExpression("thinking")` updates state without crashing.
- [ ] `MascotAvatar` successfully falls back to `aarohi.jpg` when GIF/PNG files are not yet present.
- [ ] `speak("Test")` sets message and automatically clears after the specified timeout.

---

### 12.3 Phase 2: High-Impact Plan Generation & Loading Experience

**Objective:**  
Transform the app's primary waiting state — trip plan generation in `itinerary.tsx` — from a generic `ActivityIndicator` spinner into an engaging, personality-driven mascot experience.

- **Prerequisites:** Phase 1 completed.
- **Files Created:**
  - `apps/frontend/components/guide/SpeechBubble.tsx`
  - `apps/frontend/components/guide/AvatarLoadingScreen.tsx`
- **Files Modified:**
  - `apps/frontend/app/itinerary.tsx`
  - `apps/frontend/constants/avatarExpressions.ts` (add `PLANNER_STATUS_LINES`)

**Key implementation details:**
1. Extract and standardize `SpeechBubble.tsx`:
   - Dark glassmorphic background, theme-matched accent border (`#FF6B35`), optional pointer tip, entrance animation (`FadeInDown`).
2. Implement `AvatarLoadingScreen.tsx`:
   - Centers `MascotAvatar` with expression (defaults to `"thinking"`).
   - Displays dynamic speech bubble with destination-specific copy ("Crafting your perfect trip to {destination}…").
   - Rotates through multi-agent status lines every 2.5s (weather → travel → hotels → itinerary → budget → critic).
3. Update `app/itinerary.tsx`:
   - Replace the loading conditional with `<AvatarLoadingScreen />`.
   - Wire `useEffect` triggers to call `avatar.react("planStart")`, `avatar.react("planSuccess")`, and `avatar.react("planError")`.
   - On success: flash `"celebrating"` GIF → transition to `"proud"` → reveal itinerary.
   - On failure: transition to `"confused"` PNG with retry CTA.

**Exit Criteria & Verification:**
- [ ] Navigating to `/itinerary` shows Aarohi thinking with animated rotating status lines instead of an `ActivityIndicator`.
- [ ] Successful API response triggers celebration sequence and transitions cleanly into the itinerary view.
- [ ] Network failure or rate limit renders error state with retry button without UI freezing.

---

### 12.4 Phase 3: Priority 1 Core Mascot Assets & Motion Verification

**Objective:**  
Integrate the 7 essential Priority 1 assets into the app, replacing static fallbacks for all primary paths, and validate GIF motion performance and cross-platform playback.

- **Prerequisites:** Phase 1 & Phase 2 completed; Priority 1 art assets delivered.
- **Target Assets (Priority 1):**
  - `apps/frontend/assets/mascot/idle.gif` (subtle breathing/blinking loop)
  - `apps/frontend/assets/mascot/thinking.gif` (chin resting, pondering loop)
  - `apps/frontend/assets/mascot/waving.gif` (friendly greeting loop)
  - `apps/frontend/assets/mascot/happy.png` (warm, celebratory smile)
  - `apps/frontend/assets/mascot/confused.png` (eyebrow raised, head tilt)
  - `apps/frontend/assets/mascot/pointing.png` (directing attention)
  - `apps/frontend/assets/mascot/encouraging.png` (thumbs up, enthusiastic)
- **Files Modified:**
  - `apps/frontend/constants/mascotArt.ts` (uncomment/register Priority 1 requires)

**Key implementation details:**
1. Place assets in `apps/frontend/assets/mascot/` matching the strict file naming convention.
2. Register required imports in `MASCOT_EXPRESSIONS`.
3. Validate asset specifications:
   - GIFs: transparent background, ≤500 KB, 256–512px square, seamless loop.
   - PNGs: transparent background, 512×512px, centered character framing.
4. Verify smooth cross-fading (150ms) between GIF and PNG without white flashes, aspect-ratio jumps, or layout shifts.

**Exit Criteria & Verification:**
- [ ] `thinking.gif` autoplays smoothly during itinerary loading on iOS, Android, and Web.
- [ ] Expression transitions (e.g. `thinking.gif` → `happy.png`) execute without flicker or layout jump.
- [ ] Missing expressions still degrade gracefully to `idle.gif` or `aarohi.jpg`.

---

### 12.5 Phase 4: Onboarding Flow & Single-Mascot Identity Consolidation

**Objective:**  
Unify the onboarding experience around Aarohi as the sole travel companion, retiring the legacy 6-guide selection screen and embedding contextual mascot guidance across all onboarding stages.

- **Prerequisites:** Phase 3 completed.
- **Files Created:**
  - `apps/frontend/components/guide/AvatarGuideOverlay.tsx` (inline corner guide widget)
- **Files Modified:**
  - `apps/frontend/app/welcome.tsx`
  - `apps/frontend/app/state-selector.tsx`
  - `apps/frontend/app/trip-preferences.tsx`
  - `apps/frontend/app/_layout.tsx`
  - `apps/frontend/stores/appStore.ts`
  - `apps/frontend/constants/guides.ts`
- **Files Deprecated / Repurposed:**
  - `apps/frontend/app/guide-selector.tsx` (bypass or convert to "Meet Aarohi" intro)

**Key implementation details:**
1. **Welcome Screen (`welcome.tsx`):**
   - Aarohi greets the user with `waving.gif` and an introductory speech bubble ("Namaste! I'm Aarohi, your travel guide.").
   - Primary action routes directly to `state-selector`, bypassing `guide-selector`.
2. **State Selector (`state-selector.tsx`):**
   - Aarohi mounts with `curious.png`.
   - Selecting an Indian state shifts Aarohi to `pointing.png` and speaks state-specific greetings (e.g., "Namaskaram! Welcome to Kerala").
3. **Trip Preferences (`trip-preferences.tsx`):**
   - Header features Aarohi with `encouraging.png`.
   - Initial speech bubble encourages user input ("Tell me about your dream trip — I'll handle the rest.").
4. **App Routing & Store Cleanup:**
   - Update `_layout.tsx` to streamline the onboarding stack.
   - Ensure `appStore` defaults to Aarohi's identity permanently, avoiding legacy guide selection lookups.

**Exit Criteria & Verification:**
- [x] End-to-end onboarding runs: `welcome` → `state-selector` → `trip-preferences` → `itinerary` without visiting `guide-selector`.
- [x] Aarohi actively responds to user interactions on each screen with appropriate expressions and messages.
- [x] Legacy guide state references do not cause errors or missing avatar graphics.

---

### 12.6 Phase 5: Ambient In-App Companion & Tab Integration

**Objective:**  
Integrate the animated mascot into the primary tab navigation via the persistent `GuideCompanion` floating action button (FAB), providing an ambient, reactive presence throughout everyday app usage.

- **Prerequisites:** Phase 3 completed.
- **Files Modified:**
  - `apps/frontend/components/guide/GuideCompanion.tsx`
  - `apps/frontend/components/guide/GuideAvatar.tsx` (convert to thin backward-compatible wrapper)
  - `apps/frontend/constants/guideArt.ts` (deprecate with forwarders)

**Key implementation details:**
1. Refactor `GuideCompanion.tsx`:
   - Replace static `GuideAvatar` with `MascotAvatar`.
   - Subscribe to `useAvatar()`: display current `expression` (defaults to `idle.gif`) in the FAB.
   - Replace inline bubble markup with shared `SpeechBubble.tsx`.
   - Hardcode Aarohi's profile (name, accent color `#FF6B35`, and cultural tips).
   - Tapping the FAB cycles Aarohi's travel tips and triggers brief speech bubbles.
2. Backward Compatibility:
   - Retain `GuideAvatar.tsx` as a deprecated facade that forwards props to `MascotAvatar` to prevent breaking external screens.

**Exit Criteria & Verification:**
- [ ] `GuideCompanion` FAB displays looping `idle.gif` across all home tabs (`app/(tabs)/_layout.tsx`).
- [ ] Tapping the FAB opens `SpeechBubble` with tips and auto-dismisses after 4 seconds or on tap.
- [ ] Global avatar triggers (e.g., `speak()`) smoothly activate the companion bubble.

---

### 12.7 Phase 6: Expression Library Expansion (Enrichment & Delight States)

**Objective:**  
Expand Aarohi's emotional repertoire from the initial 7 core states to the full 22-expression spectrum, connecting micro-interactions and ambient app events to express delight, empathy, and responsiveness.

- **Prerequisites:** Phases 4 & 5 completed; Priority 2 & 3 art assets delivered.
- **Target Assets:**
  - **Priority 2 (Enrichment):** `celebrating.gif`, `proud.png`, `curious.png`, `sad.png`, `determined.png`, `love.png`, `surprised.png`.
  - **Priority 3 (Delight):** `talking.gif`, `searching.gif`, `dancing.gif`, `typing.gif`, `sleepy.png`, `cool.png`, `mindblown.png`, `grateful.png`, `nervous.png`.
- **Files Modified:**
  - `apps/frontend/constants/mascotArt.ts` (register full 22-expression catalog)
  - Screen/feature files for event triggers:
    - Favourites / wishlist actions → `avatar.react("favourite")` (`love.png`)
    - Empty search results → `avatar.react("emptyResults")` (`sad.png`)
    - Error retry actions → `avatar.react("retry")` (`determined.png`)
    - Long itinerary generation (>10s) → `avatar.setExpression("nervous")`
    - Late night app usage (>11:00 PM) → `avatar.react("lateNight")` (`sleepy.png`)
    - Festival and cultural discovery cards → `avatar.react("festivalContent")` (`dancing.gif`)

**Key implementation details:**
1. Import and wire all remaining assets in `MASCOT_EXPRESSIONS`.
2. Connect semantic event handlers in relevant hooks and components with automatic revert timeouts (e.g., revert to `idle` after 1.5s–3s).
3. Add ambient time-check in `useAvatar` / `GuideCompanion` to conditionally trigger `sleepy` during late-night sessions.

**Exit Criteria & Verification:**
- [ ] All 22 expressions registered and renderable.
- [ ] Tapping favorite triggers `love.png` flash for 1.5s, then gracefully reverts to `idle.gif`.
- [ ] Long wait times during generation switch from `thinking.gif` to `nervous.png`.
- [ ] Empty search states display `sad.png` with encouragement.

---

### 12.8 Phase 7: Performance, Accessibility & Production Hardening

**Objective:**  
Polish motion physics, audit resource utilization, enforce accessibility compliance, and conduct end-to-end stress tests across iOS, Android, and Web platforms.

- **Prerequisites:** Phase 6 completed.
- **Files Modified:**
  - `apps/frontend/components/guide/MascotAvatar.tsx`
  - `apps/frontend/components/guide/SpeechBubble.tsx`
  - `apps/frontend/stores/avatarStore.ts`

**Key implementation details:**
1. **Accessibility & Reduced Motion:**
   - Integrate `useReducedMotion()` from `react-native-reanimated`.
   - When motion reduction is enabled by the OS, automatically map GIF loop requests to static PNG equivalents (e.g., `idle.gif` → `happy.png`, `thinking.gif` → `curious.png`).
   - Add dynamic `accessibilityLabel` attributes (e.g., `"Aarohi, thinking about your itinerary"`).
2. **Timer Hygiene & Memory Audit:**
   - Audit all `setTimeout` in `avatarStore` and rotating intervals in `AvatarLoadingScreen` to ensure unmount cleanup.
   - Wrap `MascotAvatar` in `React.memo` to eliminate unnecessary re-renders when parent views update.
3. **Asset Optimization:**
   - Ensure all GIFs are compressed under 500 KB each.
   - Verify total asset bundle increase does not exceed 5 MB for all 22 expressions.
4. **Full Multi-Platform QA Pass:**
   - Validate on iOS Simulator/Device, Android Emulator/Device, and Web browser.

**Exit Criteria & Verification:**
- [ ] Enabling "Reduce Motion" in device settings replaces all GIF animations with static PNG alternatives.
- [ ] Screen readers announce avatar states and speech bubble contents accurately.
- [ ] Zero memory leaks or runaway timers detected after repeated navigation cycles.
- [ ] Stable 60fps animations across all tested screen transitions.

---

## 13. Developer task checklist

### Phase 1: Core Foundation & State Engine
- [x] Create `apps/frontend/constants/avatarExpressions.ts` (types, event mapping, default copy, helper functions)
- [x] Copy/move `assets/guides/aarohi.jpg` to `assets/mascot/aarohi.jpg`
- [x] Create `apps/frontend/assets/mascot/README.md` documenting format and naming conventions
- [x] Create `apps/frontend/constants/mascotArt.ts` with `MASCOT_FALLBACK` and `getMascotExpression()`
- [x] Create `apps/frontend/stores/avatarStore.ts` with timer cleanup, `speak`, `setExpression`, `react`, and `dismiss`
- [x] Create `apps/frontend/hooks/useAvatar.ts`
- [x] Create `apps/frontend/components/guide/MascotAvatar.tsx` with `expo-image`, Reanimated fade, and accent ring
- [x] Unit test fallback chain (unregistered expression → idle → `aarohi.jpg`)

### Phase 2: High-Impact Loading Experience
- [x] Extract `apps/frontend/components/guide/SpeechBubble.tsx` with glassmorphic styling and entrance animation
- [x] Create `apps/frontend/components/guide/AvatarLoadingScreen.tsx` with rotating planner status lines
- [x] Refactor `apps/frontend/app/itinerary.tsx` to replace `ActivityIndicator` with `AvatarLoadingScreen`
- [x] Wire `avatar.react("planStart")`, `planSuccess`, and `planError` in `itinerary.tsx`
- [x] Verify celebration transition (`celebrating` → `proud` → itinerary content)

### Phase 3: Priority 1 Core Mascot Assets
- [x] Add 7 Priority 1 assets to `assets/mascot/` (`idle.gif`, `thinking.gif`, `waving.gif`, `happy.png`, `confused.png`, `pointing.png`, `encouraging.png`)
- [x] Register Priority 1 static `require()` statements in `constants/mascotArt.ts`
- [x] Test GIF autoplay and looping behavior on iOS, Android, and Web
- [x] Verify 150ms cross-fade transition between GIF and PNG without layout flicker

### Phase 4: Onboarding & Identity Consolidation
- [x] Create `apps/frontend/components/guide/AvatarGuideOverlay.tsx`
- [x] Update `app/welcome.tsx` to introduce Aarohi with `waving.gif` and bypass guide selector
- [x] Update `app/state-selector.tsx` with `curious.png`, `pointing.png` on select, and spoken tips
- [x] Update `app/trip-preferences.tsx` with `encouraging.png` in header and prompt guidance
- [x] Update `app/_layout.tsx` navigation stack to remove/bypass `guide-selector`
- [x] Update `stores/appStore.ts` and `constants/guides.ts` to lock default guide to Aarohi
- [x] Deprecate or convert `app/guide-selector.tsx` into a "Meet Aarohi" screen

### Phase 5: Ambient In-App Companion
- [ ] Update `apps/frontend/components/guide/GuideCompanion.tsx` to use `MascotAvatar` and `avatarStore`
- [ ] Wire looping `idle.gif` into the floating companion button
- [ ] Wire `SpeechBubble.tsx` into companion for cycling travel tips on tap
- [ ] Wrap `apps/frontend/components/guide/GuideAvatar.tsx` as a deprecated facade forwarding to `MascotAvatar`
- [ ] Verify companion behavior and layout across all tab screens

### Phase 6: Expression Library Expansion
- [ ] Add 7 Priority 2 assets (`celebrating.gif`, `proud.png`, `curious.png`, `sad.png`, `determined.png`, `love.png`, `surprised.png`)
- [ ] Add 8 Priority 3 assets (`talking.gif`, `searching.gif`, `dancing.gif`, `typing.gif`, `sleepy.png`, `cool.png`, `mindblown.png`, `grateful.png`, `nervous.png`)
- [ ] Register all remaining expressions in `constants/mascotArt.ts`
- [ ] Wire `love.png` to destination wishlist/favorite button
- [ ] Wire `sad.png` to zero search results state
- [ ] Wire `determined.png` to error retry actions
- [ ] Wire `nervous.png` to long generation timeouts (>10s)
- [ ] Wire `sleepy.png` to late-night time check (>11:00 PM)
- [ ] Wire `dancing.gif` to festival content cards

### Phase 7: Performance, Accessibility & Polish
- [ ] Implement `useReducedMotion()` in `MascotAvatar.tsx` to swap GIFs with static PNGs
- [ ] Add dynamic, descriptive `accessibilityLabel` attributes to avatar components
- [ ] Optimize GIF compression (all files <500 KB, total asset footprint <5 MB)
- [ ] Audit timer lifecycles to prevent memory leaks on component unmount
- [ ] Wrap `MascotAvatar` with `React.memo`
- [ ] Perform full manual QA across iOS, Android, and Web platforms

---

## 14. Testing plan

### 14.1 Manual QA

| Scenario | Expected |
|----------|----------|
| Open itinerary with slow network | `thinking` GIF + speech bubble; no spinner |
| Loading >10 seconds | Expression shifts to `nervous` |
| Plan loads successfully | `celebrating` GIF → `proud` → content; message clears |
| Plan fails (backend down) | `confused` PNG + retry button |
| Plan rate limited (429) | `sad` + rate limit copy |
| User taps retry | `determined` + retry copy |
| Welcome screen | Aarohi `waving` + introduction |
| State selector — tap Kerala | `pointing` + "Namaskaram!" |
| Missing GIF file for expression | Falls back to idle GIF or static JPG (no crash) |
| GuideCompanion on home tab | `idle` GIF loops in FAB |
| Late night usage (after 11pm) | `sleepy` expression as idle override |
| User favourites a destination | `love` flash → `idle` |
| Rotate device / resize web | Avatar scales; bubble doesn't clip |

### 14.2 Unit tests (optional v1.1)

- `getMascotExpression()` fallback chain
- `avatarStore.react()` sets correct expression + message
- `speak()` clears message after timeout
- Time-based expression logic

### 14.3 Performance checks

- GIF file size < 500 KB each
- No memory leak from `speak()` timers (cleanup on unmount)
- `React.memo` on `MascotAvatar` to avoid unnecessary re-renders
- Total asset bundle increase < 5 MB for all 22 expressions

---

## 15. Performance & accessibility

### Performance

- Prefer **small GIFs** (256px) for FAB size; 512px for loading screen
- Use `expo-image` caching (default) — GIFs load once per session
- Don't mount `AvatarLoadingScreen` and tab `GuideCompanion` simultaneously
- Cancel `speak()` timers in `useEffect` cleanup
- Single mascot means **fewer total assets** than 6 guides × 5 expressions each

### Accessibility

- Speech bubble text is the primary information channel — don't rely on expression alone
- Add `accessibilityLabel` on `MascotAvatar`: e.g. "Aarohi, thinking"
- Respect `reduceMotion` OS setting: when enabled, use static PNG (`idle` → `happy.png`) instead of GIF

```tsx
import { useReducedMotion } from "react-native-reanimated";

const reducedMotion = useReducedMotion();
const effectiveExpression = reducedMotion && isGifExpression(expression)
  ? "idle"  // serve PNG fallback
  : expression;
```

---

## 16. Future extensions

| Feature | How it connects |
|---------|----------------|
| Potli packing list loading | `avatar.react("packingStart")` in packing-list screen |
| Conversational trip editor | `talking` GIF synced to streaming response length |
| TTS via `expo-speech` | Speak message aloud while `talking` expression plays |
| Lottie upgrade | Replace GIF slots with Lottie JSON in `MASCOT_EXPRESSIONS` |
| Seasonal expression variants | `idle-holi.gif`, `idle-diwali.gif` for festivals |
| Outfit changes | Different costumes per destination (Rajasthani, Kerala, etc.) |
| User mood detection | Adapt mascot expression to user engagement patterns |
| Multiple mascot skins | Let users unlock alternate mascot styles (same states, different art) |
| Mascot avatar builder | Let users customize Aarohi's outfit/accessories |

---

## Appendix A — Expression asset matrix (v1 full set)

All assets are for **Aarohi** — the single focused mascot.

| File | Expression | Format | Priority | Required |
|------|------------|--------|----------|----------|
| `idle.gif` | idle | GIF | P1 | Yes |
| `thinking.gif` | thinking | GIF | P1 | Yes |
| `waving.gif` | waving | GIF | P1 | Yes |
| `happy.png` | happy | PNG | P1 | Yes |
| `confused.png` | confused | PNG | P1 | Yes |
| `pointing.png` | pointing | PNG | P1 | Yes |
| `encouraging.png` | encouraging | PNG | P1 | Yes |
| `celebrating.gif` | celebrating | GIF | P2 | Recommended |
| `proud.png` | proud | PNG | P2 | Recommended |
| `curious.png` | curious | PNG | P2 | Recommended |
| `sad.png` | sad | PNG | P2 | Recommended |
| `determined.png` | determined | PNG | P2 | Recommended |
| `love.png` | love | PNG | P2 | Recommended |
| `surprised.png` | surprised | PNG | P2 | Recommended |
| `talking.gif` | talking | GIF | P3 | Optional |
| `searching.gif` | searching | GIF | P3 | Optional |
| `dancing.gif` | dancing | GIF | P3 | Optional |
| `typing.gif` | typing | GIF | P3 | Optional |
| `sleepy.png` | sleepy | PNG | P3 | Optional |
| `cool.png` | cool | PNG | P3 | Optional |
| `mindblown.png` | mindblown | PNG | P3 | Optional |
| `grateful.png` | grateful | PNG | P3 | Optional |
| `nervous.png` | nervous | PNG | P3 | Optional |

---

## Appendix B — Related files (reference)

| Area | File | Action |
|------|------|--------|
| New mascot render | `components/guide/MascotAvatar.tsx` | **NEW** |
| New art registry | `constants/mascotArt.ts` | **NEW** |
| Old avatar render | `components/guide/GuideAvatar.tsx` | Deprecate / wrapper |
| Old art registry | `constants/guideArt.ts` | Deprecate |
| Guide metadata | `constants/guides.ts` | Simplify to single mascot |
| Global guide state | `stores/appStore.ts` | Default to Aarohi always |
| Floating companion | `components/guide/GuideCompanion.tsx` | Modify |
| Tab layout | `app/(tabs)/_layout.tsx` | No change |
| Plan loading | `app/itinerary.tsx` | Modify |
| Onboarding | `app/state-selector.tsx`, `trip-preferences.tsx` | Modify |
| Guide selector | `app/guide-selector.tsx` | Remove or repurpose |
| Image library | `package.json` → `expo-image` | Already installed |
| Animation | `package.json` → `react-native-reanimated` | Already installed |

---

## Appendix C — No new dependencies

| Package | Status |
|---------|--------|
| `expo-image` | Already in `package.json` — use for GIF |
| `react-native-reanimated` | Already installed — fade transitions |
| Zustand | **Not needed** — follow existing `appStore` pattern |

---

*End of document.*
